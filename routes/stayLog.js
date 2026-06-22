const express = require("express");
const crypto = require("crypto");
const prisma = require("../prismaClient");
const { verifyToken } = require("../middlewares/auth");
const logger = require("../lib/logger");
const ErrorCodes = require("../lib/errorCodes");

const router = express.Router();

/**
 * UTC NORMALIZATION HELPERS
 */
function normalizeToStartOfDayUTC(date) {
  const d = new Date(date);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0, 0, 0, 0));
}

function normalizeToEndOfDayUTC(date) {
  const d = new Date(date);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 23, 59, 59, 999));
}

/**
 * POST /create
 * STUDENT ONLY
 */
router.post("/create", verifyToken, async (req, res) => {
  const requestId = req.requestId || crypto.randomUUID();
  const startTime = performance.now();

  try {
    const { guestName, guestPhone, startDate, endDate } = req.body;

    if (!guestName || !startDate || !endDate) {
      return res.status(400).json({
        success: false,
        message: "guestName, startDate, and endDate are required",
        errorCode: "INVALID_INPUT"
      });
    }

    // 1. Normalization
    const guestNameRaw = guestName;
    const guestNameNormalized = guestName.trim().toLowerCase();
    const guestPhoneClean = guestPhone ? String(guestPhone).replace(/\D/g, "") : null;
    const startUTC = normalizeToStartOfDayUTC(startDate);
    const endUTC = normalizeToEndOfDayUTC(endDate);
    const todayUTC = normalizeToStartOfDayUTC(new Date());

    // 2. Business Rules Validation
    if (startUTC < todayUTC) {
      return res.status(400).json({
        success: false,
        message: "Start date cannot be in the past",
        errorCode: "INVALID_DATE"
      });
    }

    const diffMs = endUTC - startUTC;
    const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

    if (diffDays <= 0 || diffDays > 7) {
      return res.status(400).json({
        success: false,
        message: "Stay duration must be between 1 and 7 days",
        errorCode: "INVALID_DURATION"
      });
    }

    // 3. ATOMIC TRANSACTION
    const result = await prisma.$transaction(async (tx) => {
      // Find Student & Active Occupancy
      const student = await tx.student.findUnique({ where: { userId: req.user.id } });
      if (!student) throw new Error("Student profile not found");

      const occupancyCount = await tx.occupancy.count({
        where: { studentId: student.id, endDate: null }
      });

      if (occupancyCount > 1) {
        const err = new Error("Data Drift: Multiple active occupancies found");
        err.statusCode = 409;
        err.errorCode = ErrorCodes.OCCUPANCY_CONFLICT;
        throw err;
      }

      const occupancy = await tx.occupancy.findFirst({
        where: { studentId: student.id, endDate: null }
      });

      if (!occupancy) throw new Error("No active occupancy found. You must be checked in to a unit.");

      // Check Active Guests Count (Limit 2)
      const activeCount = await tx.stayLog.count({
        where: { occupantId: occupancy.id, status: "ACTIVE" }
      });

      if (activeCount >= 2) {
        throw new Error("Maximum of 2 active guest stays allowed per occupant.");
      }

      // Check for Overlapping ACTIVE Stays for this occupant
      const overlap = await tx.stayLog.findFirst({
        where: {
          occupantId: occupancy.id,
          status: "ACTIVE",
          AND: [
            { startDate: { lte: endUTC } },
            { endDate: { gte: startUTC } }
          ]
        }
      });

      if (overlap) {
        throw new Error(`Overlapping guest stay detected with existing log #${overlap.id}`);
      }

      // Create StayLog
      const stay = await tx.stayLog.create({
        data: {
          occupantId: occupancy.id,
          unitId: occupancy.unitId,
          guestNameRaw,
          guestNameNormalized,
          guestPhone: guestPhoneClean || null,
          startDate: startUTC,
          endDate: endUTC,
          status: "ACTIVE"
        }
      });

      return stay;
    });

    const duration = performance.now() - startTime;
    logger.info("Stay log created", { stayId: result.id, durationMs: duration }, req);

    res.status(201).json({
      success: true,
      data: result,
      message: "Stay log recorded successfully",
      legacy: result
    });
  } catch (err) {
    const status = err.statusCode || 400;
    res.status(status).json({
      success: false,
      message: err.message,
      errorCode: err.errorCode || "STAY_LOG_ERROR"
    });
  }
});

/**
 * GET /unit/:unitId
 */
router.get("/unit/:unitId", verifyToken, async (req, res) => {
  try {
    const unitId = Number(req.params.unitId);
    if (isNaN(unitId)) return res.status(400).json({ success: false, message: "Invalid unitId", errorCode: "INVALID_INPUT" });

    // 1. SELF-HEALING: Auto-complete expired stays for THIS unit only
    const now = new Date();
    const expiredCount = await prisma.stayLog.count({
      where: { unitId, status: "ACTIVE", endDate: { lt: now } }
    });

    if (expiredCount > 0) {
      await prisma.stayLog.updateMany({
        where: { unitId, status: "ACTIVE", endDate: { lt: now } },
        data: { status: "COMPLETED" }
      });
      logger.info("Self-healing: Completed expired stays", { unitId, count: expiredCount }, req);
    }

    // 2. SCOPING DATA
    let where = { unitId };

    if (req.user.role === "student") {
      const student = await prisma.student.findUnique({ where: { userId: req.user.id } });
      if (!student) return res.status(403).json({ success: false, message: "Student profile not found", errorCode: "FORBIDDEN" });
      const occupancy = await prisma.occupancy.findFirst({ where: { studentId: student.id, endDate: null } });
      if (!occupancy) return res.json({ success: true, data: [], message: "No active occupancy" });
      where.occupantId = occupancy.id;
    } else if (req.user.role === "parent") {
      // Access Logic: Derived via childIds (Source of Truth)
      const parent = await prisma.parent.findUnique({ where: { id: req.user.id } });
      if (!parent) return res.status(403).json({ success: false, message: "Parent record not found", errorCode: "FORBIDDEN" });
      
      where.occupancy = {
        studentId: { in: parent.childIds }
      };
    } else if (req.user.role === "landlord") {
      const landlord = await prisma.landlord.findUnique({ where: { userId: req.user.id } });
      const unit = await prisma.unit.findUnique({ where: { id: unitId } });
      if (!landlord || unit.landlordId !== landlord.id) {
        return res.status(403).json({ success: false, message: "Unauthorized access to unit logs", errorCode: "FORBIDDEN" });
      }
    }

    const logs = await prisma.stayLog.findMany({
      where,
      include: {
        occupancy: {
          include: { student: true }
        }
      },
      orderBy: { startDate: "desc" }
    });

    res.json({
      success: true,
      data: logs,
      message: "Stay logs retrieved successfully",
      legacy: logs
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err.message,
      errorCode: "INTERNAL_ERROR"
    });
  }
});

/**
 * PATCH /:id/complete
 */
router.patch("/:id/complete", verifyToken, async (req, res) => {
  try {
    const id = Number(req.params.id);

    const result = await prisma.$transaction(async (tx) => {
      const stay = await tx.stayLog.findUnique({
        where: { id },
        include: { occupancy: { include: { student: true } } }
      });

      if (!stay) throw new Error("Stay log not found");
      if (stay.status === "COMPLETED") throw new Error("Stay is already marked as completed");

      const isAdmin = req.user.role === "admin";
      const isOwner = stay.occupancy.student.userId === req.user.id;

      if (!isAdmin && !isOwner) {
        throw new Error("Unauthorized to complete this stay log");
      }

      const updated = await tx.stayLog.update({
        where: { id },
        data: { status: "COMPLETED" }
      });

      return updated;
    });

    logger.info("Stay log completed", { stayId: id }, req);
    res.json({
      success: true,
      data: result,
      message: "Stay log completed",
      legacy: result
    });
  } catch (err) {
    res.status(400).json({
      success: false,
      message: err.message,
      errorCode: "STAY_LOG_ERROR"
    });
  }
});

module.exports = router;
