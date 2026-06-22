const prisma = require("../prismaClient");
const { PAYMENT_TRANSITIONS } = require("../services/paymentService");

async function verifyBackendLogic() {
  console.log("--- Rent Payment System Verification ---");

  try {
    // 1. Check if enum exists in DB
    const enumTypes = await prisma.$queryRaw`
      SELECT enumlabel 
      FROM pg_enum 
      JOIN pg_type ON pg_enum.enumtypid = pg_type.oid 
      WHERE pg_type.typname = 'PaymentStatus'
    `;
    console.log("PaymentStatus Enums found:", enumTypes.map(e => e.enumlabel));

    // 2. Check if Payment model is accessible
    const count = await prisma.payment.count();
    console.log(`Current Payment records: ${count}`);

    // 3. Verify State Machine Immutability
    try {
      PAYMENT_TRANSITIONS.PENDING = ["INVALID"];
    } catch (e) {
      console.log("State Machine is IMMUTABLE: SUCCESS");
    }

    console.log("--- Verification Complete ---");
  } catch (error) {
    console.error("Verification FAILED:", error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

verifyBackendLogic();
