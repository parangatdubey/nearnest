const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function check() {
  const parents = await prisma.parent.findMany({
    include: {
      occupant: {
        include: {
          student: true,
          unit: true
        }
      }
    }
  });
  console.log(JSON.stringify(parents, null, 2));
}

check().catch(console.error).finally(() => prisma.$disconnect());
