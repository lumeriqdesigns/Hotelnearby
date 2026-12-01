import type { ReactNode } from "react";

import { requirePlatformRoles } from "@/features/auth/authorization";

export default async function ProviderDashboardLayout({ children }: { children: ReactNode }) {
  await requirePlatformRoles(["provider_owner", "provider_staff"]);
  return children;
}
