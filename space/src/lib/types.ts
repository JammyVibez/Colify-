export type Application = {
  uuid: string;
  name: string;
  description?: string | null;
  fqdn?: string | null;
  git_repository?: string | null;
  git_branch?: string | null;
  git_commit_sha?: string | null;
  build_pack?: string | null;
  status?: string | null;
  ports_exposes?: string | null;
  docker_registry_image_name?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  [key: string]: unknown;
};

export type Database = {
  uuid: string;
  name: string;
  description?: string | null;
  status?: string | null;
  type?: string | null;
  database_type?: string | null;
  image?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  [key: string]: unknown;
};

export type Server = {
  uuid: string;
  name: string;
  description?: string | null;
  ip?: string | null;
  user?: string | null;
  port?: number | null;
  is_reachable?: boolean;
  is_usable?: boolean;
  status?: string | null;
  settings?: Record<string, unknown> | null;
  created_at?: string | null;
  updated_at?: string | null;
  [key: string]: unknown;
};

export type Project = {
  uuid: string;
  name: string;
  description?: string | null;
  environments?: Environment[];
  created_at?: string | null;
  updated_at?: string | null;
  [key: string]: unknown;
};

export type Environment = {
  uuid: string;
  name: string;
  description?: string | null;
  project_id?: number;
  applications?: Application[];
  databases?: Database[];
  services?: Service[];
  created_at?: string | null;
  updated_at?: string | null;
};

export type Service = {
  uuid: string;
  name: string;
  description?: string | null;
  status?: string | null;
  type?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  [key: string]: unknown;
};

export type DeploymentLogLine = {
  output: string;
  type: string;
  timestamp?: string;
  command?: string | null;
  order?: number;
};

export type DeploymentQueueState = {
  state: string;
  position: number | null;
  ahead: number;
  queued: number;
  running: number;
  capacity: number | null;
  slots_available: number | null;
  reason: string | null;
};

export type DeploymentQueueSummary = {
  running: number;
  queued: number;
  capacity: number | null;
  slots_available: number | null;
  servers: {
    uuid: string;
    name: string;
    running: number;
    queued: number;
    capacity: number;
  }[];
};

export type DeploymentProgress = {
  uuid: string;
  application_uuid: string | null;
  application_name: string | null;
  status: string;
  stage: string;
  stage_label: string;
  is_final: boolean;
  commit: string | null;
  commit_message: string | null;
  created_at: string | null;
  started_at: string | null;
  finished_at: string | null;
  updated_at: string | null;
  elapsed_seconds: number;
  queue: DeploymentQueueState;
  latest_log: string | null;
  log_count: number;
  logs_truncated: boolean;
  logs: DeploymentLogLine[] | null;
};

export type DeploymentRecord = {
  uuid: string;
  application_uuid?: string | null;
  application_name?: string | null;
  deployment_uuid?: string | null;
  commit?: string | null;
  commit_message?: string | null;
  status: string;
  created_at: string;
  updated_at?: string | null;
  finished_at?: string | null;
  duration_seconds?: number | null;
  logs?: string | unknown[] | null;
  queue?: DeploymentQueueState | null;
  [key: string]: unknown;
};

export type Team = {
  id: number;
  uuid?: string;
  name: string;
  description?: string | null;
  created_at?: string | null;
  [key: string]: unknown;
};

export type TeamMember = {
  id: number | string;
  name?: string | null;
  email?: string | null;
  role?: string | null;
  created_at?: string | null;
  [key: string]: unknown;
};

export type Resource = {
  uuid: string;
  name: string;
  type?: string | null;
  status?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  [key: string]: unknown;
};

export type DeployActivityPoint = {
  day: string;
  deploys: number;
  failed: number;
};

export type DashboardData = {
  applications: Application[];
  databases: Database[];
  services: Service[];
  servers: Server[];
  projects: Project[];
  deployments: DeploymentRecord[];
  activity: DeployActivityPoint[];
  build_queue?: DeploymentQueueSummary;
  team: Team | null;
};

export type EnvVar = {
  uuid: string;
  key: string;
  value?: string | null;
  real_value?: string | null;
  is_preview?: boolean;
  is_buildtime?: boolean;
  is_runtime?: boolean;
  comment?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  [key: string]: unknown;
};

export type DeploymentStatusKind =
  | "success"
  | "failed"
  | "running"
  | "queued"
  | "cancelled"
  | "unknown";

export type PlanId = "free" | "pro" | "enterprise";

export type PlanDefinition = {
  id: PlanId;
  label: string;
  price: number | null;
  period: string;
  description: string;
  applications: number | null;
  projects: number | null;
  full_stack: boolean;
  android: boolean;
  features: string[];
};

export type PlanPayload = {
  plan: PlanId;
  is_admin?: boolean;
  limits: { applications: number | null; projects: number | null };
  usage: { applications: number; projects: number };
  plans: PlanDefinition[];
};

export type AdminUserRow = {
  id: number;
  name: string;
  email: string;
  plan: PlanId;
  suspended: boolean;
  suspended_at: string | null;
  is_admin: boolean;
  applications: number;
  projects: number;
  created_at: string | null;
};

export type AdminApplicationRow = {
  uuid: string;
  name: string;
  status: string | null;
  fqdn: string | null;
  project: string | null;
  owner: string | null;
  created_at: string | null;
};

export type AdminDeploymentRow = {
  uuid: string | null;
  application_id: number | null;
  application_name: string | null;
  status: string | null;
  commit: string | null;
  created_at: string | null;
  finished_at: string | null;
};

export type ProfilePayload = {
  user: {
    id: number;
    name: string;
    email: string;
    bio: string | null;
    is_root: boolean;
    is_admin: boolean;
    created_at: string | null;
  };
  team: { id: number; name: string; uuid?: string; role?: string | null } | null;
  plan: PlanId;
  github: {
    connected: boolean;
    username: string | null;
    oauth_available?: boolean;
    oauth_redirect_uri?: string | null;
  };
  xp: number;
  level: number;
  xp_in_level: number;
  xp_for_next_level: number;
  level_progress: number;
  streak: number;
  last_active_date: string | null;
  stats: {
    applications: number;
    projects: number;
    deployments: number;
    successful: number;
    failed: number;
    running: number;
  };
  activity: { date: string; count: number }[];
  recent_deployments: {
    uuid: string;
    application_id: number | null;
    application_name: string | null;
    status: string;
    commit: string | null;
    commit_message: string | null;
    created_at: string | null;
    finished_at: string | null;
  }[];
};

export type ApplicationPreview = {
  uuid: string;
  pull_request_id: number;
  pull_request_html_url?: string | null;
  fqdn?: string | null;
  status?: string | null;
  git_type?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  [key: string]: unknown;
};

export type RollbackImage = {
  tag: string;
  created_at?: string | null;
  is_current?: boolean;
  source?: string | null;
};

export type AdminProjectRow = {
  uuid: string;
  name: string;
  owner: string | null;
  applications: number;
  created_at: string | null;
};

export type AdminOverview = {
  totals: {
    users: number;
    suspended: number;
    applications: number;
    projects: number;
    teams: number;
    deployments: number;
    failed_deployments: number;
  };
  users: AdminUserRow[];
  applications: AdminApplicationRow[];
  projects: AdminProjectRow[];
  deployments: AdminDeploymentRow[];
};

export type ServiceTemplate = {
  id: string;
  name: string;
  slogan?: string | null;
  category: string;
  tags: string[];
  logo?: string | null;
  logo_url?: string | null;
  documentation?: string | null;
  minversion?: string | null;
  updated_at?: string | null;
};

export type ServiceTemplateDetail = ServiceTemplate & {
  compose?: string | null;
  envs?: string | null;
  port?: number | null;
};

export type ServiceTemplateCatalog = {
  data: ServiceTemplate[];
  categories: { id: string; count: number }[];
  total: number;
  page: number;
  per_page: number;
};

export type MetricPoint = [number, number];

export type MetricSeries = {
  points: MetricPoint[];
  unit: string;
  current: number | null;
};

export type MetricsPayload = {
  enabled: boolean;
  online: boolean;
  minutes: number;
  series: Record<string, MetricSeries>;
  message?: string;
};

export type AutoDeployWebhook = {
  configured: boolean;
  id: number | null;
  active: boolean | null;
  events: string[];
  url: string;
};

export type AutoDeployStatus = {
  enabled: boolean;
  provider: string | null;
  repository: string | null;
  branch: string | null;
  github_connected: boolean;
  webhook_url: string;
  webhook: AutoDeployWebhook | null;
  branch_note: string | null;
  message: string | null;
};

export type VpsResourceRow = {
  uuid: string;
  name: string;
  type: string;
  status: string | null;
};

export type VpsHealth = {
  server: {
    uuid: string;
    name: string;
    ip: string | null;
    reachable: boolean;
    metrics_enabled: boolean;
    docker_version: string | null;
    compose_version: string | null;
  };
  metrics: Record<string, MetricSeries>;
  metrics_message: string | null;
  resources: VpsResourceRow[];
  counts: {
    applications: number;
    databases: number;
    services: number;
    running: number;
    stopped: number;
  };
  generated_at: string;
};

export type UsagePayload = {
  plan: PlanId;
  plan_label: string;
  price: number | null;
  period: string;
  limits: { applications: number | null; projects: number | null };
  usage: {
    applications: number;
    projects: number;
    databases: number;
    services: number;
    servers: number;
  };
  deployments: {
    total: number;
    successful: number;
    failed: number;
    success_rate: number | null;
    build_minutes: number;
    window_days: number;
  };
  generated_at: string;
};

export type PlatformStatus = {
  ok: boolean;
  status: "operational" | "degraded" | string;
  components: { id: string; name: string; status: string }[];
  version?: string | null;
  updated_at: string;
};

export type TeamInvitation = {
  uuid: string;
  email: string;
  role: string;
  via: string;
  link?: string | null;
  created_at?: string | null;
  expires_at?: string | null;
};

export type AuditEventRow = {
  id: number;
  actor: string | null;
  actor_email?: string | null;
  event: string;
  team_id: number | null;
  target_type?: string | null;
  target_uuid?: string | null;
  metadata?: Record<string, unknown> | null;
  created_at: string | null;
  [key: string]: unknown;
};

export type CostLineItem = {
  id: string;
  label: string;
  quantity: number;
  unit_cents: number;
  total_cents: number;
};

export type CostPayload = {
  currency: string;
  plan: PlanId;
  line_items: CostLineItem[];
  subtotal_cents: number;
  forecast_cents: number;
  budget: {
    monthly_budget_cents: number;
    spend_cap_cents: number | null;
    alert_percent: number;
    used_percent: number;
    remaining_cents: number;
    cap_reached: boolean;
  };
  suggestions: string[];
  generated_at: string;
};

export type SpaceAlertRule = {
  uuid: string;
  name: string;
  type: string;
  target_type?: string | null;
  target_uuid?: string | null;
  metric?: string | null;
  comparator?: string | null;
  threshold?: number | null;
  window_minutes: number;
  channels?: string[] | null;
  webhook_url?: string | null;
  enabled: boolean;
  last_triggered_at?: string | null;
  created_at?: string | null;
};

export type SpaceAlertEvent = {
  uuid: string;
  rule_id?: number | null;
  severity: string;
  title: string;
  body?: string | null;
  metadata?: Record<string, unknown> | null;
  acknowledged_at?: string | null;
  created_at?: string | null;
};

export type SpaceAlertsPayload = {
  rules: SpaceAlertRule[];
  events: SpaceAlertEvent[];
  channels: string[];
};

export type MigrationPlan = {
  provider: string;
  repo: string;
  branch: string;
  detected: Record<string, unknown>;
  steps: string[];
  warnings: string[];
  suggested: {
    name: string;
    build_pack: string;
    port: number;
    install_command?: string | null;
    build_command?: string | null;
    start_command?: string | null;
    base_directory?: string | null;
  };
};

export type LiveSnapshot = {
  at: string;
  deployments: DeploymentRecord[];
  build_queue?: DeploymentQueueSummary;
  alerts: Pick<SpaceAlertEvent, "uuid" | "severity" | "title" | "created_at">[];
  applications: { uuid: string; name: string; status: string | null; fqdn: string | null }[];
  services: { uuid: string; name: string; status: string | null }[];
  previews: {
    uuid: string;
    application_uuid: string | null;
    pull_request_id: number;
    status: string | null;
    fqdn: string | null;
  }[];
  cost: CostPayload;
};

export type DomainDns = {
  status: string;
  message: string;
  resolved_ips: string[];
  expected_ip: string | null;
  cname: string | null;
};

export type DomainHttp = {
  status: string;
  status_code: number | null;
  https: boolean;
  response_ms: number | null;
  final_url: string | null;
  error: string | null;
};

export type DomainRecord = {
  type: string;
  name: string;
  value: string;
  description: string;
};

export type DomainRow = {
  domain: string;
  url: string | null;
  host: string | null;
  kind: "generated" | "custom" | string;
  dns: DomainDns;
  http: DomainHttp;
  records: DomainRecord[];
  overall: string;
  is_primary: boolean;
};

export type ApplicationDomains = {
  application: {
    uuid: string;
    name: string;
    fqdn: string | null;
    is_compose: boolean;
  };
  expected_ip: string | null;
  domains: DomainRow[];
  summary: {
    total: number;
    live: number;
    pending: number;
    action_required: number;
  };
};

export type DomainsOverview = {
  applications: ApplicationDomains[];
  summary: {
    applications: number;
    domains: number;
    live: number;
    pending: number;
    action_required: number;
  };
  verified: boolean;
};

export type SpeedAudit = {
  uuid: string;
  application_uuid: string;
  url: string;
  region: string | null;
  status_code: number | null;
  score: number;
  grade: string;
  ttfb_ms: number | null;
  total_ms: number | null;
  dns_ms: number | null;
  connect_ms: number | null;
  tls_ms: number | null;
  size_bytes: number | null;
  download_kbps: number | null;
  http_version: string | null;
  content_type: string | null;
  cache_control: string | null;
  content_encoding: string | null;
  server: string | null;
  error: string | null;
  metrics: Record<string, unknown> | null;
  created_at: string;
};

export type SpeedInsightsPayload = {
  application: {
    uuid: string;
    name: string;
    fqdn: string | null;
  };
  latest: SpeedAudit | null;
  history: SpeedAudit[];
  recommendations: string[];
  region: string;
};

export type SpeedOverview = {
  applications: {
    uuid: string;
    name: string;
    status: string | null;
    fqdn: string | null;
    latest: SpeedAudit | null;
    recommendations: string[];
  }[];
  summary: {
    applications: number;
    measured: number;
    average_score: number | null;
    fast: number;
    needs_work: number;
  };
};
