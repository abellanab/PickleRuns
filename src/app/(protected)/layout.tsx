import { AppShellFrame } from "@/components/ui/app-shell-frame";

export default function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AppShellFrame>{children}</AppShellFrame>;
}
