const prisma = require("../prismaClient");
const trustService = require("../services/trustService");
const logger = require("../lib/logger");
const ErrorCodes = require("../lib/errorCodes");

async function createComplaint(req, res, next) {
  try {
    const { unitId, studentId, severity } = req.body;

    if (!unitId || !studentId || severity === undefined) {
      return res.status(400).json({
        success: false,
        message: "unitId, studentId and severity are required",
        errorCode: "INVALID_INPUT"
      });
    }

    const parsedSeverity = Number(severity);
    if (!Number.isInteger(parsedSeverity) || parsedSeverity < 1 || parsedSeverity > 5) {
      return res.status(400).json({
        success: false,
        message: "severity must be an integer from 1 to 5",
        errorCode: "INVALID_INPUT"
      });
    }

    // 1. Occupancy Validation - Ensure exactly ONE active occupancy
    const activeOccupancies = await prisma.occupancy.findMany({
      where: {
        studentId: Number(studentId),
        endDate: null
      },
      include: {
        unit: true
      }
    });

    if (activeOccupancies.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No active occupancy found for student. Cannot file complaint.",
        errorCode: ErrorCodes.NO_ACTIVE_OCCUPANCY
      });
    }

    if (activeOccupancies.length > 1) {
      logger.error("Data integrity failure: Multiple active occupancies found", new Error("Occupancy Conflict"), req);
      return res.status(409).json({
        success: false,
        message: "Student has multiple active occupancies. Please contact support.",
        errorCode: ErrorCodes.OCCUPANCY_CONFLICT
      });
    }

    const activeOccupancy = activeOccupancies[0];

    // 2. Unit Validation - Complaint must match student's current unit
    if (activeOccupancy.unitId !== Number(unitId)) {
      return res.status(400).json({
        success: false,
        message: "Student is not currently occupied in the specified unit.",
        errorCode: ErrorCodes.INVALID_UNIT
      });
    }

    // 3. Find Occupant Record for linking (Guardian visibility)
    const occupant = await prisma.occupant.findFirst({
      where: {
        studentId: Number(studentId),
        unitId: Number(unitId),
        active: true
      }
    });

    // 4. TRANSACTION: Complaint creation
    const complaint = await prisma.$transaction(async (tx) => {
      return tx.complaint.create({
        data: {
          unitId: Number(unitId),
          studentId: Number(studentId),
          severity: parsedSeverity,
          occupantRecordId: occupant ? occupant.id : null,
        },
      });
    });

    logger.info("Complaint created and linked", { complaintId: complaint.id, occupantId: occupant?.id }, req);

    // 5. POST-TRANSACTION: Trust recalculation
    const trustScore = await trustService.recalculateUnitTrustScore(Number(unitId));

    const data = {
      message: "Complaint recorded successfully",
      complaint,
      trustScore,
    };

    res.status(201).json({
      success: true,
      data,
      message: "Complaint recorded",
      legacy: data
    });
  } catch (error) {
    next(error);
  }
}

async function resolveComplaint(req, res, next) {
  try {
    const complaintId = Number(req.params.complaintId);

    if (Number.isNaN(complaintId)) {
      return res.status(400).json({
        success: false,
        message: "complaintId must be a number",
        errorCode: "INVALID_INPUT"
      });
    }

    const updatedComplaint = await prisma.$transaction(async (tx) => {
      const complaint = await tx.complaint.findUnique({ where: { id: complaintId } });
      if (!complaint) {
        const err = new Error("Complaint not found");
        err.statusCode = 404;
        err.errorCode = ErrorCodes.NOT_FOUND;
        throw err;
      }

      return tx.complaint.update({
        where: { id: complaintId },
        data: { resolved: true, resolvedAt: new Date() },
      });
    });

    const trustScore = await trustService.recalculateUnitTrustScore(updatedComplaint.unitId);

    const data = {
      message: "Complaint resolved",
      complaint: updatedComplaint,
      trustScore,
    };

    res.json({
      success: true,
      data,
      message: "Complaint resolved successfully",
      legacy: data
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  createComplaint,
  resolveComplaint,
};
