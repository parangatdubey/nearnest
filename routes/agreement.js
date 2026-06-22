const express = require('express');
const router = express.Router();
const prisma = require('../prismaClient');
const { verifyToken } = require('../middlewares/auth');

router.post('/create', verifyToken, async (req, res) => {
  try {
    const { tenantId, landlordId, unitId } = req.body;

    if (!tenantId || !landlordId || !unitId) {
      return res.status(400).json({ error: "Missing required agreement identifiers" });
    }

    const agreement = await prisma.agreement.create({
      data: {
        tenantId: Number(tenantId),
        landlordId: Number(landlordId),
        unitId: Number(unitId),
        status: "pending"
      }
    });

    await prisma.user.update({
      where: { id: req.user.id },
      data: { agreementStatus: "pending" }
    });

    res.json({ success: true, message: "Agreement pending signature", agreement });
  } catch (error) {
    console.error("Agreement create error:", error);
    res.status(500).json({ error: "Failed to construct agreement draft" });
  }
});

router.post('/sign', verifyToken, async (req, res) => {
  try {
    const { agreementId } = req.body;

    if (!agreementId) {
      return res.status(400).json({ error: "No agreement specified for signature" });
    }

    const agreement = await prisma.agreement.update({
      where: { id: Number(agreementId) },
      data: {
        status: "signed",
        signedAt: new Date()
      }
    });

    await prisma.user.update({
      where: { id: req.user.id },
      data: { agreementStatus: "signed" }
    });

    res.json({ success: true, message: "Agreement signed successfully", agreement });
  } catch (error) {
    console.error("Agreement sign error:", error);
    res.status(500).json({ error: "Failed to execute agreement signature" });
  }
});

module.exports = router;
