const prisma = require("../prismaClient");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const ErrorCodes = require("../lib/errorCodes");

const JWT_SECRET = process.env.JWT_SECRET;

async function register(req, res, next) {
  try {
    const { email, phoneNumber, password, occupantId } = req.body;

    if (!email || !phoneNumber || !password || !occupantId) {
      return res.status(400).json({ success: false, message: "Missing required fields", errorCode: "INVALID_INPUT" });
    }

    const occupant = await prisma.occupant.findUnique({
      where: { id: Number(occupantId) }
    });

    if (!occupant) {
      return res.status(404).json({ success: false, message: "Occupant not found", errorCode: ErrorCodes.NOT_FOUND });
    }

    const existingParent = await prisma.parent.findUnique({
      where: { email }
    });

    if (existingParent) {
      return res.status(400).json({ success: false, message: "Email already in use", errorCode: "CONFLICT" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const parent = await prisma.parent.create({
      data: {
        email,
        phoneNumber,
        password: hashedPassword,
        occupantId: occupant.id,
        childIds: [occupant.studentId] // Automatically link student via the occupant record
      }
    });

    const data = { id: parent.id };
    res.status(201).json({
      success: true,
      data,
      message: "Parent registered successfully",
      legacy: data
    });
  } catch (error) {
    next(error);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    const parent = await prisma.parent.findUnique({ where: { email } });
    if (!parent) {
      return res.status(401).json({ success: false, message: "Invalid credentials", errorCode: "AUTH_REQUIRED" });
    }

    const valid = await bcrypt.compare(password, parent.password);
    if (!valid) {
      return res.status(401).json({ success: false, message: "Invalid credentials", errorCode: "AUTH_REQUIRED" });
    }

    const token = jwt.sign(
      { id: parent.id, role: "parent", occupantId: parent.occupantId },
      JWT_SECRET,
      { expiresIn: "7d" }
    );

    const data = {
      token,
      user: {
        id: parent.id,
        email: parent.email,
        role: "parent",
        occupantId: parent.occupantId
      }
    };

    res.json({
      success: true,
      data,
      message: "Login successful",
      legacy: data
    });
  } catch (error) {
    next(error);
  }
}

async function getDashboard(req, res, next) {
  try {
    const childIds = req.parent.childIds;

    // Fetch all active occupants for linked children
    const occupants = await prisma.occupant.findMany({
      where: {
        studentId: { in: childIds },
        active: true
      },
      include: {
        student: true,
        unit: {
          include: {
            corridor: true,
          }
        }
      }
    });

    const data = { occupant: occupants[0] || null, occupants };
    res.json({
      success: true,
      data,
      message: "Dashboard data retrieved",
      legacy: data
    });
  } catch (error) {
    next(error);
  }
}

async function getComplaints(req, res, next) {
  try {
    const childIds = req.parent.childIds;

    const complaints = await prisma.complaint.findMany({
      where: {
        studentId: { in: childIds },
        resolved: false
      },
      include: {
        unit: true,
        student: true
      },
      orderBy: { createdAt: "desc" }
    });

    const data = { complaints };
    res.json({
      success: true,
      data,
      message: "Active complaints retrieved",
      legacy: data
    });
  } catch (error) {
    next(error);
  }
}

async function getHistory(req, res, next) {
  try {
    const childIds = req.parent.childIds;

    const history = await prisma.complaint.findMany({
      where: {
        studentId: { in: childIds },
        resolved: true
      },
      include: {
        unit: true,
        student: true
      },
      orderBy: { resolvedAt: "desc" }
    });

    const data = { history };
    res.json({
      success: true,
      data,
      message: "Resolution history retrieved",
      legacy: data
    });
  } catch (error) {
    next(error);
  }
}

async function getTrustScore(req, res, next) {
  try {
    const childIds = req.parent.childIds;

    // Get current units for all linked students
    const occupants = await prisma.occupant.findMany({
      where: {
        studentId: { in: childIds },
        active: true
      },
      include: { unit: true }
    });

    const trustScores = occupants.map(occ => ({
      studentId: occ.studentId,
      unitId: occ.unitId,
      trustScore: occ.unit.trustScore
    }));

    const data = { trustScores };
    res.json({
      success: true,
      data,
      message: "Trust scores retrieved",
      legacy: data
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  register,
  login,
  getDashboard,
  getComplaints,
  getHistory,
  getTrustScore
};
