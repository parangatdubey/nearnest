CREATE TABLE "Parent" (
    "id" SERIAL NOT NULL,
    "occupantId" INTEGER NOT NULL,
    "name" TEXT NOT NULL DEFAULT '',
    "email" TEXT NOT NULL,
    "phoneNumber" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Parent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Parent_email_key" ON "Parent"("email");

ALTER TABLE "Parent" ADD CONSTRAINT "Parent_occupantId_fkey" FOREIGN KEY ("occupantId") REFERENCES "Occupant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
