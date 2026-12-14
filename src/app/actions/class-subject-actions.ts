// src/app/actions/class-subject-actions.ts
"use server";

import { db } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { requireUserRole } from "@/lib/server-access";

export async function assignSubjectToClass(data: {
  classId: string;
  subjectId: string;
  teacherId?: string;
}) {
  await requireUserRole(["ADMIN", "SUPER_ADMIN"]);
  try {
    await db.classSubject.upsert({
      where: {
        classId_subjectId: {
          classId: data.classId,
          subjectId: data.subjectId,
        },
      },
      update: {
        teacherId: data.teacherId ?? null,
      },
      create: {
        classId: data.classId,
        subjectId: data.subjectId,
        teacherId: data.teacherId ?? null,
      },
    });

    revalidatePath("/admin/classes");
    return { success: true };
  } catch {
    return { success: false, error: "Failed to assign subject to class." };
  }
}

export async function removeSubjectFromClass(classSubjectId: string) {
  await requireUserRole(["ADMIN", "SUPER_ADMIN"]);
  const scoreCount = await db.score.count({ where: { classSubjectId } });
  if (scoreCount > 0) {
    return {
      success: false,
      error: "Cannot remove a subject-class that has recorded scores.",
    };
  }

  await db.classSubject.delete({ where: { id: classSubjectId } });
  revalidatePath("/admin/classes");
  return { success: true };
}
