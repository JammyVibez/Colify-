import { getProfile, getTeam } from "@/lib/data";
import { getSession } from "@/lib/session";
import { PageHeader } from "@/components/app/page-header";
import { SettingsView } from "@/components/app/settings-view";

export const metadata = { title: "Settings" };
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const [session, { team }, { profile }] = await Promise.all([getSession(), getTeam(), getProfile()]);

  return (
    <div>
      <PageHeader
        eyebrow="Workspace"
        title="Settings"
        description="Account, security, providers, appearance, and session settings."
      />
      <SettingsView
        teamName={team?.name || "Space workspace"}
        session={{
          authenticated: session.authenticated,
          hasToken: Boolean(session.token),
        }}
        initialProfile={profile}
      />
    </div>
  );
}
