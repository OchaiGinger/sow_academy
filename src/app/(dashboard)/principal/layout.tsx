import { requirePageRole } from "@/lib/server-access";

export default async function PrincipalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requirePageRole(["ADMIN", "PRINCIPAL"]);
  return children;
}
