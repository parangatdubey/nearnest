const { PrismaClient } = require('@prisma/client');

async function run() {
  const prisma = new PrismaClient();
  await prisma.$executeRawUnsafe(`DELETE FROM _prisma_migrations WHERE migration_name='0_init'`);
  console.log('Deleted 0_init from database using Prisma Client.');
  await prisma.$disconnect();
  process.exit(0);
}

run().catch(console.error);
