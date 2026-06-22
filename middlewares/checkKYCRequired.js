const prisma = require("../prismaClient");

async function checkKYCRequired(req, res, next) {
  if (!req.user || !req.user.id) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }
    
    if (user.isVerified === false) {
      return res.status(403).json({
        message: "KYC required",
        redirectTo: "/kyc-lite"
      });
    }
    
    return next();
  } catch (error) {
    console.error("KYC middleware error:", error);
    return res.status(500).json({ error: "Server error checking verification" });
  }
}

module.exports = { checkKYCRequired };
