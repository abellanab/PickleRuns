import { RunShell } from "@/components/ui/run-shell";

export default function RunLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <RunShell>{children}</RunShell>;
}
