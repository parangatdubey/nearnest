const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function seedGuestLogs() {
  console.log("Seeding Pseudo Guest Stay Logs for verification...");

  // Target Occupancies from research (IDs 29, 30, 31)
  const targets = [
    { 
      occupantId: 29, 
      unitId: 35, 
      guests: [
        { name: "Rahul Kapoor", phone: "9876543210", state: "ACTIVE", offsetStart: 0, offsetEnd: 3 },
        { name: "Vikram Singh", phone: "9876543211", state: "COMPLETED", offsetStart: -10, offsetEnd: -5 }
      ]
    },
    { 
      occupantId: 30, 
      unitId: 37, 
      guests: [
        { name: "Sanya Malhotra", phone: "9876543212", state: "ACTIVE", offsetStart: 1, offsetEnd: 4 }
      ]
    },
    { 
      occupantId: 31, 
      unitId: 38, 
      guests: [
        { name: "Anil Ambani", phone: "9876543213", state: "COMPLETED", offsetStart: -15, offsetEnd: -10 },
        { name: "Mukesh Ambani", phone: "9876543214", state: "COMPLETED", offsetStart: -20, offsetEnd: -16 }
      ]
    }
  ];

  try {
    for (const t of targets) {
      for (const g of t.guests) {
        const start = new Date();
        start.setDate(start.getDate() + g.offsetStart);
        const end = new Date();
        end.setDate(end.getDate() + g.offsetEnd);

        // UTC Normalization
        const startUTC = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate(), 0, 0, 0, 0));
        const endUTC = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate(), 23, 59, 59, 999));

        const stay = await prisma.stayLog.create({
          data: {
            occupantId: t.occupantId,
            unitId: t.unitId,
            guestNameRaw: g.name,
            guestNameNormalized: g.name.trim().toLowerCase(),
            guestPhone: g.phone.replace(/\D/g, ""),
            startDate: startUTC,
            endDate: endUTC,
            status: g.state
          }
        });
        console.log(`Created ${g.state} stay for ${g.name} (StayID: ${stay.id})`);
      }
    }
    console.log("Seeding complete. Check Student (ID: 46, 47, 48) or Landlord (Unit: 35, 37, 38) dashboards.");
  } catch (err) {
    console.error("Error seeding Guest Logs:", err);
  } finally {
    await prisma.$disconnect();
  }
}

seedGuestLogs();
