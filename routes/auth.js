const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const prisma = require("../prismaClient");
const { JWT_SECRET } = require("../middlewares/auth");

const router = express.Router();

router.post("/register", async (req, res, next) => {
  try {
    const { name, email, password, role, intake, corridorId, institutionId, occupantId } = req.body;

    if (!role || !password) {
      return res.status(400).json({ error: "role and password are required" });
    }

    if (role === "PARENT" || role === "parent") {
      if (!email || !occupantId) return res.status(400).json({ error: "email and occupantId are required for parent" });
      
      const existingParent = await prisma.parent.findUnique({ where: { email: String(email).toLowerCase() } });
      if (existingParent) return res.status(409).json({ error: "Email already in use" });
      
      const occupant = await prisma.occupant.findUnique({ where: { publicId: String(occupantId).trim() } });
      if (!occupant) return res.status(404).json({ error: "Occupant not found" });

      const hashedPassword = await bcrypt.hash(String(password), 10);
      const parent = await prisma.parent.create({
        data: {
          name: String(name || "Parent").trim(),
          email: String(email).toLowerCase(),
          phoneNumber: "", // Left blank as per new standard flow
          password: hashedPassword,
          occupantId: occupant.id
        }
      });

      const token = jwt.sign(
        { id: parent.id, role: "PARENT" },
        JWT_SECRET,
        { expiresIn: "7d" }
      );

      return res.status(201).json({
        user: { id: parent.id, name: parent.name, email: parent.email, role: "PARENT" },
        token
      });
    }

    if (!name || !email) {
      return res.status(400).json({ error: "name and email are required" });
    }

    if (!["student", "landlord"].includes(role)) {
      return res.status(400).json({ error: "role must be student or landlord" });
    }

    if (role === "student" && (!intake || !corridorId)) {
      return res.status(400).json({ error: "student registration requires intake and corridorId" });
    }

    const existingUser = await prisma.user.findUnique({
      where: { email: String(email).toLowerCase() },
    });
    if (existingUser) {
      return res.status(409).json({ error: "Email already in use" });
    }

    const passwordHash = await bcrypt.hash(String(password), 10);

    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name: String(name).trim(),
          email: String(email).toLowerCase().trim(),
          password: passwordHash,
          role,
        },
      });

      let student = null;
      let landlord = null;

      if (role === "student") {
        const corridor = await tx.corridor.findUnique({ where: { id: Number(corridorId) } });
        if (!corridor) {
          throw new Error("Corridor not found");
        }

        if (institutionId !== undefined && institutionId !== null) {
          const institution = await tx.institution.findUnique({
            where: { id: Number(institutionId) },
          });
          if (!institution) {
            throw new Error("Institution not found");
          }
          if (institution.corridorId !== Number(corridorId)) {
            throw new Error("Institution does not belong to corridor");
          }
        }

        student = await tx.student.create({
          data: {
            name: String(name).trim(),
            intake: String(intake).trim(),
            corridorId: Number(corridorId),
            userId: user.id,
            institutionId: institutionId === undefined || institutionId === null ? null : Number(institutionId),
          },
        });
      }

      if (role === "landlord") {
        landlord = await tx.landlord.create({
          data: {
            userId: user.id,
          },
        });
      }

      return { user, student, landlord };
    });

    const token = jwt.sign(
      {
        id: result.user.id,
        role: result.user.role,
      },
      JWT_SECRET,
      { expiresIn: "2h" }
    );

    const data = {
      user: {
        id: result.user.id,
        name: result.user.name,
        email: result.user.email,
        role: result.user.role.toLowerCase(),
      },
      studentId: result.student?.id || null,
      landlordId: result.landlord?.id || null,
      token,
    };

    res.status(201).json({
      success: true,
      data,
      message: "Registration successful",
      legacy: data
    });
  } catch (error) {
    if (error.message === "Corridor not found") {
      return res.status(404).json({ success: false, message: "Corridor not found", errorCode: "NOT_FOUND" });
    }
    if (error.message === "Institution not found") {
      return res.status(404).json({ success: false, message: "Institution not found", errorCode: "NOT_FOUND" });
    }
    if (error.message === "Institution does not belong to corridor") {
      return res.status(400).json({ success: false, message: "Institution does not belong to corridor", errorCode: "INVALID_INPUT" });
    }
    next(error);
  }
});

router.post("/login", async (req, res, next) => {
  try {
    const { email, password, role, occupantId } = req.body;
    const normalizedRole = String(role || "").toLowerCase().trim();
    
    if (normalizedRole === "parent") {
      if (!occupantId || !password) {
        return res.status(400).json({ success: false, message: "occupantId and password are required for parent", errorCode: "INVALID_INPUT" });
      }

      const occupant = await prisma.occupant.findUnique({
        where: { publicId: String(occupantId).trim() },
      });

      if (!occupant) {
        return res.status(401).json({ success: false, message: "Invalid credentials", errorCode: "UNAUTHORIZED" });
      }

      const parent = await prisma.parent.findFirst({
        where: { occupantId: occupant.id },
      });

      if (!parent) {
        return res.status(401).json({ success: false, message: "Invalid credentials", errorCode: "UNAUTHORIZED" });
      }

      const validPassword = await bcrypt.compare(String(password), parent.password);
      if (!validPassword) {
        return res.status(401).json({ success: false, message: "Invalid credentials", errorCode: "UNAUTHORIZED" });
      }



      const token = jwt.sign(
        { id: parent.id, role: "parent" },
        JWT_SECRET,
        { expiresIn: "7d" }
      );

      const data = {
        user: { id: parent.id, name: parent.name, email: parent.email, role: "parent" },
        token,
      };

      return res.json({
        success: true,
        data,
        message: "Parent login successful",
        legacy: data
      });
    }

    if (!email || !password) {
      return res.status(400).json({ success: false, message: "email and password are required", errorCode: "INVALID_INPUT" });
    }

    const user = await prisma.user.findUnique({
      where: { email: String(email).toLowerCase().trim() },
    });

    if (!user) {
      return res.status(401).json({ success: false, message: "Invalid credentials", errorCode: "UNAUTHORIZED" });
    }

    const validPassword = await bcrypt.compare(String(password), user.password);
    if (!validPassword) {
      return res.status(401).json({ success: false, message: "Invalid credentials", errorCode: "UNAUTHORIZED" });
    }

    const token = jwt.sign(
      { id: user.id, role: user.role.toLowerCase() },
      JWT_SECRET,
      { expiresIn: "2h" }
    );

    let studentId = null;
    let landlordId = null;
    const userRole = user.role.toLowerCase();

    if (userRole === "student") {
      const student = await prisma.student.findFirst({ where: { userId: user.id } });
      studentId = student?.id || null;
    }
    if (userRole === "landlord") {
      const landlord = await prisma.landlord.findFirst({ where: { userId: user.id } });
      landlordId = landlord?.id || null;
    }

    const data = {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: userRole,
      },
      studentId,
      landlordId,
      token,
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
});

module.exports = router;
