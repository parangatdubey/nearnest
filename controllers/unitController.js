const prisma = require("../prismaClient");

async function createUnit(req, res, next) {
  try {
    const { corridorId } = req.body;

    if (!corridorId) {
      return res.status(400).json({ success: false, message: "corridorId is required", errorCode: "INVALID_INPUT" });
    }

    const corridor = await prisma.corridor.findUnique({ where: { id: Number(corridorId) } });

    if (!corridor) {
      return res.status(404).json({ success: false, message: "Corridor not found", errorCode: "NOT_FOUND" });
    }

    const unit = await prisma.unit.create({
      data: { corridorId: Number(corridorId) },
    });

    res.status(201).json({
      success: true,
      data: unit,
      message: "Unit created successfully",
      legacy: unit
    });
  } catch (error) {
    next(error);
  }
}

async function getVisibleUnitsByCorridor(req, res, next) {
  try {
    const corridorId = Number(req.params.corridorId);

    if (Number.isNaN(corridorId)) {
      return res.status(400).json({ success: false, message: "corridorId must be a number", errorCode: "INVALID_INPUT" });
    }

    const units = await prisma.unit.findMany({
      where: {
        corridorId,
        trustScore: { gte: 50 },
      },
      orderBy: { trustScore: "desc" },
    });

    res.json({
      success: true,
      data: units,
      message: "Units retrieved successfully",
      legacy: units
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  createUnit,
  getVisibleUnitsByCorridor,
};

