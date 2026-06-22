const express = require('express');
const router = express.Router();
const prisma = require('../prismaClient');

/**
 * Enhanced document masking with strict validation
 */
function maskDocNumber(type, doc) {
  if (!doc) return "XXXX";
  const sanitized = doc.toString().replace(/\s+/g, '');
  
  if (type === "aadhaar") {
    if (sanitized.length !== 12) return "XXXX";
    return "XXXX-XXXX-" + sanitized.slice(-4);
  }
  
  if (type === "pan") {
    if (sanitized.length !== 10) return "XXXX";
    return sanitized.slice(0, 2) + "XXXXXX" + sanitized.slice(-2);
  }
  
  return "XXXX";
}

/**
 * GET /api/admin/vdp-users
 * Paginated, filtered, and computed VDP monitoring data
 */
router.get('/vdp-users', async (req, res) => {
  try {
    let page = parseInt(req.query.page) || 1;
    let limit = parseInt(req.query.limit) || 20;
    const { status, role, kycStatus } = req.query;

    // Build base filter for VDP pooling (derived logic)
    const baseWhere = {
      OR: [
        { kycStatus: { not: "none" } },
        { student: { shortlists: { some: {} } } },
        { student: { occupancies: { some: {} } } }
      ]
    };

    // Apply additional filters from query
    const where = { ...baseWhere };
    if (role) where.role = role;
    if (kycStatus) where.kycStatus = kycStatus;
    // Note: 'status' filter applies to 'derivedStatus', which is computed. 
    // We'll filter the resulting array if 'status' is provided after fetching.

    const total = await prisma.user.count({ where });
    let totalPages = Math.ceil(total / limit);

    // Pagination fallback logic
    if (page > totalPages && totalPages > 0) {
      page = totalPages;
    }
    
    const skip = (page - 1) * limit;

    const users = await prisma.user.findMany({
      where,
      skip: Math.max(0, skip),
      take: limit,
      include: {
        kyc: true, // Fetch entire KYC object instead of selective sync-sensitive fields
        student: {
          include: {
            institution: { select: { name: true } },
            occupancies: {
              orderBy: { id: 'desc' }, 
              take: 1,
              include: { unit: { select: { id: true } } }
            },
            _count: { select: { shortlists: true } }
          }
        },
        guardian: { select: { id: true } }
      },
      orderBy: { id: 'desc' } // Use ID for sorting if createdAt client generation is pending
    });

    const formattedData = users.map(user => {
      // 1. Determine Assigned Unit strictly from latest Occupancy
      const latestOccupancy = user.student?.occupancies?.[0];
      const assignedUnit = latestOccupancy?.unit?.id || null;

      // 2. Compute Derived Status (Deterministic Hierarchy)
      let derivedStatus = "Not Started";
      if (user.flagged) {
        derivedStatus = "Flagged";
      } else if (user.kycStatus === "none") {
        derivedStatus = "Not Started";
      } else if (user.kycStatus === "pending") {
        derivedStatus = "KYC Pending";
      } else if (user.kycStatus === "verified" && user.agreementStatus === "none") {
        derivedStatus = "Awaiting Agreement";
      } else if (user.agreementStatus === "pending") {
        derivedStatus = "Agreement Pending";
      } else if (user.agreementStatus === "signed") {
        derivedStatus = "Active Tenant";
      }

      // 3. Mask Sensitive Identity Data
      const maskedKYC = user.kyc ? {
        type: user.kyc.type,
        documentNumber: maskDocNumber(user.kyc.type, user.kyc.documentNumber),
        status: user.kyc.status
      } : null;

      // 4. Safe lastActivity Calculation
      const timestamps = [
        user.updatedAt,
        user.kyc?.updatedAt,
        // Agreements aren't formally related in schema, we rely on user.updatedAt which is touched on signing
      ].filter(Boolean);
      
      const lastActivity = timestamps.length > 0 
        ? new Date(Math.max(...timestamps.map(t => new Date(t).getTime())))
        : user.createdAt;

      return {
        userId: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        institute: user.student?.institution?.name || null,
        kycStatus: user.kycStatus,
        agreementStatus: user.agreementStatus,
        flagged: user.flagged,
        flagReason: user.flagReason,
        assignedUnit,
        shortlistedCount: user.student?._count?.shortlists || 0,
        derivedStatus,
        lastActivity,
        kyc: maskedKYC,
        guardianStatus: user.guardian ? "provided" : "none"
      };
    });

    // Handle 'status' query filter for computed field
    let finalData = formattedData;
    if (status) {
      finalData = formattedData.filter(u => u.derivedStatus.toLowerCase() === status.toLowerCase());
    }

    res.json({
      data: finalData,
      total,
      page,
      totalPages
    });
  } catch (error) {
    console.error("VDP search error:", error);
    res.status(500).json({ error: "Failed to fetch VDP users" });
  }
});

/**
 * POST /api/admin/verify-kyc
 */
router.post('/verify-kyc', async (req, res) => {
  try {
    const { userId } = req.body;
    if (!userId) return res.status(400).json({ error: "userId required" });

    const kyc = await prisma.kYC.findUnique({ where: { userId: Number(userId) } });
    
    if (!kyc || kyc.status === "verified") {
      return res.status(400).json({ message: "KYC already verified or missing" });
    }

    await prisma.$transaction([
      prisma.kYC.update({
        where: { userId: Number(userId) },
        data: { status: "verified" }
      }),
      prisma.user.update({
        where: { id: Number(userId) },
        data: {
          isVerified: true,
          kycStatus: "verified",
          updatedAt: new Date() // Force updatedAt trigger
        }
      })
    ]);

    res.json({ success: true, message: "KYC verified and User updated" });
  } catch (error) {
    console.error("KYC verification error:", error);
    res.status(500).json({ error: "KYC verification failed" });
  }
});

/**
 * POST /api/admin/flag-user
 */
router.post('/flag-user', async (req, res) => {
  try {
    const { userId, flagged, reason } = req.body;
    if (userId === undefined) return res.status(400).json({ error: "userId required" });

    await prisma.user.update({
      where: { id: Number(userId) },
      data: {
        flagged: Boolean(flagged),
        flagReason: reason || null,
        updatedAt: new Date() // Trigger record update
      }
    });

    res.json({ success: true, message: `User ${flagged ? 'flagged' : 'unflagged'} successfully` });
  } catch (error) {
    console.error("User flagging error:", error);
    res.status(500).json({ error: "Failed to update user flag status" });
  }
});

module.exports = router;
