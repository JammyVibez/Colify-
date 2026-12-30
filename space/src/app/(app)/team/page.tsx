import { ShieldCheck, Users } from "lucide-react";
import { getProfile, getTeam } from "@/lib/data";
import { formatRelativeTime } from "@/lib/utils";
import { PageHeader } from "@/components/app/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TeamManagement } from "@/components/app/team-management";

export const metadata = { title: "Team" };

function initials(name?: string | null) {
  if (!name) return "?";
  return name
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export default async function TeamPage() {
  const [{ team, members, ok, error }, profileRes] = await Promise.all([getTeam(), getProfile()]);
  const teamName = team?.name || "Space workspace";
  const currentEmail = profileRes.profile?.user.email?.toLowerCase();
  const currentMember = members.find((member) => member.email?.toLowerCase() === currentEmail);
  const currentRole = (currentMember?.role || "member").toLowerCase();
  const canManage = currentRole === "owner" || currentRole === "admin";

  return (
    <div>
      <PageHeader
        eyebrow="Workspace"
        title="Team"
        description={`People with access to ${teamName}. Invite teammates, change roles, and review every change.`}
        actions={
          <Badge variant="outline" className="h-8 gap-1.5 px-3 text-xs">
            <Users className="size-3.5" />
            {members.length} member{members.length === 1 ? "" : "s"}
          </Badge>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[0.8fr_1.2fr]">
        <Card className="self-start">
          <CardContent className="p-5">
            <div className="flex items-center gap-3">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-cosmic text-base font-bold text-white shadow-[0_10px_28px_-8px_rgba(161,161,170,0.85)]">
                {initials(teamName)}
              </span>
              <div className="min-w-0">
                <h2 className="truncate text-[16px] font-semibold tracking-tight">{teamName}</h2>
                <p className="truncate text-[12.5px] text-muted-foreground">
                  {team?.description || "Space Cloud workspace"}
                </p>
              </div>
            </div>

            <dl className="mt-5 space-y-3 border-t border-border/70 pt-4 text-[13px]">
              <div className="flex items-center justify-between gap-3">
                <dt className="shrink-0 text-muted-foreground">Team ID</dt>
                <dd className="min-w-0 break-all text-right font-mono text-[11.5px]">
                  {team?.uuid || team?.id || "—"}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">Your role</dt>
                <dd>
                  <Badge variant={canManage ? "primary" : "outline"}>{currentRole}</Badge>
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">Created</dt>
                <dd className="text-[12px]">{team?.created_at ? formatRelativeTime(team.created_at) : "—"}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">Connection</dt>
                <dd>
                  <Badge variant={ok ? "success" : "warning"}>{ok ? "API connected" : "API unreachable"}</Badge>
                </dd>
              </div>
            </dl>

            <div className="mt-5 rounded-xl border border-border bg-surface-1 p-3.5 text-[12px] leading-relaxed text-muted-foreground">
              <p className="flex items-center gap-1.5 font-medium text-foreground/85">
                <ShieldCheck className="size-3.5 text-foreground" />
                Role-based access
              </p>
              <p className="mt-1.5">
                Owners and admins manage people and every resource. Members deploy and read. Every change is recorded in
                the audit log.
              </p>
            </div>

            {!ok ? (
              <p className="mt-4 border-t border-border/70 pt-3 text-[11.5px] text-muted-foreground">
                {error || "Could not load team details."}
              </p>
            ) : null}
          </CardContent>
        </Card>

        <TeamManagement members={members} canManage={canManage} />
      </div>
    </div>
  );
}
