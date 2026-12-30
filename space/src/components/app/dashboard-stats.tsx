"use client";

import { Boxes, Database, Rocket, Server } from "lucide-react";
import { StatCard } from "./stat-card";
import { StatusDot } from "./status-badge";

export function DashboardStats({
  apps,
  appsRunning,
  databases,
  databasesRunning,
  servers,
  serversOnline,
  deploys,
}: {
  apps: number;
  appsRunning: number;
  databases: number;
  databasesRunning: number;
  servers: number;
  serversOnline: number;
  deploys: number;
}) {
  return (
    <>
      <StatCard
        label="Applications"
        value={apps}
        icon={Boxes}
        accent="violet"
        delay={0}
        meter={apps > 0 ? appsRunning / apps : 0}
        hint={
          <span className="inline-flex items-center gap-1.5">
            <StatusDot tone="success" />
            {appsRunning} running now
          </span>
        }
      />
      <StatCard
        label="Databases"
        value={databases}
        icon={Database}
        accent="cyan"
        delay={0.06}
        meter={databases > 0 ? databasesRunning / databases : 0}
        hint={
          <span className="inline-flex items-center gap-1.5">
            <StatusDot tone="success" />
            {databasesRunning} running now
          </span>
        }
      />
      <StatCard
        label="Servers"
        value={servers}
        icon={Server}
        accent="emerald"
        delay={0.12}
        meter={servers > 0 ? serversOnline / servers : 0}
        hint={
          <span className="inline-flex items-center gap-1.5">
            <StatusDot tone={serversOnline === servers ? "success" : "warning"} />
            {serversOnline} of {servers} reachable
          </span>
        }
      />
      <StatCard
        label="Deploys · 24d"
        value={deploys}
        icon={Rocket}
        accent="amber"
        delay={0.18}
        hint={<span>From deployment history · last 24 days</span>}
      />
    </>
  );
}
