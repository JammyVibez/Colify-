import { Crown, Mail, ShieldCheck, Users } from "lucide-react";
import { getTeam } from "@/lib/data";
import { formatRelativeTime } from "@/lib/utils";
import { PageHeader } from "@/components/app/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/app/empty-state";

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
  const { team, members, ok, error } = await getTeam();
  const teamName = team?.name || "Space workspace";

  return (
    <div>
      <PageHeader
        eyebrow="Workspace"
        title="Team"
        description={`People with access to ${teamName}.`}
        actions={
          <Badge variant="outline" className="h-8 gap-1.5 px-3 text-xs">
            <Users className="size-3.5" />
            {members.length} member{members.length === 1 ? "" : "s"}
          </Badge>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[0.8fr_1.2fr]">
        <Card>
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
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">Team ID</dt>
                <dd className="font-mono text-[11.5px]">{team?.uuid || team?.id || "—"}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">Plan</dt>
                <dd>
                  <Badge variant="primary">Space Cloud</Badge>
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">Created</dt>
                <dd className="text-[12px]">{team?.created_at ? formatRelativeTime(team.created_at) : "—"}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-muted-foreground">Connection</dt>
                <dd>
                  <Badge variant={ok ? "success" : "warning"}>
                    {ok ? "API connected" : "API unreachable"}
                  </Badge>
                </dd>
              </div>
            </dl>

            <div className="mt-5 rounded-xl border border-border bg-surface-1 p-3.5 text-[12px] leading-relaxed text-muted-foreground">
              <p className="flex items-center gap-1.5 font-medium text-foreground/85">
                <ShieldCheck className="size-3.5 text-foreground" />
                Role-based access
              </p>
              <p className="mt-1.5">
                Owners, admins, and members each see only what their role allows.
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <h2 className="text-[15px] font-semibold tracking-tight">Members</h2>
            {members.length === 0 ? (
              <div className="mt-4">
                <EmptyState
                  icon={Users}
                  title="No members found"
                  description="Your token can read the team, but no members were returned."
                />
              </div>
            ) : (
              <div className="mt-3 divide-y divide-border/60">
                {members.map((member) => {
                  const role = (member.role || "member").toLowerCase();
                  return (
                    <div key={String(member.id)} className="flex items-center gap-3 py-3.5 first:pt-2">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-zinc-700 to-zinc-400 text-[12px] font-bold text-white">
                        {initials(member.name || member.email)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13.5px] font-medium">
                          {member.name || member.email || "Member"}
                        </p>
                        <p className="flex items-center gap-1.5 truncate text-[11.5px] text-muted-foreground">
                          <Mail className="size-3" />
                          {member.email || "—"}
                        </p>
                      </div>
                      <Badge variant={role === "owner" ? "primary" : role === "admin" ? "cosmic" : "outline"}>
                        {role === "owner" && <Crown className="size-3" />}
                        {role}
                      </Badge>
                    </div>
                  );
                })}
              </div>
            )}
            {!ok && (
              <p className="mt-4 border-t border-border/70 pt-3 text-[11.5px] text-muted-foreground">
                {error || "Could not load team members."}
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
