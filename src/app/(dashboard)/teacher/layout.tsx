import { requirePageRole } from "@/lib/server-access";

export default async function TeacherLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requirePageRole(["ADMIN", "PRINCIPAL", "TEACHER"]);
  return children;
}
