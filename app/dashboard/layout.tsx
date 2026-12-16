import { BetaParentVisit } from "@/components/beta/beta-parent-visit";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { DashboardProviders } from "@/components/dashboard/dashboard-providers";

export default function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <DashboardProviders>
      <BetaParentVisit />
      <DashboardShell>{children}</DashboardShell>
    </DashboardProviders>
  );
}