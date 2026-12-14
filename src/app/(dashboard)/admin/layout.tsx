import { requirePageRole } from "@/lib/server-access";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requirePageRole(["ADMIN", "SUPER_ADMIN"]);
  return children;
}
