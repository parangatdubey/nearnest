const prisma = require("../prismaClient");

async function createStudent(req, res, next) {
  try {
    const { name, intake, corridorId } = req.body;

    if (!name || !intake || !corridorId) {
      return res.status(400).json({ success: false, message: "name, intake and corridorId are required", errorCode: "INVALID_INPUT" });
    }

    const corridor = await prisma.corridor.findUnique({ where: { id: Number(corridorId) } });

    if (!corridor) {
      return res.status(404).json({ success: false, message: "Corridor not found", errorCode: "NOT_FOUND" });
    }

    const student = await prisma.student.create({
      data: {
        name: String(name).trim(),
        intake: String(intake).trim(),
        corridorId: Number(corridorId),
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
}

module.exports = { createStudent };
