"use server";

import { db } from "@/lib/prisma";

import { revalidatePath, updateTag } from "next/cache";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { CACHE_TAGS } from "@/lib/cache-tags";

export async function setClassPassword(
  termId: string,
  classId: string,
  password: string,
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (
    !session ||
    (session.user.role !== "ADMIN" && session.user.role !== "SUPER_ADMIN")
  ) {
    throw new Error("Unauthorized");
  }

  if (!password.trim()) throw new Error("Enter a result password.");

  await db.termCardPassword.upsert({
    where: {
      termId_classId: { termId, classId },
    },
    update: { password },
    create: { termId, classId, password },
  });
  revalidatePath("/admin/card-passwords");
  revalidatePath("/student");
  revalidatePath("/student/results");
  updateTag(CACHE_TAGS.resultAccess);
}
