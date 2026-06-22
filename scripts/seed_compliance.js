const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcrypt");

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding Compliance System test data...");

  // 1. Create a specific "High-Compliance" Landlord
  const passwordHash = await bcrypt.hash("landlord123", 10);
  
  const user = await prisma.user.upsert({
    where: { email: "rajesh.sharma@nearnest.com" },
    update: {},
    create: {
      name: "Rajesh Kumar Sharma",
      email: "rajesh.sharma@nearnest.com",
      password: passwordHash,
      role: "landlord",
    },
  });

  const landlord = await prisma.landlord.upsert({
    where: { userId: user.id },
    update: {},
    create: { userId: user.id },
  });

  // 2. Clear old compliance docs for this landlord to start fresh
  await prisma.complianceDocument.deleteMany({
    where: { landlordId: landlord.id },
  });

  // 3. Create Compliance Documents based on images
  // Image 3: Trade Licence (Uttar Pradesh) - VERIFIED
  await prisma.complianceDocument.create({
    data: {
      landlordId: landlord.id,
      type: "TRADE_LICENSE",
      documentUrl: "https://i.imgur.com/vHqY7pR.jpeg", // Trade Licence image
      documentId: "BL-UPB-2026-0045",
      expiryDate: new Date("2027-03-11"),
      status: "verified",
    },
  });

  // Image 2: Fire Safety Certificate (Ahmedabad) - VERIFIED
  await prisma.complianceDocument.create({
    data: {
      landlordId: landlord.id,
      type: "FIRE_NOC",
      documentUrl: "https://i.imgur.com/G4Vz9z8.jpeg", // Fire Certificate image
      documentId: "FNOC-SWS-011-R-C-0500004",
      expiryDate: new Date("2029-06-10"),
      status: "verified",
    },
  });

  // Image 1: Stability Certificate (Mumbai) - VERIFIED
  await prisma.complianceDocument.create({
    data: {
      landlordId: landlord.id,
      type: "BUILDING_SAFETY",
      documentUrl: "https://i.imgur.com/3Z6Ym6K.jpeg", // Stability Certificate image
      documentId: "MAHIM-295-D161124",
      expiryDate: new Date("2025-11-15"), // This one is soon-to-expire or expired depending on "now"
      status: "verified",
    },
  });

  // Image 0: Aadhaar Card (Samarth Sharma) - PENDING
  // We'll treat this as a Police Verification submission
  await prisma.complianceDocument.create({
    data: {
      landlordId: landlord.id,
      type: "POLICE_VERIFICATION",
      documentUrl: "https://i.imgur.com/Xv7Xz2z.jpeg", // Aadhaar image
      documentId: "1234-5678-9012",
      status: "pending",
    },
  });

  // Image 4: Rental Agreement - OTHER
  await prisma.complianceDocument.create({
    data: {
      landlordId: landlord.id,
      type: "OTHER",
      documentUrl: "https://i.imgur.com/pZqN6Yl.jpeg", // Rental Agreement image
      documentId: "RENT-UP-2026-001",
      status: "verified",
    },
  });

  // 4. Create some units for this landlord to see them in the dashboard
  let corridor = await prisma.corridor.findFirst({ where: { cityCode: 21 } });
  if (!corridor) {
    corridor = await prisma.corridor.create({
      data: { name: "Test Corridor", cityCode: 21 }
    });
  }
  
  await prisma.unit.create({
    data: {
      landlordId: landlord.id,
      corridorId: corridor.id,
      rent: 12000,
      distanceKm: 0.5,
      capacity: 2,
      status: "approved",
      trustScore: 85,
    }
  });

  console.log(`Compliance Seeding Complete!`);
  console.log(`Landlord: Rajesh Kumar Sharma (${user.email})`);
  console.log(`Expected Score: 75% (3/4 verified, 1 pending)`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
