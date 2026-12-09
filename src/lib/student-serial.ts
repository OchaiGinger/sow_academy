import { db } from "@/lib/prisma";

const SEQUENCE_ID = "student";

export async function generateStudentAdmissionNo() {
  let sequence = await db.studentSerialSequence.findUnique({
    where: { id: SEQUENCE_ID },
  });

  if (sequence) {
    sequence = await db.studentSerialSequence.update({
      where: { id: SEQUENCE_ID },
      data: { nextValue: { increment: 1 } },
    });
  } else {
    const students = await db.student.findMany({
      select: { admissionNo: true },
    });
    const lastAssignedNumber = students.reduce((highest, student) => {
      const match = student.admissionNo.match(/^SOWA\/ST\/\d{2}\/(\d+)$/i);
      const assignedNumber = match ? Number(match[1]) : 0;
      return Number.isSafeInteger(assignedNumber)
        ? Math.max(highest, assignedNumber)
        : highest;
    }, 0);

    sequence = await db.studentSerialSequence.upsert({
      where: { id: SEQUENCE_ID },
      create: { id: SEQUENCE_ID, nextValue: lastAssignedNumber + 1 },
      update: { nextValue: { increment: 1 } },
    });
  }

  const year = new Date().getFullYear().toString().slice(-2);
  return `SOWA/ST/${year}/${sequence.nextValue.toString().padStart(3, "0")}`;
}
