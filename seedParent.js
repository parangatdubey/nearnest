const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');
const prisma = new PrismaClient();

async function run() {
  const occupant = await prisma.occupant.findFirst();
  if (!occupant) {
    console.log("No occupant found in DB!");
    return;
  }
  
  const email = "parent@example.com";
  const password = "password123";
  const hashedPassword = await bcrypt.hash(password, 10);
  
  // Clean up if already exists
  await prisma.parent.deleteMany({ where: { email }});
  
  const parent = await prisma.parent.create({
    data: {
      email,
      phoneNumber: "+1234567890",
      password: hashedPassword,
      occupantId: occupant.id
    }
  });

  console.log(`\nSuccessfully created Parent Credentials:`);
  console.log(`Email: ${email}`);
  console.log(`Password: ${password}`);
  console.log(`Bound to Occupant ID: ${occupant.id}\n`);
}

run().catch(console.error).finally(() => prisma.$disconnect());
