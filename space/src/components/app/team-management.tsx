"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Activity, Crown, Loader2, Mail, MailPlus, RefreshCw, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { AuditEventRow, TeamInvitation, TeamMember } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CopyField } from "./copy-field";
import { ConfirmAction } from "./confirm-action";
import { formatRelativeTime, humanize } from "@/lib/utils";

function initials(name?: string | null) {
  if (!name) return "?";
  return name
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function TeamManagement({
  members,
  canManage,
}: {
  members: TeamMember[];
  canManage: boolean;
}) {
  const router = useRouter();
  const [invitations, setInvitations] = React.useState<TeamInvitation[]>([]);
  const [events, setEvents] = React.useState<AuditEventRow[]>([]);
  const [loadingInvites, setLoadingInvites] = React.useState(canManage);
  const [loadingEvents, setLoadingEvents] = React.useState(canManage);
  const [pending, setPending] = React.useState<string | null>(null);
  const [inviteOpen, setInviteOpen] = React.useState(false);
  const [email, setEmail] = React.useState("");
  const [role, setRole] = React.useState("member");

  const loadInvites = React.useCallback(async () => {
    if (!canManage) return;
    try {
      const res = await fetch("/api/coolify/team/invitations", { cache: "no-store" });
      const data = (await res.json().catch(() => [])) as TeamInvitation[];
      setInvitations(Array.isArray(data) ? data : []);
    } catch {
      setInvitations([]);
    } finally {
      setLoadingInvites(false);
    }
  }, [canManage]);

  const loadEvents = React.useCallback(async () => {
    if (!canManage) return;
    setLoadingEvents(true);
    try {
      const res = await fetch("/api/coolify/audit-events?per_page=20", { cache: "no-store" });
      const data = (await res.json().catch(() => ({}))) as { data?: AuditEventRow[] } | AuditEventRow[];
      setEvents(Array.isArray(data) ? data : Array.isArray(data.data) ? data.data : []);
    } catch {
      setEvents([]);
    } finally {
      setLoadingEvents(false);
    }
  }, [canManage]);

  React.useEffect(() => {
    void loadInvites();
    void loadEvents();
  }, [loadInvites, loadEvents]);

  const changeRole = async (member: TeamMember, nextRole: string) => {
    setPending(`role-${member.id}`);
    try {
      const res = await fetch(`/api/coolify/team/members/${member.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: nextRole }),
      });
      const data = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
      if (!res.ok) throw new Error(data.message || data.error || "Could not change the role.");
      toast.success("Role updated");
      router.refresh();
    } catch (error) {
      toast.error("Could not change role", {
        description: error instanceof Error ? error.message : "Try again.",
      });
    } finally {
      setPending(null);
    }
  };

  const invite = async (event: React.FormEvent) => {
    event.preventDefault();
    setPending("invite");
    try {
      const res = await fetch("/api/coolify/team/invitations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, role }),
      });
      const data = (await res.json().catch(() => ({}))) as { message?: string; added?: boolean; error?: string };
      if (!res.ok) throw new Error(data.message || data.error || "Could not create the invitation.");
      toast.success(data.added ? "Member added" : "Invitation created", {
        description: data.added ? undefined : "Copy the link from the invitations list.",
      });
      setInviteOpen(false);
      setEmail("");
      await loadInvites();
      router.refresh();
    } catch (error) {
      toast.error("Could not invite", {
        description: error instanceof Error ? error.message : "Try again.",
      });
    } finally {
      setPending(null);
    }
  };

  const revoke = async (uuid: string) => {
    setPending(`revoke-${uuid}`);
    try {
      const res = await fetch(`/api/coolify/team/invitations/${encodeURIComponent(uuid)}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Could not revoke the invitation.");
      toast.success("Invitation revoked");
      await loadInvites();
    } catch (error) {
      toast.error("Could not revoke", {
        description: error instanceof Error ? error.message : "Try again.",
      });
    } finally {
      setPending(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight">Members</h2>
            <p className="mt-0.5 text-[12.5px] text-muted-foreground">
              Owners and admins can invite people and change roles.
            </p>
          </div>
          {canManage ? (
            <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
              <DialogTrigger asChild>
                <Button size="sm">
                  <MailPlus className="size-3.5" />
                  Invite
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-md">
                <form onSubmit={invite} className="space-y-4">
                  <DialogHeader>
                    <DialogTitle>Invite a teammate</DialogTitle>
                    <DialogDescription>
                      If they already have a Space account they join now. Otherwise Space creates one and returns a
                      one-time link you can share.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-1.5">
                    <Label htmlFor="invite-email">Email</Label>
                    <Input
                      id="invite-email"
                      type="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="invite-role">Role</Label>
                    <select
                      id="invite-role"
                      value={role}
                      onChange={(event) => setRole(event.target.value)}
                      className="h-9 w-full rounded-lg border border-border bg-surface-1 px-3 text-[12.5px]"
                    >
                      <option value="member">Member — deploy and read</option>
                      <option value="admin">Admin — manage resources and people</option>
                    </select>
                  </div>
                  <DialogFooter>
                    <Button type="button" variant="ghost" onClick={() => setInviteOpen(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" disabled={pending === "invite"}>
                      {pending === "invite" ? <Loader2 className="size-4 animate-spin" /> : <MailPlus className="size-4" />}
                      Create invitation
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          ) : null}
        </div>

        <div className="mt-4 divide-y divide-border/60">
          {members.map((member) => {
            const memberRole = (member.role || "member").toLowerCase();
            const isOwner = memberRole === "owner";
            return (
              <div key={String(member.id)} className="flex flex-wrap items-center gap-3 py-3.5 first:pt-1">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-zinc-700 to-zinc-400 text-[12px] font-bold text-white">
                  {initials(member.name || member.email)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.5px] font-medium">{member.name || member.email || "Member"}</p>
                  <p className="flex items-center gap-1.5 truncate text-[11.5px] text-muted-foreground">
                    <Mail className="size-3" />
                    {member.email || "—"}
                  </p>
                </div>
                {canManage && !isOwner ? (
                  <div className="flex items-center gap-2">
                    <select
                      value={memberRole}
                      onChange={(event) => void changeRole(member, event.target.value)}
                      disabled={pending === `role-${member.id}`}
                      className="h-8 rounded-lg border border-border bg-surface-1 px-2 text-[11.5px]"
                    >
                      <option value="member">Member</option>
                      <option value="admin">Admin</option>
                    </select>
                    <ConfirmAction
                      endpoint={`team/members/${member.id}`}
                      title="Remove this member?"
                      description="They lose access to every project, application, and database in this team."
                      successTitle="Member removed"
                      confirmLabel="Remove"
                    >
                      <Trash2 className="size-3.5" />
                    </ConfirmAction>
                  </div>
                ) : (
                  <Badge variant={isOwner ? "primary" : memberRole === "admin" ? "cosmic" : "outline"}>
                    {isOwner ? <Crown className="size-3" /> : null}
                    {memberRole}
                  </Badge>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {canManage ? (
        <div className="rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-[15px] font-semibold tracking-tight">Pending invitations</h2>
              <p className="mt-0.5 text-[12.5px] text-muted-foreground">Links expire after a few days.</p>
            </div>
            <Button
              variant="outline"
              size="icon"
              className="size-8"
              onClick={() => void loadInvites()}
              aria-label="Refresh invitations"
            >
              <RefreshCw className="size-3.5" />
            </Button>
          </div>
          {loadingInvites ? (
            <div className="mt-4 h-16 animate-pulse rounded-xl border border-border bg-surface-1" />
          ) : invitations.length === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-border px-4 py-6 text-center text-[12.5px] text-muted-foreground">
              No pending invitations.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {invitations.map((invitation) => (
                <div key={invitation.uuid} className="rounded-xl border border-border bg-surface-1 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">{humanize(invitation.role)}</Badge>
                      <span className="text-[12.5px]">{invitation.email}</span>
                      <span className="font-mono text-[10px] text-muted-foreground">{invitation.via}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-muted-foreground">
                        {formatRelativeTime(invitation.created_at)}
                      </span>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => void revoke(invitation.uuid)}
                        disabled={pending === `revoke-${invitation.uuid}`}
                      >
                        Revoke
                      </Button>
                    </div>
                  </div>
                  {invitation.link ? <CopyField value={invitation.link} className="mt-2" /> : null}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {canManage ? (
        <div className="rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
                <Activity className="size-4" />
                Audit log
              </h2>
              <p className="mt-0.5 text-[12.5px] text-muted-foreground">Recent changes in this team.</p>
            </div>
            <Button
              variant="outline"
              size="icon"
              className="size-8"
              onClick={() => void loadEvents()}
              aria-label="Refresh audit log"
            >
              <RefreshCw className="size-3.5" />
            </Button>
          </div>
          {loadingEvents ? (
            <div className="mt-4 space-y-2">
              {Array.from({ length: 4 }).map((_, index) => (
                <div key={index} className="h-12 animate-pulse rounded-xl border border-border bg-surface-1" />
              ))}
            </div>
          ) : events.length === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-border px-4 py-6 text-center text-[12.5px] text-muted-foreground">
              No audit events yet.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-border/60 overflow-hidden rounded-xl border border-border">
              {events.map((event) => (
                <div key={event.id} className="flex items-start gap-3 px-3.5 py-2.5">
                  <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md border border-border bg-surface-1">
                    <ShieldCheck className="size-3 text-muted-foreground" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12.5px] font-medium">
                      {String(event.description ?? "") || humanize(String(event.event ?? "").split(".").pop())}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                      {String(event.actor_name ?? event.actor_email ?? "Space")} · {String(event.event ?? "")}
                      {event.resource_name ? ` · ${String(event.resource_name)}` : ""}
                    </p>
                  </div>
                  <span className="shrink-0 text-[10.5px] text-muted-foreground">
                    {formatRelativeTime(event.created_at)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
