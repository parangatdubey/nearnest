const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function debug() {
  console.log("--- DEBUG: Payment Visibility ---");

  // 1. Get the parent
  const parent = await prisma.parent.findFirst({
    include: {
      occupant: {
        include: {
          student: true
        }
      }
    }
  });

  if (!parent) {
    console.log("No Parent found in DB.");
  } else {
    console.log("Logged-in Parent child info:");
    console.log(`- Parent ID: ${parent.id}`);
    console.log(`- Email: ${parent.email}`);
    console.log(`- Linked Occupant ID: ${parent.occupantId}`);
    if (parent.occupant) {
      console.log(`- Occupant Unit ID: ${parent.occupant.unitId}`);
      console.log(`- Occupant Student ID: ${parent.occupant.studentId}`);
      if (parent.occupant.student) {
        console.log(`- Student Name: ${parent.occupant.student.name || 'N/A'}`);
      }
    }
  }

  // 2. Get payments
  const payments = await prisma.payment.findMany();
  console.log("\nAll Payment Records in DB:");
  payments.forEach(p => {
    console.log(`- ID: ${p.id}, Unit#: ${p.unitId}, Tenant#: ${p.tenantId}, Month: ${p.month}, Status: ${p.status}`);
  });

  console.log("\n--- DEBUG END ---");
}

debug().finally(() => prisma.$disconnect());
