const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function migrate() {
  console.log("Starting Parent childIds migration...");
  
  const parents = await prisma.parent.findMany({
    include: {
      occupant: true
    }
  });

  console.log(`Found ${parents.length} parents to check.`);

  for (const parent of parents) {
    if (parent.occupant && (!parent.childIds || parent.childIds.length === 0)) {
      console.log(`Migrating Parent ID ${parent.id}: Linking student ID ${parent.occupant.studentId}`);
      
      await prisma.parent.update({
        where: { id: parent.id },
        data: {
          childIds: {
            set: [parent.occupant.studentId]
          }
        }
      });
    } else {
      console.log(`Skipping Parent ID ${parent.id} (No occupant or already has childIds).`);
    }
  }

  console.log("Migration complete.");
}

migrate()
  .catch(e => {
    console.error("Migration failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
