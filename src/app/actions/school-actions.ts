"use server";

import { db } from "@/lib/prisma";
import { revalidatePath, updateTag } from "next/cache";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { requireUserRole } from "@/lib/server-access";
import { invalidateAllResultPdfs } from "@/lib/result-pdf-r2";

export type School = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  address: string | null;
  website: string | null;
  motto: string | null;
  principalName: string | null;
  resultCardPrice: number;
  createdAt: Date;
  updatedAt: Date;
  adminUserId: string;
};

export async function getSchools() {
  await requireUserRole(["SUPER_ADMIN"]);
  try {
    const schools = await db.school.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        address: true,
        website: true,
        motto: true,
        principalName: true,
        resultCardPrice: true,
        createdAt: true,
        updatedAt: true,
        adminUserId: true,
      },
    });
    return { success: true, schools };
  } catch {
    return { success: false, error: "Failed to fetch schools." };
  }
}

export async function updateSchool(id: string, data: {
  name?: string;
  email?: string;
  phone?: string;
  address?: string;
  website?: string;
  motto?: string;
  principalName?: string;
  resultCardPrice?: number;
}) {
  await requireUserRole(["SUPER_ADMIN"]);
  try {
    const [school] = await db.$transaction([
      db.school.update({
        where: { id },
        data,
        select: { id: true },
      }),
    ]);
    await invalidateAllResultPdfs();
    revalidatePath("/super-admin");
    revalidatePath("/admin/settings");
    revalidatePath("/admin/id-cards");
    revalidatePath("/student");
    updateTag(CACHE_TAGS.schoolBranding);
    return { success: true, school };
  } catch (error) {
    console.error("Failed to update school:", error);
    return { success: false, error: "Failed to update school." };
  }
}

export async function deleteSchool(id: string) {
  await requireUserRole(["SUPER_ADMIN"]);
  try {
    await db.$transaction([
      db.school.delete({ where: { id } }),
    ]);
    await invalidateAllResultPdfs();
    revalidatePath("/super-admin");
    revalidatePath("/student");
    updateTag(CACHE_TAGS.schoolBranding);
    return { success: true };
  } catch {
    return { success: false, error: "Failed to delete school." };
  }
}
