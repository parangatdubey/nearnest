const jwt = require("jsonwebtoken");

const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET) {
  throw new Error("JWT_SECRET environment variable is required");
}

function verifyToken(req, res, next) {
  try {
    const authHeader = req.headers.authorization || "";
    const [scheme, token] = authHeader.split(" ");

    if (scheme !== "Bearer" || !token) {
      return res.status(401).json({
        success: false,
        message: "Missing or invalid authorization token",
        errorCode: "AUTH_REQUIRED"
      });
    }

    const payload = jwt.verify(token, JWT_SECRET);
    req.user = {
      id: payload.id,
      role: (payload.role || "").toLowerCase(),
    };
    return next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired token",
      errorCode: "INVALID_TOKEN"
    });
  }
}

function requireRole(...allowedRoles) {
  const normalizedAllowed = allowedRoles.map(r => r.toLowerCase());
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Unauthorized",
        errorCode: "AUTH_REQUIRED"
      });
    }
    if (!normalizedAllowed.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "Forbidden: Insufficient permissions",
        errorCode: "FORBIDDEN"
      });
    }
    return next();
  };
}

module.exports = {
  JWT_SECRET,
  verifyToken,
  requireRole,
};
