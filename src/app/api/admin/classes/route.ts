import { NextResponse } from "next/server";
import { db } from "@/lib/prisma";
import { authorizeApiRole } from "@/lib/server-access";

export async function GET() {
  const denied = await authorizeApiRole(["ADMIN", "SUPER_ADMIN"]);
  if (denied) return denied;

  const classes = await db.class.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });
  return NextResponse.json(classes);
}
