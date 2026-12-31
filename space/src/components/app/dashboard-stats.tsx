"use client";

import { Boxes, Database, Layers, Server } from "lucide-react";
import { StatCard } from "./stat-card";
import { StatusDot } from "./status-badge";

export function DashboardStats({
  apps,
  appsRunning,
  databases,
  databasesRunning,
  services,
  servicesRunning,
  servers,
  serversOnline,
}: {
  apps: number;
  appsRunning: number;
  databases: number;
  databasesRunning: number;
  services: number;
  servicesRunning: number;
  servers: number;
  serversOnline: number;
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
        label="Services"
        value={services}
        icon={Layers}
        accent="emerald"
        delay={0.12}
        meter={services > 0 ? servicesRunning / services : 0}
        hint={
          <span className="inline-flex items-center gap-1.5">
            <StatusDot tone={servicesRunning === services ? "success" : "warning"} />
            {servicesRunning} running now
          </span>
        }
      />
      <StatCard
        label="Servers"
        value={servers}
        icon={Server}
        accent="amber"
        delay={0.18}
        meter={servers > 0 ? serversOnline / servers : 0}
        hint={
          <span className="inline-flex items-center gap-1.5">
            <StatusDot tone={serversOnline === servers ? "success" : "warning"} />
            {serversOnline} of {servers} reachable
          </span>
        }
      />
    </>
  );
}
