require("dotenv").config();
require("./services/intelligence/governanceEventListeners");
const express = require("express");
const cors = require("cors");
const { verifyToken, requireRole } = require("./middlewares/auth");
const crypto = require("crypto");
const logger = require("./lib/logger");
const prisma = require("./prismaClient");


const authRoutes = require("./routes/auth");
const corridorRoutes = require("./routes/corridor");
const studentRoutes = require("./routes/student");
const unitRoutes = require("./routes/unit");
const complaintRoutes = require("./routes/complaint");
const vdpRoutes = require("./routes/vdp");
const institutionRoutes = require("./routes/institution");
const occupancyRoutes = require("./routes/occupancy");
const shortlistRoutes = require("./routes/shortlist");
const landlordRoutes = require("./routes/landlord");
const dawnRoutes = require("./routes/dawn");
const profileRoutes = require("./routes/profile");
const mediaRoutes = require("./routes/media");
const parentRoutes = require("./routes/parentRoutes");
const kycRoutes = require("./routes/kyc");
const agreementRoutes = require("./routes/agreement");
const adminRoutes = require("./routes/admin");
const paymentRoutes = require("./routes/payment");
const stayLogRoutes = require("./routes/stayLog");
const complianceRoutes = require("./routes/compliance");
const { checkAdmin } = require("./middlewares/adminMiddleware");

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 1. Request Correlation Middleware (MUST BE FIRST)
app.use((req, res, next) => {
  const requestId = req.headers["x-nearnest-request-id"] || crypto.randomUUID();
  req.requestId = requestId;
  res.setHeader("x-nearnest-request-id", requestId);
  next();
});

const PORT = Number(process.env.PORT || 5000);

app.get("/", (req, res) => {
  const data = { message: "NearNest Backend Running", version: "1.0.0" };
  res.json({
    success: true,
    data,
    message: "Welcome to NearNest API",
    legacy: data
  });
});

app.get("/health", async (req, res) => {
  let dbStatus = "error";
  try {
    await prisma.$queryRaw`SELECT 1`;
    dbStatus = "connected";
  } catch (err) {
    logger.error("Health check DB failure", err, req);
  }

  const data = {
    status: "ok",
    service: "nearnest-backend",
    port: PORT,
    database: dbStatus,
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  };

  res.json({
    success: true,
    data,
    message: "Service is healthy",
    legacy: data
  });
});

// Routes

app.use("/auth", authRoutes);

// Admin routes - protected by auth
app.use("/admin", verifyToken, requireRole("admin"), adminRoutes);

// Parent routes
app.use("/parent", verifyToken, parentRoutes);


// Other routes
app.use(corridorRoutes);
app.use(studentRoutes);
app.use(unitRoutes);
app.use(complaintRoutes);
app.use(vdpRoutes);
app.use(institutionRoutes);
app.use(occupancyRoutes);
app.use(shortlistRoutes);
app.use(landlordRoutes);
app.use(dawnRoutes);
app.use(profileRoutes);
app.use(mediaRoutes);
app.use("/api/kyc", kycRoutes);
app.use("/api/agreement", agreementRoutes);
app.use("/payment", paymentRoutes);
app.use("/stay-log", stayLogRoutes);
app.use("/compliance", complianceRoutes);
// Managed by individual routes below

// 404 Catch-all
app.use((req, res, next) => {
  const err = new Error(`Route ${req.originalUrl} not found`);
  err.statusCode = 404;
  err.errorCode = "NOT_FOUND";
  next(err);
});

// Global Error Handler
app.use((err, req, res, next) => {
  const status = err.statusCode || 500;
  const message = err.message || "Internal Server Error";
  const errorCode = err.errorCode || "INTERNAL_ERROR";

  logger.error(`Unhandled error: ${message}`, err, req);

  res.status(status).json({
    success: false,
    message,
    errorCode,
    data: null,
    stack: process.env.NODE_ENV === "development" ? err.stack : undefined
  });
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
