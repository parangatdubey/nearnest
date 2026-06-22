const prisma = require("../prismaClient");
const { verifyToken, requireRole } = require("./auth");

// Re-use verifyToken sequentially, followed by a check for PARENT role
// We then attach `req.parent = req.user` for semantics
/**
 * Middleware to verify a user has Parent role and retrieve their child linkage.
 * Assumes verifyToken has already been called.
 */
async function checkParentAccess(req, res, next) {
  // Ensure the role is specifically parent (normalized in verifyToken)
  if (!req.user || req.user.role !== "parent") {
    return res.status(403).json({
      success: false,
      message: "Forbidden: Parent access required",
      errorCode: "FORBIDDEN"
    });
  }

  try {
    const parentId = Number(req.user.id);
    const parent = await prisma.parent.findUnique({
      where: { id: parentId }
    });

    if (!parent) {
      return res.status(404).json({
        success: false,
        message: "Parent record not found",
        errorCode: "NOT_FOUND"
      });
    }

    // Attach to `req.parent` for the controllers to consume cleanly
    req.parent = {
      id: parent.id,
      childIds: parent.childIds || [], // Source of truth for child connectivity
      occupantId: parent.occupantId // Legacy support if needed
    };

    next();
  } catch (dbError) {
    next(dbError);
  }
}

module.exports = {
  checkParentAccess
};
