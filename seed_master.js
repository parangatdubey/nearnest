const bcrypt = require("bcrypt");
const { PrismaClient } = require("@prisma/client");
const { calculateTrustScore } = require("./services/intelligence/trustEngine");
const { generateOccupantId } = require("./services/occupantIdService");

const prisma = new PrismaClient();
const BCRYPT_ROUNDS = 10;
const NOW = new Date();

function daysAgo(days) {
  return new Date(NOW.getTime() - days * 24 * 60 * 60 * 1000);
}

function hoursAfter(date, hours) {
  return new Date(date.getTime() + hours * 60 * 60 * 1000);
}

async function hashPassword(plain) {
  return bcrypt.hash(plain, BCRYPT_ROUNDS);
}

async function resetDatabase() {
  console.log("Cleaning up database...");
  const models = [
    "paymentAudit", "payment", "stayLog", "auditLog", "complaint", 
    "parent", "occupancy", "occupant", "unitMedia", "structuralChecklist", 
    "operationalChecklist", "shortlist", "vDPEntry", "agreement", 
    "kYC", "guardian", "complianceDocument", "unit", "student", "landlord", 
    "institution", "corridor", "user"
  ];

  for (const model of models) {
    if (prisma[model]) {
      await prisma[model].deleteMany({});
    } else {
      console.warn(`Model ${model} not found in prisma client, skipping...`);
    }
  }
  console.log("Cleanup complete.");
}

async function main() {
  await resetDatabase();

  const commonPassword = await hashPassword("pass123");

  // 1. Geography
  console.log("Seeding Corridors...");
  const mainCorridor = await prisma.corridor.create({
    data: { name: "Rajiv Gandhi Nagar", cityCode: 32 },
  });
  const techCorridor = await prisma.corridor.create({
    data: { name: "Vigyan Nagar", cityCode: 33 },
  });

  console.log("Seeding Institutions...");
  const instA = await prisma.institution.create({
    data: { name: "Allen Career Institute", corridorId: mainCorridor.id },
  });
  const instB = await prisma.institution.create({
    data: { name: "Resonance Edu", corridorId: techCorridor.id },
  });

  // 2. Identities
  console.log("Seeding Users...");
  const adminUser = await prisma.user.create({
    data: {
      name: "Super Admin",
      email: "admin@nearnest.com",
      password: commonPassword,
      role: "admin",
      isVerified: true
    }
  });

  const landlordUser = await prisma.user.create({
    data: {
      name: "Landlord Legacy",
      email: "landlord@nearnest.com",
      password: commonPassword,
      role: "landlord",
      isVerified: true
    }
  });
  const landlord = await prisma.landlord.create({
    data: { userId: landlordUser.id }
  });

  // Children
  const aaravUser = await prisma.user.create({
    data: { name: "Aarav Jain", email: "aarav@nearnest.com", password: commonPassword, role: "student", isVerified: true }
  });
  const aarav = await prisma.student.create({
    data: { name: "Aarav Jain", intake: "2026A", userId: aaravUser.id, corridorId: mainCorridor.id, institutionId: instA.id }
  });

  const nehaUser = await prisma.user.create({
    data: { name: "Neha Sharma", email: "neha@nearnest.com", password: commonPassword, role: "student", isVerified: true }
  });
  const neha = await prisma.student.create({
    data: { name: "Neha Sharma", intake: "2025B", userId: nehaUser.id, corridorId: mainCorridor.id, institutionId: instA.id }
  });

  // 3. The Units
  console.log("Seeding Units...");
  
  // UNIT 1: The Gold Standard
  const goldUnit = await prisma.unit.create({
    data: {
      corridorId: mainCorridor.id,
      landlordId: landlord.id,
      status: "approved",
      trustScore: 92,
      rent: 12000,
      ac: true,
      occupancyType: "Single",
      capacity: 10,
      structuralApproved: true,
      operationalBaselineApproved: true,
      structuralChecklist: {
        create: { fireExit: true, wiringSafe: true, plumbingSafe: true, occupancyCompliant: true, approved: true }
      },
      operationalChecklist: {
        create: { bedAvailable: true, waterAvailable: true, toiletsAvailable: true, ventilationGood: true, approved: true, selfDeclaration: "All parameters verified by third party audit." }
      }
    }
  });

  // UNIT 2: The Troubled Unit (Suspended)
  const troubledUnit = await prisma.unit.create({
    data: {
      corridorId: mainCorridor.id,
      landlordId: landlord.id,
      status: "suspended",
      trustScore: 28,
      rent: 8000,
      ac: false,
      occupancyType: "Double",
      capacity: 20,
      auditRequired: true,
      structuralApproved: false,
      operationalBaselineApproved: false,
      structuralChecklist: {
        create: { fireExit: false, wiringSafe: false, plumbingSafe: true, occupancyCompliant: false, approved: false }
      },
      operationalChecklist: {
        create: { bedAvailable: true, waterAvailable: false, toiletsAvailable: true, ventilationGood: false, approved: false }
      }
    }
  });

  // 4. Occupancies
  console.log("Creating Occupancies...");
  const aaravOccupantId = generateOccupantId({ cityCode: 32, corridorCode: mainCorridor.id, hostelCode: goldUnit.id, roomNumber: 101, occupantIndex: 1 });
  const aaravOccupant = await prisma.occupant.create({
    data: {
      publicId: aaravOccupantId,
      cityCode: 32, corridorCode: mainCorridor.id, hostelCode: goldUnit.id, roomNumber: 101, occupantIndex: 1,
      studentId: aarav.id,
      unitId: goldUnit.id,
      active: true
    }
  });
  await prisma.occupancy.create({
    data: { unitId: goldUnit.id, studentId: aarav.id, startDate: daysAgo(60) }
  });
  const aaravOccupancy = await prisma.occupancy.findFirst({ where: { studentId: aarav.id, endDate: null } });

  const nehaOccupantId = generateOccupantId({ cityCode: 32, corridorCode: mainCorridor.id, hostelCode: troubledUnit.id, roomNumber: 202, occupantIndex: 1 });
  const nehaOccupant = await prisma.occupant.create({
    data: {
      publicId: nehaOccupantId,
      cityCode: 32, corridorCode: mainCorridor.id, hostelCode: troubledUnit.id, roomNumber: 202, occupantIndex: 1,
      studentId: neha.id,
      unitId: troubledUnit.id,
      active: true
    }
  });
  await prisma.occupancy.create({
    data: { unitId: troubledUnit.id, studentId: neha.id, startDate: daysAgo(30) }
  });
  const nehaOccupancy = await prisma.occupancy.findFirst({ where: { studentId: neha.id, endDate: null } });

  // 5. THE PARENT (Rajesh Jain)
  console.log("Seeding Master Parent...");
  const rajesh = await prisma.parent.create({
    data: {
      name: "Rajesh Jain",
      email: "parent@nearnest.com",
      password: commonPassword,
      phoneNumber: "+919876543210",
      occupantId: aaravOccupant.id, // Primary
      childIds: [aarav.id, neha.id] // Both children
    }
  });

  // 6. Complaints (Incidents)
  console.log("Seeding Complaints...");
  // Resolved on time for Aarav
  await prisma.complaint.create({
    data: {
      unitId: goldUnit.id,
      studentId: aarav.id,
      occupantRecordId: aaravOccupant.id,
      severity: 2,
      message: "Water heater minor issue",
      incidentType: "water",
      createdAt: daysAgo(50),
      resolved: true,
      resolvedAt: daysAgo(49),
      slaDeadline: daysAgo(48)
    }
  });

  // Active Breached for Neha (The story of neglect)
  await prisma.complaint.create({
    data: {
      unitId: troubledUnit.id,
      studentId: neha.id,
      occupantRecordId: nehaOccupant.id,
      severity: 5,
      message: "No drinking water supply in the entire floor for 3 days!",
      incidentType: "water",
      incidentFlag: true,
      createdAt: daysAgo(10),
      resolved: false,
      slaDeadline: daysAgo(8)
    }
  });

  // Active Hazard for Neha
  await prisma.complaint.create({
    data: {
      unitId: troubledUnit.id,
      studentId: neha.id,
      occupantRecordId: nehaOccupant.id,
      severity: 4,
      message: "Loose electrical wires in common area",
      incidentType: "electricity",
      incidentFlag: true,
      createdAt: daysAgo(2),
      resolved: false,
      slaDeadline: daysAgo(0)
    }
  });

  // 7. Stay Logs (Visitors)
  console.log("Seeding Visitor Logs...");
  // Completed stay for Aarav
  await prisma.stayLog.create({
    data: {
      occupantId: aaravOccupancy.id,
      unitId: goldUnit.id,
      guestNameRaw: "Vikram Jain",
      guestNameNormalized: "vikram jain",
      guestPhone: "9988776655",
      startDate: daysAgo(40),
      endDate: daysAgo(38),
      status: "COMPLETED"
    }
  });

  // Active stay for Aarav (Current)
  await prisma.stayLog.create({
    data: {
      occupantId: aaravOccupancy.id,
      unitId: goldUnit.id,
      guestNameRaw: "Sunita Jain",
      guestNameNormalized: "sunita jain",
      guestPhone: "9988776654",
      startDate: daysAgo(1),
      endDate: daysAgo(-2), // Future
      status: "ACTIVE"
    }
  });

  // 8. Payments
  console.log("Seeding Payments...");
  // Aarav - 2 months PAID
  await prisma.payment.createMany({
    data: [
      { unitId: goldUnit.id, tenantId: aarav.id, landlordId: landlord.id, amount: 12000, month: "2026-02", status: "PAID", paidBy: "parent" },
      { unitId: goldUnit.id, tenantId: aarav.id, landlordId: landlord.id, amount: 12000, month: "2026-03", status: "PAID", paidBy: "parent" },
      { unitId: goldUnit.id, tenantId: aarav.id, landlordId: landlord.id, amount: 12000, month: "2026-04", status: "PENDING" }
    ]
  });

  // Neha - 1 month PAID, 1 month PENDING
  await prisma.payment.createMany({
    data: [
      { unitId: troubledUnit.id, tenantId: neha.id, landlordId: landlord.id, amount: 8000, month: "2026-03", status: "PAID", paidBy: "student" },
      { unitId: troubledUnit.id, tenantId: neha.id, landlordId: landlord.id, amount: 8000, month: "2026-04", status: "PENDING" }
    ]
  });

  // 9. Audits & Logs
  console.log("Finalizing Audit History...");
  await prisma.auditLog.create({
    data: {
      unitId: troubledUnit.id,
      triggerType: "incident",
      reason: "Critical safety hazard reported: Exposed wiring and water shortage.",
      correctiveAction: "Full electrical rewire and water pump replacement required.",
      correctiveDeadline: daysAgo(-10),
      resolved: false
    }
  });

  // Media
  await prisma.unitMedia.create({
    data: {
      unitId: goldUnit.id,
      type: "photo",
      storageKey: "demo/gold-room.jpg",
      publicUrl: "https://images.unsplash.com/photo-1522770179533-24471fcdba45",
      fileName: "room.jpg",
      mimeType: "image/jpeg",
      sizeInBytes: 1024000,
      uploadedById: landlordUser.id
    }
  });

  console.log("--------------------------------------------------");
  console.log("MASTER DEMO SEED COMPLETED");
  console.log("--------------------------------------------------");
  console.log("PARENT CREDENTIALS:");
  console.log("Email: parent@nearnest.com");
  console.log("Pass: pass123");
  console.log("Children: Aarav Jain (High Trust Unit), Neha Sharma (Suspended Unit)");
  console.log("--------------------------------------------------");
  console.log("LANDLORD CREDENTIALS:");
  console.log("Email: landlord@nearnest.com");
  console.log("Units: 2 (1 Approved, 1 Suspended)");
  console.log("--------------------------------------------------");
  console.log("ADMIN CREDENTIALS:");
  console.log("Email: admin@nearnest.com");
  console.log("--------------------------------------------------");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
