const prisma = require("../prismaClient");

async function createCorridor(req, res, next) {
  try {
    const { name } = req.body;

    if (!name || typeof name !== "string") {
      return res.status(400).json({ success: false, message: "name is required", errorCode: "INVALID_INPUT" });
    }

    const corridor = await prisma.corridor.create({
      data: { name: name.trim() },
    });

    res.status(201).json({
      success: true,
      data: corridor,
      message: "Corridor created successfully",
      legacy: corridor
    });
  } catch (error) {
    next(error);
  }
}

async function getCorridorOverview(req, res, next) {
  try {
    const corridorId = Number(req.params.corridorId);

    if (Number.isNaN(corridorId)) {
      return res.status(400).json({ success: false, message: "corridorId must be a number", errorCode: "INVALID_INPUT" });
    }

    const [corridor, allUnits, visibleUnits] = await Promise.all([
      prisma.corridor.findUnique({ where: { id: corridorId } }),
      prisma.unit.findMany({ where: { corridorId }, select: { id: true, trustScore: true } }),
      prisma.unit.findMany({
        where: {
          corridorId,
          trustScore: { gte: 50 },
        },
        orderBy: { trustScore: "desc" },
      }),
    ]);

    if (!corridor) {
      return res.status(404).json({ success: false, message: "Corridor not found", errorCode: "NOT_FOUND" });
    }

    const averageTrustScore =
      allUnits.length === 0
        ? 0
        : Number((allUnits.reduce((sum, unit) => sum + unit.trustScore, 0) / allUnits.length).toFixed(2));

    const responseData = {
      corridor,
      stats: {
        totalUnits: allUnits.length,
        visibleUnits: visibleUnits.length,
        hiddenUnits: allUnits.length - visibleUnits.length,
        averageTrustScore,
      },
      visibleUnits,
    };

    res.json({
      success: true,
      data: responseData,
      message: "Corridor overview retrieved successfully",
      legacy: responseData
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  createCorridor,
  getCorridorOverview,
};

