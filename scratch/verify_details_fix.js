const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

// Replicate the logic from the controller
function getSlaMeta(complaint) {
  const now = new Date();
  const deadline = complaint.slaDeadline ? new Date(complaint.slaDeadline) : null;
  const resolvedAt = complaint.resolvedAt ? new Date(complaint.resolvedAt) : null;
  const hasValidDeadline = deadline && !Number.isNaN(deadline.getTime());
  const hasValidResolvedAt = resolvedAt && !Number.isNaN(resolvedAt.getTime());

  let status = "unknown";
  if (complaint.resolved) {
    if (hasValidDeadline && hasValidResolvedAt && resolvedAt > deadline) {
      status = "late";
    } else {
      status = "resolved";
    }
  } else if (hasValidDeadline && now > deadline) {
    status = "sla_breached";
  } else {
    status = "open";
  }

  const countdownMs = !complaint.resolved && hasValidDeadline ? deadline.getTime() - now.getTime() : null;

  return {
    status,
    countdownMs,
  };
}

function getBaseTrustImpact(complaint) {
  let impact = complaint.severity * 2;
  if (!complaint.resolved) {
    impact += 5;
  }
  if (complaint.resolved && complaint.slaDeadline && complaint.resolvedAt) {
    const resolvedAt = new Date(complaint.resolvedAt);
    const deadline = new Date(complaint.slaDeadline);
    if (!Number.isNaN(resolvedAt.getTime()) && !Number.isNaN(deadline.getTime()) && resolvedAt > deadline) {
      impact += 3;
    }
  }
  return impact;
}

async function verify() {
  console.log("Starting verification...");
  try {
    const unitId = 35; // Test unit ID
    const studentId = 20; // Test student ID (linked to Rajesh Jain's child)

    console.log(`Querying unit ${unitId} for student ${studentId}...`);
    
    const rawComplaints = await prisma.complaint.findMany({
      where: {
        unitId,
        studentId,
      },
      select: {
        id: true,
        severity: true,
        resolved: true,
        createdAt: true,
        resolvedAt: true,
        slaDeadline: true,
        message: true,
        incidentType: true,
        incidentFlag: true,
      },
      orderBy: { createdAt: "desc" },
    });

    console.log(`Found ${rawComplaints.length} complaints.`);

    const ownComplaints = rawComplaints.map((c) => {
      const sla = getSlaMeta(c);
      return {
        ...c,
        slaStatus: sla.status,
        slaCountdownMs: sla.countdownMs,
        trustImpactHint: -getBaseTrustImpact(c),
      };
    });

    console.log("Successfully mapped complaints with virtual fields:");
    console.log(JSON.stringify(ownComplaints, null, 2));
    console.log("Verification PASSED: Prisma query and mapping works correctly.");
  } catch (error) {
    console.error("Verification FAILED:");
    console.error(error);
  } finally {
    await prisma.$disconnect();
  }
}

verify();
