const express = require("express");
const router = express.Router();
const parentController = require("../controllers/parentController");
const { checkParentAccess } = require("../middlewares/checkParentAccess");

// Legacy standalone auth stripped in favor of centralized /auth


// Protected endpoints (READ ONLY)
router.use(checkParentAccess);
router.get("/dashboard", parentController.getDashboard);
router.get("/complaints", parentController.getComplaints);
router.get("/history", parentController.getHistory);
router.get("/trust-score", parentController.getTrustScore);

// ALL POST/PUT/DELETE attempts to protected parent routes should be systematically rejected
// Removed manual wildcard catches as Express will naturally 404 on undefined routes.

module.exports = router;
