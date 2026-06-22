const express = require("express");
const crypto = require("crypto");
const prisma = require("../prismaClient");
const { verifyToken, requireRole } = require("../middlewares/auth");
const { checkAdmin } = require("../middlewares/adminMiddleware");
const { 
  PAYMENT_TRANSITIONS, 
  withRetry, 
  normalizeMonth, 
  computeAuditDiff 
} = require("../services/paymentService");

const router = express.Router();

/**
 * HELPER: GET PREVIOUS MONTH
 */
function getPreviousMonth(monthStr) {
  const [year, month] = monthStr.split('-').map(Number);
  if (month === 1) return `${year - 1}-12`;
  return `${year}-${String(month - 1).padStart(2, '0')}`;
}

/**
 * POST /mark-paid
 * Marked by Parent or Student.
 */
router.post("/mark-paid", verifyToken, async (req, res) => {
  const requestId = req.headers["x-nearnest-request-id"] || crypto.randomUUID();
  const startTime = performance.now();
  
  try {
    const { unitId, month, amount, proofUrl } = req.body;
    const normalizedMonth = normalizeMonth(month);

    // Protocol validation for proofUrl
    if (proofUrl && !/^https?:\/\//.test(proofUrl)) {
      return res.status(400).json({ error: "Invalid proofUrl protocol. Only http/https allowed." });
    }

    const result = await withRetry(async (tx) => {
      // 1. Fetch Tenant Identity & Active Occupancy
      let studentId;
      if (req.user.role === "student") {
        const student = await tx.student.findFirst({ where: { userId: req.user.id } });
        if (!student) throw new Error("Student profile not found.");
        studentId = student.id;
      } else if (req.user.role === "PARENT" || req.user.role === "parent") {
        const parent = await tx.parent.findUnique({ 
          where: { id: req.user.id },
          include: { occupant: true }
        });
        if (!parent || !parent.occupant) throw new Error("Parent-Student linkage not found.");
        studentId = parent.occupant.studentId;
      } else {
        throw new Error("Unauthorized role for payment actions.");
      }

      // 2. Strict Occupancy Check
      const occupancy = await tx.occupant.findFirst({
        where: {
          studentId,
          unitId: Number(unitId),
          active: true
        }
      });

      if (!occupancy || occupancy.endDate) {
        throw new Error("No active occupancy found for this unit.");
      }

      const now = new Date();
      if (new Date(occupancy.startDate) > now) {
        throw new Error("Occupancy period has not started yet.");
      }

      // 3. Amount & Unit Validation
      const unit = await tx.unit.findUnique({ where: { id: Number(unitId) } });
      if (!unit) throw new Error("Unit not found.");
      if (Number(amount) !== unit.rent) {
        throw new Error(`Amount mismatch. Expected unit rent: ${unit.rent}`);
      }

      // 4. Future Date Check (Max +1 month)
      const [curYear, curMonth] = [now.getFullYear(), now.getMonth() + 1];
      const [inYear, inMonth] = normalizedMonth.split('-').map(Number);
      const diffMonths = (inYear - curYear) * 12 + (inMonth - curMonth);
      if (diffMonths > 1) {
        throw new Error("Cannot report payments more than 1 month in advance.");
      }

      // 5. Sequence Warning Check (Non-blocking but logged)
      const prevMonth = getPreviousMonth(normalizedMonth);
      const prevPayment = await tx.payment.findFirst({
        where: { tenantId: studentId, unitId: Number(unitId), month: prevMonth, deletedAt: null }
      });
      if (prevPayment && prevPayment.status !== "VERIFIED") {
        console.log(`[${requestId}] SEQUENCE_WARNING: Payment for ${prevMonth} is still ${prevPayment.status}`);
      }

      // 6. State Machine & Record Upsert
      const existing = await tx.payment.findUnique({
        where: { tenantId_unitId_month: { tenantId: studentId, unitId: Number(unitId), month: normalizedMonth } }
      });

      if (existing && existing.status === "VERIFIED") {
        throw new Error("Payment already verified. Cannot re-mark as paid.");
      }

      const prevData = existing ? { ...existing } : null;
      const payment = await tx.payment.upsert({
        where: { tenantId_unitId_month: { tenantId: studentId, unitId: Number(unitId), month: normalizedMonth } },
        update: { 
          status: "PAID", 
          amount: Number(amount), 
          proofUrl, 
          paidBy: req.user.role.toLowerCase(),
          deletedAt: null 
        },
        create: {
          unitId: Number(unitId),
          tenantId: studentId,
          landlordId: unit.landlordId,
          amount: Number(amount),
          month: normalizedMonth,
          status: "PAID",
          paidBy: req.user.role.toLowerCase(),
          proofUrl
        }
      });

      // 7. Audit Logging
      await tx.paymentAudit.create({
        data: {
          paymentId: payment.id,
          requestId,
          action: "payment_marked_paid",
          previousData: prevData,
          newData: payment,
          reason: "User reported payment"
        }
      });

      return payment;
    });

    const duration = performance.now() - startTime;
    console.log(`[${requestId}] payment_marked_paid SUCCESS in ${duration.toFixed(2)}ms`);
    res.json(result);
  } catch (err) {
    const duration = performance.now() - startTime;
    console.error(`[${requestId}] payment_marked_paid ERROR in ${duration.toFixed(2)}ms:`, err.message);
    res.status(400).json({ error: err.message });
  }
});

/**
 * POST /verify
 * Marked by Landlord.
 */
router.post("/verify", verifyToken, async (req, res) => {
  const requestId = req.headers["x-nearnest-request-id"] || crypto.randomUUID();
  const startTime = performance.now();

  try {
    const { paymentId } = req.body;

    const result = await withRetry(async (tx) => {
      const payment = await tx.payment.findUnique({
        where: { id: Number(paymentId) },
        include: { unit: true }
      });

      if (!payment) throw new Error("Payment record not found.");
      if (payment.status !== "PAID") throw new Error("Only payments in 'PAID' state can be verified.");
      
      const landlord = await tx.landlord.findFirst({ where: { userId: req.user.id } });
      if (!landlord || payment.unit.landlordId !== landlord.id) {
        throw new Error("Unauthorized. You are not the landlord for this unit.");
      }

      const prevData = { ...payment };
      delete prevData.unit; // Clean for audit

      const updated = await tx.payment.update({
        where: { id: payment.id },
        data: { status: "VERIFIED" }
      });

      await tx.paymentAudit.create({
        data: {
          paymentId: updated.id,
          requestId,
          action: "payment_verified",
          previousData: prevData,
          newData: updated,
          reason: "Landlord verified payment"
        }
      });

      return updated;
    });

    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

/**
 * GET /unit/:unitId
 * Fetch ledger based on role.
 */
router.get("/unit/:unitId", verifyToken, async (req, res) => {
  try {
    const unitId = Number(req.params.unitId);
    let where = { unitId, deletedAt: null };

    // Scoping based on role
    if (req.user.role === "student") {
      const student = await prisma.student.findFirst({ where: { userId: req.user.id } });
      if (!student) return res.status(403).json({ error: "Student profile required" });
      where.tenantId = student.id;
    } else if (req.user.role === "PARENT" || req.user.role === "parent") {
      const parent = await prisma.parent.findUnique({ 
        where: { id: req.user.id },
        include: { occupant: true }
      });
      if (!parent?.occupant) return res.status(403).json({ error: "Parent-Student linkage required" });
      where.tenantId = parent.occupant.studentId;
    } else if (req.user.role === "landlord") {
      const landlord = await prisma.landlord.findFirst({ where: { userId: req.user.id } });
      const unit = await prisma.unit.findUnique({ where: { id: unitId } });
      if (!landlord || unit.landlordId !== landlord.id) {
        return res.status(403).json({ error: "You are not the landlord for this unit" });
      }
    }

    const payments = await prisma.payment.findMany({
      where,
      orderBy: { month: "desc" }
    });

    res.json(payments);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

/**
 * PATCH /:id/override
 * Admin only correction.
 */
router.patch("/:id/override", verifyToken, checkAdmin, async (req, res) => {
  const requestId = req.headers["x-nearnest-request-id"] || crypto.randomUUID();
  try {
    const { status, amount, reason } = req.body;
    const id = Number(req.params.id);

    if (!reason || reason.length < 10) {
      return res.status(400).json({ error: "Meaningful reason (min 10 chars) required for overrides." });
    }

    const result = await withRetry(async (tx) => {
      const existing = await tx.payment.findUnique({ where: { id } });
      if (!existing) throw new Error("Payment not found");

      const diff = computeAuditDiff(existing, { status, amount });
      
      const updated = await tx.payment.update({
        where: { id },
        data: { 
          status: status || existing.status,
          amount: amount ? Number(amount) : existing.amount
        }
      });

      await tx.paymentAudit.create({
        data: {
          paymentId: id,
          requestId,
          action: "payment_overridden",
          previousData: { ...existing },
          newData: { ...updated },
          adminId: req.user.id,
          reason,
          // diff: diff // We will handle structured diff in a later refinement or just store snap
        }
      });

      return updated;
    });

    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

module.exports = router;
