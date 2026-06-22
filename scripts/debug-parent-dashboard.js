const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function debugData() {
  console.log("--- DEBUG DATA START ---");
  try {
    // 1. All StayLogs
    const logs = await prisma.stayLog.findMany({
      include: { occupancy: true }
    });
    console.log("Total StayLogs:", logs.length);
    console.log("StayLogs Snapshot:", JSON.stringify(logs, null, 2));

    // 2. Parent Linkage for Rajesh (ID 4)
    const parent = await prisma.parent.findUnique({
      where: { id: 4 },
      include: { occupant: true }
    });
    console.log("Parent Rajesh:", JSON.stringify(parent, null, 2));

    if (parent && parent.occupant) {
      console.log("Child Student ID:", parent.occupant.studentId);
      
      // 3. Test the specific query used in stayLog.js
      const filteredLogs = await prisma.stayLog.findMany({
        where: {
          unitId: parent.occupant.unitId,
          occupancy: { studentId: parent.occupant.studentId }
        }
      });
      console.log("Filtered StayLogs for Parent:", filteredLogs.length);
    }

    // 4. Complaints for Rajesh's child
    if (parent && parent.occupant) {
       const complaints = await prisma.complaint.findMany({
         where: { occupantRecordId: parent.occupantId }
       });
       console.log("Complaints for Rajesh child:", complaints.length);
    }

  } catch (err) {
    console.error("DEBUG ERROR:", err);
  } finally {
    await prisma.$disconnect();
    console.log("--- DEBUG DATA END ---");
  }
}

debugData();
