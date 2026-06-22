-- CreateEnum
CREATE TYPE "StayStatus" AS ENUM ('ACTIVE', 'COMPLETED');

-- CreateTable
CREATE TABLE "StayLog" (
    "id" SERIAL NOT NULL,
    "occupantId" INTEGER NOT NULL,
    "unitId" INTEGER NOT NULL,
    "guestNameRaw" TEXT NOT NULL,
    "guestNameNormalized" TEXT NOT NULL,
    "guestPhone" TEXT,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3) NOT NULL,
    "status" "StayStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StayLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "StayLog_unitId_status_idx" ON "StayLog"("unitId", "status");

-- CreateIndex
CREATE INDEX "StayLog_occupantId_status_idx" ON "StayLog"("occupantId", "status");

-- AddForeignKey
ALTER TABLE "StayLog" ADD CONSTRAINT "StayLog_occupantId_fkey" FOREIGN KEY ("occupantId") REFERENCES "Occupancy"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StayLog" ADD CONSTRAINT "StayLog_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
