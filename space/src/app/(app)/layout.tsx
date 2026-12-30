import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { AppShell } from "@/components/app/app-shell";
import { getTeam } from "@/lib/data";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session.authenticated) {
    redirect("/login");
  }

  let teamName = "Space workspace";
  try {
    const { team } = await getTeam();
    teamName = team?.name || teamName;
  } catch {
    // Keep the default workspace name.
  }

  return (
    <AppShell teamName={teamName} isAdmin={session.isAdmin}>
      {children}
    </AppShell>
  );
}
