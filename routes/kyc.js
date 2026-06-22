const express = require('express');
const router = express.Router();
const prisma = require('../prismaClient');
const { verifyToken } = require('../middlewares/auth');

router.post('/submit', verifyToken, async (req, res) => {
  try {
    const { type, documentNumber } = req.body;
    
    if (!type || !documentNumber) {
      return res.status(400).json({ error: "Missing required KYC fields" });
    }

    const kyc = await prisma.kYC.upsert({
      where: { userId: req.user.id },
      update: { type, documentNumber, status: "pending" },
      create: { userId: req.user.id, type, documentNumber, status: "pending" }
    });

    await prisma.user.update({
      where: { id: req.user.id },
      data: { kycStatus: "pending" }
    });

    res.json({ success: true, message: "KYC submitted successfully", kyc });
  } catch (error) {
    console.error("KYC submit error:", error);
    res.status(500).json({ error: "Failed to submit KYC" });
  }
});

router.get('/status', verifyToken, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { isVerified: true, kycStatus: true, authType: true }
    });
    
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    res.json({
      isVerified: user.isVerified,
      kycStatus: user.kycStatus,
      authType: user.authType
    });
  } catch (error) {
    console.error("KYC status error:", error);
    res.status(500).json({ error: "Failed to fetch KYC status" });
  }
});

module.exports = router;
