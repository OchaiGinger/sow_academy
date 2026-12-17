"use server";

import { db } from "@/lib/prisma";
import { revalidatePath, updateTag } from "next/cache";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { requireUserRole } from "@/lib/server-access";
import { invalidateAllResultPdfs } from "@/lib/result-pdf-r2";

export async function upsertClass(data: {
  id?: string;
  name: string;
  level: string;
  arm: string;
}) {
  await requireUserRole(["ADMIN", "SUPER_ADMIN"]);
  try {
    if (data.id) {
      await db.$transaction([
        db.class.update({
          where: { id: data.id },
          data: { name: data.name, level: data.level, arm: data.arm },
          select: { id: true },
        }),
      ]);
      await invalidateAllResultPdfs();
    } else {
      await db.class.create({
        data: { name: data.name, level: data.level, arm: data.arm },
        select: { id: true },
      });
    }
    revalidatePath("/admin/classes");
    revalidatePath("/admin/id-cards");
    revalidatePath("/student");
    updateTag(CACHE_TAGS.studentRecords);
    return { success: true };
  } catch {
    return { success: false, error: "Class name must be unique." };
  }
}

export async function deleteClass(id: string) {
  await requireUserRole(["ADMIN", "SUPER_ADMIN"]);
  try {
    const cls = await db.class.findUnique({
      where: { id },
      select: {
        id: true,
        students: { select: { id: true } },
        classSubjects: { select: { id: true } },
        formMasters: { select: { id: true } },
      },
    });

    if (!cls) return { success: false, error: "Class not found." };

    const blockers: string[] = [];
    if (cls.students.length > 0) blockers.push(`${cls.students.length} students`);
    if (cls.classSubjects.length > 0) blockers.push(`${cls.classSubjects.length} subjects`);
    if (cls.formMasters.length > 0) blockers.push("a form master");

    if (blockers.length > 0) {
      return {
        success: false,
        error: `Cannot delete class because it still has: ${blockers.join(", ")}. Please reassign or remove them first.`,
      };
    }

    await db.class.delete({ where: { id } });
    revalidatePath("/admin/classes");
    return { success: true };
  } catch {
    return { success: false, error: "Failed to delete class." };
  }
}
