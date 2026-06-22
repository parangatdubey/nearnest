const express = require("express");
const prisma = require("../prismaClient");
const { verifyToken, requireRole } = require("../middlewares/auth");

const router = express.Router();

const REQUIRED_TYPES = ["TRADE_LICENSE", "FIRE_NOC", "BUILDING_SAFETY", "POLICE_VERIFICATION"];

/**
 * UTILITY: Derived Expiry & Validity Logic
 */
function isDocumentValid(doc) {
  if (doc.status !== "verified") return false;
  if (!doc.expiryDate) return true;
  return new Date(doc.expiryDate) > new Date();
}

function calculateSummary(documents) {
  const verified = [];
  const pending = [];
  const rejected = [];
  
  documents.forEach(doc => {
    if (doc.status === "verified") {
      if (isDocumentValid(doc)) {
        verified.push(doc);
      } else {
        // Expired docs move to rejected/missing context for scoring
        // but we keep them in a separate logical bucket if needed.
        // For score: only non-expired count.
      }
    } else if (doc.status === "pending") {
      pending.push(doc);
    } else if (doc.status === "rejected") {
      rejected.push(doc);
    }
  });

  const verifiedTypes = verified.map(d => d.type);
  const missing = REQUIRED_TYPES.filter(type => !verifiedTypes.includes(type));

  const verifiedRequiredCount = verified.filter(d => REQUIRED_TYPES.includes(d.type)).length;
  const score = Math.round((verifiedRequiredCount / REQUIRED_TYPES.length) * 100);

  let badge = "NOT_COMPLIANT";
  if (verifiedRequiredCount === REQUIRED_TYPES.length) {
    badge = "FULLY_COMPLIANT";
  } else if (verifiedRequiredCount > 0) {
    badge = "PARTIALLY_COMPLIANT";
  }

  return {
    score,
    badge,
    progress: `${verifiedRequiredCount} / ${REQUIRED_TYPES.length}`,
    verified,
    pending,
    rejected,
    missing
  };
}

/**
 * GET /score/:landlordId
 * PUBLIC (or Student/Parent/Admin)
 */
router.get("/score/:landlordId", async (req, res) => {
  try {
    const landlordId = Number(req.params.landlordId);
    if (isNaN(landlordId)) return res.status(400).json({ error: "Invalid landlordId" });

    const documents = await prisma.complianceDocument.findMany({
      where: { landlordId }
    });

    const summary = calculateSummary(documents);
    res.json(summary);
  } catch (error) {
    console.error("COMPLIANCE_SCORE_ERROR:", error);
    res.status(500).json({ error: "Failed to calculate compliance score" });
  }
});

/**
 * POST /upload
 * LANDLORD ONLY
 */
router.post("/upload", verifyToken, requireRole("landlord"), async (req, res) => {
  try {
    const { type, documentUrl, documentId, expiryDate } = req.body;

    if (!type || !documentUrl) {
      return res.status(400).json({ error: "type and documentUrl are required" });
    }

    const landlord = await prisma.landlord.findUnique({
      where: { userId: req.user.id }
    });

    if (!landlord) return res.status(403).json({ error: "Landlord record not found" });

    // TRANSACTIONAL UPSERT
    const result = await prisma.$transaction(async (tx) => {
      return await tx.complianceDocument.upsert({
        where: {
          landlordId_type: {
            landlordId: landlord.id,
            type
          }
        },
        update: {
          documentUrl,
          documentId: documentId || null,
          expiryDate: expiryDate ? new Date(expiryDate) : null,
          status: "pending",
          rejectionReason: null,
          updatedAt: new Date()
        },
        create: {
          landlordId: landlord.id,
          type,
          documentUrl,
          documentId: documentId || null,
          expiryDate: expiryDate ? new Date(expiryDate) : null,
          status: "pending"
        }
      });
    });

    res.json(result);
  } catch (error) {
    console.error("COMPLIANCE_UPLOAD_ERROR:", error);
    res.status(500).json({ error: "Failed to upload compliance document" });
  }
});

/**
 * POST /review
 * ADMIN ONLY
 */
router.post("/review", verifyToken, requireRole("admin"), async (req, res) => {
  try {
    const { id, status, rejectionReason } = req.body;

    if (!id || !["verified", "rejected"].includes(status)) {
      return res.status(400).json({ error: "Valid id and status (verified/rejected) are required" });
    }

    if (status === "rejected" && !rejectionReason) {
      return res.status(400).json({ error: "rejectionReason is required when status is rejected" });
    }

    const doc = await prisma.complianceDocument.findUnique({ where: { id } });
    if (!doc) return res.status(404).json({ error: "Document not found" });

    // ADMIN ACTION GUARDS: Prevent redundant updates
    if (doc.status === status && doc.rejectionReason === rejectionReason) {
      return res.json(doc);
    }

    const updated = await prisma.complianceDocument.update({
      where: { id },
      data: {
        status,
        rejectionReason: status === "rejected" ? rejectionReason : null
      }
    });

    res.json(updated);
  } catch (error) {
    console.error("COMPLIANCE_REVIEW_ERROR:", error);
    res.status(500).json({ error: "Failed to review compliance document" });
  }
});

/**
 * GET /admin/queue
 * ADMIN ONLY
 */
router.get("/admin/queue", verifyToken, requireRole("admin"), async (req, res) => {
  try {
    const queue = await prisma.complianceDocument.findMany({
      where: { status: "pending" },
      include: {
        landlord: {
          include: { user: true }
        }
      },
      orderBy: { createdAt: "asc" }
    });
    res.json(queue);
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch review queue" });
  }
});

module.exports = router;
