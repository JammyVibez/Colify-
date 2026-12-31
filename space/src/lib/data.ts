import { cache } from "react";
import { apiGet, asArray, coolifyBaseUrl } from "./coolify";
import { resourceState } from "./status";
import type {
  Application,
  DashboardData,
  Database,
  DeployActivityPoint,
  DeploymentRecord,
  EnvVar,
  Environment,
  Project,
  Server,
  Service,
  Team,
  TeamMember,
  PlanPayload,
  ProfilePayload,
  AdminOverview,
  VpsHealth,
  VpsResourceRow,
  MetricsPayload,
  ServiceTemplateCatalog,
  UsagePayload,
  PlatformStatus,
  AuditEventRow,
  CostPayload,
  SpaceAlertsPayload,
  ApplicationDomains,
  DomainsOverview,
  SpeedInsightsPayload,
  SpeedOverview,
} from "./types";

export type LoadResult<T> = T & { ok: boolean; error: string | null };

function normalizeDeployment(
  raw: Record<string, unknown>,
  fallbackName?: string,
  fallbackApplicationUuid?: string | null,
): DeploymentRecord {
  const uuid = String(raw.uuid ?? raw.deployment_uuid ?? "");
  return {
    ...raw,
    uuid,
    application_uuid: (raw.application_uuid as string | null) ?? fallbackApplicationUuid ?? null,
    application_name: (raw.application_name as string | null) ?? fallbackName ?? null,
    deployment_uuid: (raw.deployment_uuid as string | null) ?? uuid,
    commit: (raw.commit as string | null) ?? null,
    commit_message: (raw.commit_message as string | null) ?? null,
    status: String(raw.status ?? "queued"),
    created_at: String(raw.created_at ?? ""),
    updated_at: (raw.updated_at as string | null) ?? null,
    finished_at: (raw.finished_at as string | null) ?? null,
  };
}

function extractDeployments(
  payload: unknown,
  appName?: string,
  appUuid?: string | null,
): DeploymentRecord[] {
  const list = Array.isArray(payload)
    ? payload
    : payload && typeof payload === "object" && Array.isArray((payload as { deployments?: unknown }).deployments)
      ? (payload as { deployments: unknown[] }).deployments
      : [];
  return list
    .filter((item) => item && typeof item === "object")
    .map((item) => normalizeDeployment(item as Record<string, unknown>, appName, appUuid));
}

export async function getDashboardData(): Promise<LoadResult<DashboardData>> {
  const [apps, dbs, srvs, projects, team, active] = await Promise.all([
    apiGet<Application[]>("/applications"),
    apiGet<Database[]>("/databases"),
    apiGet<Server[]>("/servers"),
    apiGet<Project[]>("/projects"),
    apiGet<Team>("/team"),
    apiGet<unknown>("/deployments"),
  ]);

  const error = [apps, dbs, srvs, projects, team, active].find((r) => !r.ok)?.error ?? null;
  const applications = asArray<Application>(apps.data);

  const history: DeploymentRecord[] = [];
  if (applications.length > 0) {
    const appsWithHistory = await Promise.all(
      applications.slice(0, 8).map(async (app) => {
        const res = await apiGet<unknown>(
          `/deployments/applications/${encodeURIComponent(app.uuid)}?take=10`,
        );
        return extractDeployments(res.data, app.name, app.uuid);
      }),
    );
    for (const list of appsWithHistory) history.push(...list);
  }

  const activeList = extractDeployments(active.data);
  const seen = new Set<string>();
  const deployments = [...activeList, ...history]
    .filter((d) => {
      if (!d.uuid || seen.has(d.uuid)) return false;
      seen.add(d.uuid);
      return true;
    })
    .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());

  return {
    applications,
    databases: asArray<Database>(dbs.data),
    services: [],
    servers: asArray<Server>(srvs.data),
    projects: asArray<Project>(projects.data),
    deployments,
    team: team.data,
    ok: !error,
    error,
  };
}

export function activityFromDeployments(deployments: DeploymentRecord[]): DeployActivityPoint[] {
  const days: DeployActivityPoint[] = [];
  const now = new Date();
  for (let i = 23; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 86_400_000);
    const key = d.toISOString().slice(0, 10);
    const onDay = deployments.filter((dep) => (dep.created_at || "").slice(0, 10) === key);
    days.push({
      day: d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }),
      deploys: onDay.length,
      failed: onDay.filter((dep) => dep.status === "failed").length,
    });
  }
  return days;
}

export async function getApplications(): Promise<LoadResult<{ data: Application[] }>> {
  const res = await apiGet<Application[]>("/applications");
  return { data: asArray<Application>(res.data), ok: res.ok, error: res.ok ? null : (res.error ?? null) };
}

export async function getApplicationDetail(uuid: string): Promise<
  LoadResult<{
    application: Application | null;
    envs: EnvVar[];
    deployments: DeploymentRecord[];
  }>
> {
  const [appRes, envsRes, depRes] = await Promise.all([
    apiGet<Application>(`/applications/${encodeURIComponent(uuid)}`),
    apiGet<EnvVar[]>(`/applications/${encodeURIComponent(uuid)}/envs`),
    apiGet<unknown>(`/deployments/applications/${encodeURIComponent(uuid)}?take=15`),
  ]);

  return {
    application: appRes.data,
    envs: asArray<EnvVar>(envsRes.data),
    deployments: extractDeployments(depRes.data, appRes.data?.name, appRes.data?.uuid),
    ok: appRes.ok,
    error: appRes.ok ? null : (appRes.error ?? null),
  };
}

export async function getDatabases(): Promise<LoadResult<{ data: Database[] }>> {
  const res = await apiGet<Database[]>("/databases");
  return { data: asArray<Database>(res.data), ok: res.ok, error: res.ok ? null : (res.error ?? null) };
}

export async function getServices(): Promise<LoadResult<{ data: Service[] }>> {
  const res = await apiGet<Service[]>("/services");
  return { data: asArray<Service>(res.data), ok: res.ok, error: res.ok ? null : (res.error ?? null) };
}

export async function getServiceTemplates(params?: {
  q?: string;
  category?: string;
  page?: number;
}): Promise<LoadResult<{ catalog: ServiceTemplateCatalog | null }>> {
  const search = new URLSearchParams();
  if (params?.q) search.set("q", params.q);
  if (params?.category && params.category !== "all") search.set("category", params.category);
  if (params?.page && params.page > 1) search.set("page", String(params.page));
  const suffix = search.toString() ? `?${search.toString()}` : "";
  const res = await apiGet<ServiceTemplateCatalog>(`/services/templates${suffix}`);
  return { catalog: res.data, ok: res.ok, error: res.ok ? null : (res.error ?? null) };
}

export async function getServiceDetail(uuid: string): Promise<
  LoadResult<{
    service: Service | null;
    envs: EnvVar[];
    applications: Record<string, unknown>[];
    databases: Record<string, unknown>[];
  }>
> {
  const [serviceRes, envsRes, appsRes, dbsRes] = await Promise.all([
    apiGet<Service>(`/services/${encodeURIComponent(uuid)}`),
    apiGet<EnvVar[]>(`/services/${encodeURIComponent(uuid)}/envs`),
    apiGet<unknown>(`/services/${encodeURIComponent(uuid)}/applications`),
    apiGet<unknown>(`/services/${encodeURIComponent(uuid)}/databases`),
  ]);
  return {
    service: serviceRes.data,
    envs: asArray<EnvVar>(envsRes.data),
    applications: asArray<Record<string, unknown>>(appsRes.data),
    databases: asArray<Record<string, unknown>>(dbsRes.data),
    ok: serviceRes.ok,
    error: serviceRes.ok ? null : (serviceRes.error ?? null),
  };
}

export async function getUsage(): Promise<LoadResult<{ usage: UsagePayload | null }>> {
  const res = await apiGet<UsagePayload>("/usage");
  return { usage: res.data, ok: res.ok, error: res.ok ? null : (res.error ?? null) };
}

export async function getCost(): Promise<LoadResult<{ cost: CostPayload | null }>> {
  const res = await apiGet<CostPayload>("/space/ops/cost");
  return { cost: res.data, ok: res.ok, error: res.ok ? null : (res.error ?? null) };
}

export async function getAlerts(): Promise<LoadResult<{ alerts: SpaceAlertsPayload | null }>> {
  const res = await apiGet<SpaceAlertsPayload>("/space/ops/alerts");
  return { alerts: res.data, ok: res.ok, error: res.ok ? null : (res.error ?? null) };
}

export async function getPlatformStatus(): Promise<PlatformStatus | null> {
  try {
    const res = await fetch(`${coolifyBaseUrl()}/api/v1/status`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    return (await res.json()) as PlatformStatus;
  } catch {
    return null;
  }
}

export async function getAuditEvents(params?: { limit?: number; search?: string }): Promise<LoadResult<{ data: AuditEventRow[] }>> {
  const search = new URLSearchParams();
  search.set("per_page", String(params?.limit ?? 50));
  if (params?.search) search.set("search", params.search);
  const res = await apiGet<unknown>(`/audit-events?${search.toString()}`);
  const payload = res.data;
  const list = Array.isArray(payload)
    ? payload
    : payload && typeof payload === "object" && Array.isArray((payload as { data?: unknown }).data)
      ? (payload as { data: unknown[] }).data
      : [];
  return { data: asArray<AuditEventRow>(list), ok: res.ok, error: res.ok ? null : (res.error ?? null) };
}

export async function getDatabaseDetail(uuid: string): Promise<
  LoadResult<{ database: Database | null; envs: EnvVar[] }>
> {
  const [databaseRes, envsRes] = await Promise.all([
    apiGet<Database>(`/databases/${encodeURIComponent(uuid)}`),
    apiGet<EnvVar[]>(`/databases/${encodeURIComponent(uuid)}/envs`),
  ]);
  return {
    database: databaseRes.data,
    envs: asArray<EnvVar>(envsRes.data),
    ok: databaseRes.ok,
    error: databaseRes.ok ? null : (databaseRes.error ?? null),
  };
}

export async function getServers(): Promise<LoadResult<{ data: Server[] }>> {
  const res = await apiGet<Server[]>("/servers");
  return { data: asArray<Server>(res.data), ok: res.ok, error: res.ok ? null : (res.error ?? null) };
}

export async function getServerDetail(uuid: string): Promise<
  LoadResult<{
    server: Server | null;
    resources: (Application | Database | Service)[];
  }>
> {
  const [serverRes, resourcesRes] = await Promise.all([
    apiGet<Server>(`/servers/${encodeURIComponent(uuid)}`),
    apiGet<unknown>(`/servers/${encodeURIComponent(uuid)}/resources`),
  ]);
  return {
    server: serverRes.data,
    resources: asArray<Application | Database | Service>(resourcesRes.data),
    ok: serverRes.ok,
    error: serverRes.ok ? null : (serverRes.error ?? null),
  };
}

export async function getProjects(): Promise<LoadResult<{ data: Project[] }>> {
  const res = await apiGet<Project[]>("/projects");
  const projects = asArray<Project>(res.data);
  const withEnvs = await Promise.all(
    projects.map(async (project) => {
      const envRes = await apiGet<Environment[]>(
        `/projects/${encodeURIComponent(project.uuid)}/environments`,
      );
      return { ...project, environments: asArray<Environment>(envRes.data) };
    }),
  );
  return { data: withEnvs, ok: res.ok, error: res.ok ? null : (res.error ?? null) };
}

export async function getProject(
  uuid: string,
): Promise<LoadResult<{ project: Project | null }>> {
  const res = await apiGet<Project>(`/projects/${encodeURIComponent(uuid)}`);
  return {
    project: res.data ?? null,
    ok: res.ok,
    error: res.ok ? null : (res.error ?? null),
  };
}

export async function getProjectEnvironments(
  uuid: string,
): Promise<LoadResult<{ environments: Environment[] }>> {
  const envsRes = await apiGet<Environment[]>(`/projects/${encodeURIComponent(uuid)}/environments`);
  const envs = asArray<Environment>(envsRes.data);
  const detailed = await Promise.all(
    envs.map(async (env) => {
      const detail = await apiGet<Environment>(
        `/projects/${encodeURIComponent(uuid)}/${encodeURIComponent(env.uuid)}`,
      );
      return detail.ok && detail.data ? { ...env, ...detail.data } : env;
    }),
  );

  return {
    environments: detailed,
    ok: envsRes.ok,
    error: envsRes.ok ? null : (envsRes.error ?? null),
  };
}

export async function getDeployments(): Promise<LoadResult<{ data: DeploymentRecord[] }>> {
  const [activeRes, appsRes] = await Promise.all([
    apiGet<unknown>("/deployments"),
    apiGet<Application[]>("/applications"),
  ]);
  const apps = asArray<Application>(appsRes.data);
  const lists = await Promise.all(
    apps.slice(0, 20).map(async (app) => {
      const res = await apiGet<unknown>(
        `/deployments/applications/${encodeURIComponent(app.uuid)}?take=10`,
      );
      return extractDeployments(res.data, app.name, app.uuid);
    }),
  );
  const seen = new Set<string>();
  const merged = [...extractDeployments(activeRes.data), ...lists.flat()]
    .filter((d) => {
      if (!d.uuid || seen.has(d.uuid)) return false;
      seen.add(d.uuid);
      return true;
    })
    .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());
  const failed = activeRes.ok || appsRes.ok ? null : (activeRes.error ?? appsRes.error ?? null);
  return { data: merged, ok: !failed, error: failed };
}

export const getTeam = cache(async (): Promise<
  LoadResult<{
    team: Team | null;
    members: TeamMember[];
  }>
> => {
  const [teamRes, membersRes] = await Promise.all([
    apiGet<Team>("/team"),
    apiGet<TeamMember[]>("/team/members"),
  ]);
  return {
    team: teamRes.data,
    members: asArray<TeamMember>(membersRes.data),
    ok: teamRes.ok,
    error: teamRes.ok ? null : (teamRes.error ?? null),
  };
});

export async function getPlan(): Promise<LoadResult<{ plan: PlanPayload | null }>> {
  const res = await apiGet<PlanPayload>("/plan");
  return { plan: res.data, ok: res.ok, error: res.ok ? null : (res.error ?? null) };
}

export async function getProfile(): Promise<LoadResult<{ profile: ProfilePayload | null }>> {
  const res = await apiGet<ProfilePayload>("/space/profile");
  return { profile: res.data, ok: res.ok, error: res.ok ? null : (res.error ?? null) };
}

export async function getAdminOverview(): Promise<LoadResult<{ overview: AdminOverview | null }>> {
  const res = await apiGet<AdminOverview>("/admin/overview");
  return { overview: res.data, ok: res.ok, error: res.ok ? null : (res.error ?? null) };
}

export async function getVpsHealth(): Promise<LoadResult<{ health: VpsHealth | null }>> {
  const serversRes = await apiGet<Server[]>("/servers");
  const servers = asArray<Server>(serversRes.data);
  const server = servers.find((item) => item.name === "localhost") ?? servers[0] ?? null;

  if (!server) {
    return {
      health: null,
      ok: false,
      error: serversRes.error ?? "No server is connected to this workspace.",
    };
  }

  const [metricsRes, resourcesRes] = await Promise.all([
    apiGet<MetricsPayload>(`/servers/${encodeURIComponent(server.uuid)}/metrics?minutes=60`),
    apiGet<unknown>(`/servers/${encodeURIComponent(server.uuid)}/resources`),
  ]);

  const settings = (server.settings ?? {}) as Record<string, unknown>;
  const resources = asArray<Record<string, unknown>>(resourcesRes.data).map<VpsResourceRow>((row) => ({
    uuid: String(row.uuid ?? ""),
    name: String(row.name ?? "Resource"),
    type: String(row.type ?? "resource"),
    status: row.status ? String(row.status) : null,
  }));

  const counts = resources.reduce(
    (acc, row) => {
      const type = row.type.toLowerCase();
      if (type === "application") acc.applications += 1;
      else if (type === "service") acc.services += 1;
      else acc.databases += 1;

      const state = resourceState(row.status);
      if (state === "running") acc.running += 1;
      if (state === "stopped") acc.stopped += 1;
      return acc;
    },
    { applications: 0, databases: 0, services: 0, running: 0, stopped: 0 },
  );

  const metrics = metricsRes.data?.series ?? {};

  return {
    health: {
      server: {
        uuid: server.uuid,
        name: server.name,
        ip: server.ip ?? null,
        reachable: server.is_reachable !== false && settings.is_reachable !== false,
        metrics_enabled: metricsRes.data?.enabled ?? false,
        docker_version: settings.docker_version ? String(settings.docker_version) : null,
        compose_version: settings.compose_version ? String(settings.compose_version) : null,
      },
      metrics,
      metrics_message: metricsRes.data?.message ?? null,
      resources,
      counts,
      generated_at: new Date().toISOString(),
    },
    ok: serversRes.ok,
    error: serversRes.ok ? null : (serversRes.error ?? null),
  };
}


export async function getApplicationDomains(
  uuid: string,
): Promise<LoadResult<{ data: ApplicationDomains | null }>> {
  const res = await apiGet<ApplicationDomains>(
    `/space/applications/${encodeURIComponent(uuid)}/domains`,
  );
  return { data: res.data, ok: res.ok, error: res.ok ? null : (res.error ?? null) };
}

export async function getDomainsOverview(
  verify = false,
): Promise<LoadResult<{ data: DomainsOverview | null }>> {
  const res = await apiGet<DomainsOverview>(`/space/domains${verify ? "?verify=1" : ""}`);
  return { data: res.data, ok: res.ok, error: res.ok ? null : (res.error ?? null) };
}

export async function getApplicationSpeedInsights(
  uuid: string,
): Promise<LoadResult<{ data: SpeedInsightsPayload | null }>> {
  const res = await apiGet<SpeedInsightsPayload>(
    `/space/applications/${encodeURIComponent(uuid)}/speed-insights`,
  );
  return { data: res.data, ok: res.ok, error: res.ok ? null : (res.error ?? null) };
}

export async function getSpeedOverview(): Promise<LoadResult<{ data: SpeedOverview | null }>> {
  const res = await apiGet<SpeedOverview>("/space/speed-insights");
  return { data: res.data, ok: res.ok, error: res.ok ? null : (res.error ?? null) };
}
