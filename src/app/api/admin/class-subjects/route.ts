import { NextResponse } from "next/server";
import { authorizeApiRole } from "@/lib/server-access";

export async function GET() {
  const denied = await authorizeApiRole(["ADMIN", "SUPER_ADMIN"]);
  if (denied) return denied;

  return NextResponse.json({ message: "Admin class-subjects API" });
}
