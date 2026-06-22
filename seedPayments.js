const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function run() {
  console.log("--- Seeding Payment Demo Data ---");

  // 1. Fetch context
  const occupant = await prisma.occupant.findFirst({
    include: {
      student: true,
      unit: {
        include: { landlord: true }
      }
    }
  });

  if (!occupant) {
    console.error("No active occupant found. Please run the main seed script first.");
    return;
  }

  const { studentId, unitId, unit } = occupant;
  const landlordId = unit.landlordId;

  console.log(`Context: Student #${studentId}, Unit #${unitId}, Landlord #${landlordId}`);

  // 2. Clean up existing payments for this student/unit
  await prisma.payment.deleteMany({
    where: { tenantId: studentId, unitId }
  });

  // 3. Create Demo Records
  
  // Record 1: Settled (Verified)
  const p1 = await prisma.payment.create({
    data: {
      unitId,
      tenantId: studentId,
      landlordId,
      amount: unit.rent || 500,
      month: "2026-01",
      status: "VERIFIED",
      paidBy: "parent",
      proofUrl: "https://images.unsplash.com/photo-1554224155-6726b3ff858f?q=80&w=500"
    }
  });

  await prisma.paymentAudit.create({
    data: {
      paymentId: p1.id,
      action: "payment_verified",
      newData: JSON.parse(JSON.stringify(p1)),
      reason: "Initial demo seed verification"
    }
  });

  // Record 2: Awaiting Verification (Paid)
  await prisma.payment.create({
    data: {
      unitId,
      tenantId: studentId,
      landlordId,
      amount: unit.rent || 500,
      month: "2026-02",
      status: "PAID",
      paidBy: "student",
      proofUrl: "https://images.unsplash.com/photo-1563013544-824ae1b704d3?q=80&w=500"
    }
  });

  // Record 3: Outstanding (Pending)
  await prisma.payment.create({
    data: {
      unitId,
      tenantId: studentId,
      landlordId,
      amount: unit.rent || 500,
      month: "2026-03",
      status: "PENDING"
    }
  });

  console.log("Successfully seeded 3 payment records (Settled, Awaiting, Outstanding).");
  console.log("--- Seeding Complete ---");
}

run()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
