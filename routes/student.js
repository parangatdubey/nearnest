const express = require("express");
const prisma = require("../prismaClient");
const { verifyToken, requireRole } = require("../middlewares/auth");

const router = express.Router();

router.post("/student", verifyToken, requireRole("admin"), async (req, res, next) => {
  try {
    const { name, intake, corridorId, userId, institutionId } = req.body;

    if (!name || !intake || !corridorId) {
      return res.status(400).json({ success: false, message: "name, intake and corridorId are required", errorCode: "INVALID_INPUT" });
    }

    const corridor = await prisma.corridor.findUnique({
      where: { id: Number(corridorId) },
    });

    if (!corridor) {
      return res.status(404).json({ success: false, message: "Corridor not found", errorCode: "NOT_FOUND" });
    }

    if (userId !== undefined) {
      const user = await prisma.user.findUnique({
        where: { id: Number(userId) },
      });
      if (!user) {
        return res.status(404).json({ success: false, message: "User not found", errorCode: "NOT_FOUND" });
      }
      if (user.role !== "student") {
        return res.status(400).json({ success: false, message: "User role must be student", errorCode: "INVALID_INPUT" });
      }
    }

    if (institutionId !== undefined && institutionId !== null) {
      const institution = await prisma.institution.findUnique({
        where: { id: Number(institutionId) },
      });
      if (!institution) {
        return res.status(404).json({ success: false, message: "Institution not found", errorCode: "NOT_FOUND" });
      }
      if (institution.corridorId !== Number(corridorId)) {
        return res.status(400).json({ success: false, message: "Institution does not belong to the corridor", errorCode: "INVALID_INPUT" });
      }
    }

    const student = await prisma.student.create({
      data: {
        name: String(name).trim(),
        intake: String(intake).trim(),
        corridorId: Number(corridorId),
        userId: userId === undefined ? null : Number(userId),
        institutionId: institutionId === undefined || institutionId === null ? null : Number(institutionId),
      },
    });

    res.status(201).json({
      success: true,
      data: student,
      message: "Student created successfully",
      legacy: student
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;

