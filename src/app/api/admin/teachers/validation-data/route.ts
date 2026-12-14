import { db } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { authorizeApiRole } from "@/lib/server-access";

export async function GET() {
  const denied = await authorizeApiRole(["ADMIN", "SUPER_ADMIN"]);
  if (denied) return denied;

  try {
    const teachers = await db.teacher.findMany({
      select: {
        id: true,
        staffId: true,
        user: {
          select: {
            name: true,
            email: true,
            phone: true,
          },
        },
        classSubjects: {
          select: {
            class: { select: { name: true } },
            subject: { select: { name: true } },
          },
        },
        formMasters: {
          select: {
            class: { select: { name: true } },
          },
        },
      },
      orderBy: { user: { name: "asc" } },
    });

    return NextResponse.json(teachers);
  } catch (error) {
    console.error("Error fetching teachers for validation:", error);
    return NextResponse.json({ error: "Failed to fetch teachers" }, { status: 500 });
  }
}