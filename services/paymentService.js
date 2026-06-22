const prisma = require("../prismaClient");
const { Prisma } = require("@prisma/client");

/**
 * PRODUCTION-GRADE STATE MACHINE
 * Defined transitions for rent tracking.
 */
const PAYMENT_TRANSITIONS = Object.freeze({
  PENDING: ["PAID"],
  PAID: ["VERIFIED"],
  VERIFIED: ["PAID", "PENDING"] // Admin-only reversals
});

/**
 * RETRY WRAPPER WITH JITTER
 * Handles Serializable transaction conflicts (P2034).
 */
async function withRetry(operation, maxRetries = 3) {
  let attempt = 0;
  while (attempt < maxRetries) {
    try {
      return await prisma.$transaction(operation, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable
      });
    } catch (error) {
      // P2034 is the Prisma code for write conflict in Serializable transactions
      if (error.code === "P2034" && attempt < maxRetries - 1) {
        attempt++;
        const jitter = Math.random() * 100 * attempt;
        await new Promise((resolve) => setTimeout(resolve, jitter));
        continue;
      }
      throw error;
    }
  }
}

/**
 * MONTH CANONICALIZATION
 * Strictly enforces YYYY-MM and trims whitespace.
 */
function normalizeMonth(month) {
  if (!month) return null;
  const trimmed = String(month).trim();
  const regex = /^\d{4}-\d{2}$/;
  if (!regex.test(trimmed)) {
    throw new Error("Invalid month format. Expected YYYY-MM.");
  }
  return trimmed;
}

/**
 * AUDIT DIFF STANDARDIZATION
 * Formats changes as an array of { field, from, to }.
 */
function computeAuditDiff(oldData, newData) {
  const diff = [];
  const keys = new Set([...Object.keys(oldData || {}), ...Object.keys(newData || {})]);

  for (const key of keys) {
    // Skip noisy fields
    if (["createdAt", "updatedAt", "id"].includes(key)) continue;

    const from = oldData?.[key];
    const to = newData?.[key];

    if (from !== to) {
      diff.push({ field: key, from, to });
    }
  }
  return Object.freeze(diff);
}

/**
 * STATUS LABEL MAPPING
 */
const STATUS_UI_LABELS = Object.freeze({
  PENDING: "Outstanding",
  PAID: "Awaiting Verification",
  VERIFIED: "Settled"
});

module.exports = {
  PAYMENT_TRANSITIONS,
  withRetry,
  normalizeMonth,
  computeAuditDiff,
  STATUS_UI_LABELS
};
