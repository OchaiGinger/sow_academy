import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";

export const dynamic = "force-dynamic";

const ROLE_HOME: Record<string, string> = {
  SUPER_ADMIN: "/super-admin",
  ADMIN: "/admin",
  PRINCIPAL: "/teacher",
  TEACHER: "/teacher",
  STUDENT: "/student",
};

export default async function Home() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    redirect("/login");
  }

  redirect(ROLE_HOME[String(session.user.role).toUpperCase()] ?? "/login");
}
