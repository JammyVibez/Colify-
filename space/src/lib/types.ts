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
  team: { id: number; name: string; uuid?: string } | null;
  plan: PlanId;
  github: { connected: boolean; username: string | null };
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
  deployments: AdminDeploymentRow[];
};
