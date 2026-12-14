import { requirePageRole } from "@/lib/server-access";

export default async function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requirePageRole(["ADMIN", "STUDENT"]);
  return children;
}
