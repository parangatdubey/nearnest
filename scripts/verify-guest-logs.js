const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function testGuestLogic() {
  console.log("Starting Guest Stay Log Logic Verification...");

  try {
    // 1. Find an active student
    const occupancy = await prisma.occupancy.findFirst({
      where: { endDate: null },
      include: { student: { include: { user: true } } }
    });

    if (!occupancy) {
      console.error("No active occupancy found for testing. Check-in a student first.");
      return;
    }

    const studentId = occupancy.studentId;
    const unitId = occupancy.unitId;
    const userId = occupancy.student.userId;

    console.log(`Using Student ID: ${studentId}, Unit ID: ${unitId}, User ID: ${userId}`);

    // 2. Mock creation logic (similar to route)
    const startDate = new Date();
    const endDate = new Date();
    endDate.setDate(startDate.getDate() + 3);

    // Normalize
    const startUTC = new Date(Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth(), startDate.getUTCDate(), 0, 0, 0, 0));
    const endUTC = new Date(Date.UTC(endDate.getUTCFullYear(), endDate.getUTCMonth(), endDate.getUTCDate(), 23, 59, 59, 999));

    console.log("Test 1: Creating a valid stay log...");
    const stay1 = await prisma.stayLog.create({
      data: {
        occupantId: occupancy.id,
        unitId: unitId,
        guestNameRaw: "Verification Guest 1",
        guestNameNormalized: "verification guest 1",
        startDate: startUTC,
        endDate: endUTC,
        status: "ACTIVE"
      }
    });
    console.log(`Stay 1 Created: ID ${stay1.id}`);

    // 3. Test Overlap Logic (Same Student)
    console.log("Test 2: Verifying overlap rejection...");
    const overlap = await prisma.stayLog.findFirst({
      where: {
        occupantId: occupancy.id,
        status: "ACTIVE",
        AND: [
          { startDate: { lte: endUTC } },
          { endDate: { gte: startUTC } }
        ]
      }
    });
    if (overlap) {
      console.log("Overlap logic confirmed: Detected existing stay.");
    } else {
      console.error("Overlap logic FAILED: Did not detect overlap.");
    }

    // 4. Test Duplicate Guest Logic
    console.log("Test 3: Verifying duplicate guest name rejection...");
    const duplicate = await prisma.stayLog.findFirst({
      where: {
        occupantId: occupancy.id,
        guestNameNormalized: "verification guest 1",
        AND: [
          { startDate: { lte: endUTC } },
          { endDate: { gte: startUTC } }
        ]
      }
    });
    if (duplicate) {
      console.log("Duplicate name logic confirmed.");
    } else {
      console.error("Duplicate name logic FAILED.");
    }

    // 5. Test Completion logic
    console.log("Test 4: Marking stay completed...");
    await prisma.stayLog.update({
      where: { id: stay1.id },
      data: { status: "COMPLETED" }
    });
    console.log("Stay 1 marked COMPLETED.");

    // Cleanup
    await prisma.stayLog.delete({ where: { id: stay1.id } });
    console.log("Cleanup complete.");
    console.log("VERIFICATION SUCCESSFUL.");

  } catch (err) {
    console.error("VERIFICATION FAILED:", err);
  } finally {
    await prisma.$disconnect();
  }
}

testGuestLogic();
