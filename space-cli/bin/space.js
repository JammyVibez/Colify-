#!/usr/bin/env node

import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const CONFIG_DIR = path.join(os.homedir(), ".space");
const CONFIG_FILE = path.join(CONFIG_DIR, "config.json");
const DEFAULT_URL = "https://space.89-144-46-190.sslip.io";

function readConfig() {
  try {
    return JSON.parse(fs.readFileSync(CONFIG_FILE, "utf8"));
  } catch {
    return {};
  }
}

function writeConfig(config) {
  fs.mkdirSync(CONFIG_DIR, { recursive: true, mode: 0o700 });
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2), { mode: 0o600 });
}

function parse(argv) {
  const flags = {};
  const positional = [];
  for (let i = 0; i < argv.length; i += 1) {
    const value = argv[i];
    if (value.startsWith("--")) {
      const key = value.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith("--")) {
        flags[key] = true;
      } else {
        flags[key] = next;
        i += 1;
      }
    } else {
      positional.push(value);
    }
  }
  return { flags, positional };
}

function baseUrl(flags) {
  return (flags.url || process.env.SPACE_API_URL || readConfig().url || DEFAULT_URL).replace(/\/+$/, "");
}

async function request(pathname, options = {}) {
  const config = readConfig();
  const token = process.env.SPACE_TOKEN || config.token;
  const url = `${baseUrl(options.flags || {})}/api/v1${pathname}`;
  const headers = { Accept: "application/json", ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (options.body) headers["Content-Type"] = "application/json";

  const response = await fetch(url, {
    method: options.method || "GET",
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const text = await response.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  if (!response.ok) {
    const message = body && typeof body === "object" ? body.error || body.message : body;
    throw new Error(`${response.status}: ${message || "Request failed"}`);
  }
  return body;
}

function table(rows, columns) {
  if (!rows.length) {
    console.log("No rows.");
    return;
  }
  const widths = columns.map((column) => Math.max(column.label.length, ...rows.map((row) => String(row[column.key] ?? "").length)));
  console.log(columns.map((column, index) => column.label.padEnd(widths[index])).join("  "));
  console.log(columns.map((_, index) => "-".repeat(widths[index])).join("  "));
  for (const row of rows) {
    console.log(columns.map((column, index) => String(row[column.key] ?? "").padEnd(widths[index])).join("  "));
  }
}

async function resolveApplication(reference, flags) {
  const apps = await request("/applications", { flags });
  const list = Array.isArray(apps) ? apps : apps?.data ?? [];
  const app = list.find((item) => item.uuid === reference || String(item.name).toLowerCase() === String(reference).toLowerCase());
  if (!app) throw new Error(`Application ${reference} not found.`);
  return app;
}

async function main() {
  const { flags, positional } = parse(process.argv.slice(2));
  const command = positional[0];

  if (!command || command === "help" || flags.help) {
    console.log(`Space CLI

  space login --url https://space.example.com --token <api-token>
  space apps
  space deploy owner/repo [--branch main] [--build-pack railpack] [--project <uuid>]
  space status
  space logs <application>
  space watch <application>
  space rollback <application> [tag]
  space recover <application>
  space scale <application> <replicas>
  space previews <application>
  space preview <application> <pull-request>
  space env push <application> <file>
  space db branch <database> [name]
  space cost
  space alerts
  space migrate <vercel|render|railway|heroku|github> owner/repo [--run] [--env-file .env]
  space open <application>
  space raw /applications

Environment:
  SPACE_API_URL   Override the console URL
  SPACE_TOKEN     Override the saved API token
`);
    return;
  }

  if (command === "login") {
    const token = flags.token || process.env.SPACE_TOKEN;
    if (!token) throw new Error("Pass --token or set SPACE_TOKEN.");
    writeConfig({ url: baseUrl(flags), token });
    console.log(`Saved ${baseUrl(flags)} to ${CONFIG_FILE}`);
    return;
  }

  if (command === "apps") {
    const apps = await request("/applications", { flags });
    if (flags.json) {
      console.log(JSON.stringify(apps, null, 2));
      return;
    }
    table(apps, [
      { key: "uuid", label: "UUID" },
      { key: "name", label: "NAME" },
      { key: "status", label: "STATUS" },
      { key: "fqdn", label: "DOMAIN" },
    ]);
    return;
  }

  if (command === "deploy") {
    const repo = positional[1];
    if (!repo || !repo.includes("/")) throw new Error("Usage: space deploy owner/repo");
    let projectUuid = flags.project;
    if (!projectUuid) {
      const projects = await request("/projects", { flags });
      const list = Array.isArray(projects) ? projects : projects?.data ?? [];
      if (list.length > 0) {
        projectUuid = list[0].uuid;
      } else {
        const project = await request("/projects", { method: "POST", body: { name: "space" }, flags });
        projectUuid = project.uuid;
      }
    }
    const body = {
      repo,
      project_uuid: projectUuid,
      branch: flags.branch || "main",
      name: flags.name,
    };
    if (flags["build-pack"]) body.build_pack = flags["build-pack"];
    const app = await request("/space/github/deploy", { method: "POST", body, flags });
    const deployment = await request("/deploy", {
      method: "POST",
      body: { uuid: app.uuid, force: Boolean(flags.force) },
      flags,
    });
    if (flags.json) {
      console.log(JSON.stringify({ application: app, deployment }, null, 2));
      return;
    }
    console.log(`Deployed ${repo} as ${app.uuid}`);
    console.log(`Domain: ${app.domains || "pending"}`);
    console.log(`Deployment: ${deployment.deployment_uuid || deployment.uuid || "queued"}`);
    return;
  }

  if (command === "status") {
    const response = await fetch(`${baseUrl(flags)}/api/v1/status`);
    const status = await response.json();
    if (flags.json) {
      console.log(JSON.stringify(status, null, 2));
      return;
    }
    console.log(`Platform: ${status.status}`);
    for (const component of status.components || []) {
      console.log(`  ${component.name}: ${component.status}`);
    }
    return;
  }

  if (command === "logs") {
    const reference = positional[1];
    if (!reference) throw new Error("Usage: space logs <application>");
    const app = await resolveApplication(reference, flags);
    const logs = await request(`/applications/${encodeURIComponent(app.uuid)}/logs`, { flags });
    if (typeof logs === "string") {
      console.log(logs);
    } else if (Array.isArray(logs)) {
      for (const entry of logs) console.log(typeof entry === "string" ? entry : entry.output || entry.line || JSON.stringify(entry));
    } else {
      console.log(logs?.logs || logs?.output || JSON.stringify(logs, null, 2));
    }
    return;
  }

  if (command === "rollback") {
    const reference = positional[1];
    if (!reference) throw new Error("Usage: space rollback <application> [tag]");
    const app = await resolveApplication(reference, flags);
    let tag = positional[2];
    if (!tag) {
      const images = await request(`/applications/${encodeURIComponent(app.uuid)}/rollback-images`, { flags });
      tag = (images.images || []).find((image) => !image.is_current)?.tag;
      if (!tag) throw new Error("No previous image is available.");
    }
    const result = await request(`/applications/${encodeURIComponent(app.uuid)}/rollback`, {
      method: "POST",
      body: { commit: tag },
      flags,
    });
    console.log(result.message || `Rollback queued to ${tag}.`);
    return;
  }

  if (command === "cost") {
    const cost = await request("/space/ops/cost", { flags });
    if (flags.json) {
      console.log(JSON.stringify(cost, null, 2));
      return;
    }
    console.log(`This month: $${(cost.subtotal_cents / 100).toFixed(2)}`);
    console.log(`Forecast:   $${(cost.forecast_cents / 100).toFixed(2)}`);
    console.log(`Budget:     ${cost.budget.used_percent}% used`);
    for (const item of cost.line_items) {
      console.log(`  ${item.label}: $${(item.total_cents / 100).toFixed(2)}`);
    }
    return;
  }

  if (command === "alerts") {
    const alerts = await request("/space/ops/alerts", { flags });
    if (flags.json) {
      console.log(JSON.stringify(alerts, null, 2));
      return;
    }
    console.log("Rules:");
    table(alerts.rules || [], [
      { key: "name", label: "NAME" },
      { key: "type", label: "TYPE" },
      { key: "enabled", label: "ON" },
    ]);
    console.log("\nRecent events:");
    table(alerts.events || [], [
      { key: "severity", label: "SEVERITY" },
      { key: "title", label: "TITLE" },
      { key: "created_at", label: "WHEN" },
    ]);
    return;
  }

  if (command === "migrate") {
    const provider = positional[1];
    const repo = positional[2];
    if (!provider || !repo) throw new Error("Usage: space migrate <provider> owner/repo [--run]");
    const plan = await request("/space/ops/migrations/plan", {
      method: "POST",
      body: { provider, repo, branch: flags.branch || "main" },
      flags,
    });
    console.log(JSON.stringify(plan.plan, null, 2));
    if (flags.run) {
      const env = flags["env-file"] ? fs.readFileSync(flags["env-file"], "utf8") : "";
      const result = await request(`/space/ops/migrations/${encodeURIComponent(plan.uuid)}/run`, {
        method: "POST",
        body: { env },
        flags,
      });
      console.log(result.message || "Migration deploy queued.");
      if (result.env_imported) console.log(`Imported ${result.env_imported} environment variable(s).`);
    }
    return;
  }

  if (command === "open") {
    const reference = positional[1];
    if (!reference) throw new Error("Usage: space open <application>");
    const app = await resolveApplication(reference, flags);
    const domain = app.fqdn || app.domains;
    if (!domain) throw new Error("This application has no domain yet.");
    console.log(domain.startsWith("http") ? domain : `https://${domain}`);
    return;
  }

  if (command === "scale") {
    const reference = positional[1];
    const replicas = Number(positional[2]);
    if (!reference || !Number.isInteger(replicas) || replicas < 1 || replicas > 20) {
      throw new Error("Usage: space scale <application> <1-20>");
    }
    const app = await resolveApplication(reference, flags);
    const result = await request(`/space/ops/applications/${encodeURIComponent(app.uuid)}/scale`, {
      method: "PATCH",
      body: { replicas },
      flags,
    });
    console.log(result.message || `Set ${app.name} to ${replicas} replica(s).`);
    return;
  }

  if (command === "recover") {
    const reference = positional[1];
    if (!reference) throw new Error("Usage: space recover <application>");
    const app = await resolveApplication(reference, flags);
    const result = await request(`/space/ops/applications/${encodeURIComponent(app.uuid)}/recover`, {
      method: "POST",
      body: {},
      flags,
    });
    console.log(result.message || "Recovery queued.");
    if (result.commit) console.log(`Rolling back to ${result.commit}`);
    return;
  }

  if (command === "previews") {
    const reference = positional[1];
    if (!reference) throw new Error("Usage: space previews <application>");
    const app = await resolveApplication(reference, flags);
    const previews = await request(`/applications/${encodeURIComponent(app.uuid)}/previews`, { flags });
    const list = Array.isArray(previews) ? previews : previews?.data ?? [];
    if (flags.json) {
      console.log(JSON.stringify(list, null, 2));
      return;
    }
    table(list, [
      { key: "pull_request_id", label: "PR" },
      { key: "status", label: "STATUS" },
      { key: "fqdn", label: "DOMAIN" },
    ]);
    return;
  }

  if (command === "preview") {
    const reference = positional[1];
    const pr = Number(positional[2]);
    if (!reference || !Number.isInteger(pr) || pr <= 0) throw new Error("Usage: space preview <application> <pull-request>");
    const app = await resolveApplication(reference, flags);
    const result = await request(`/applications/${encodeURIComponent(app.uuid)}/previews`, {
      method: "POST",
      body: { pull_request_id: pr, git_type: flags["git-type"] || "github" },
      flags,
    });
    console.log(result.message || `Preview #${pr} queued.`);
    if (result.deployment_uuid) console.log(`Deployment: ${result.deployment_uuid}`);
    return;
  }

  if (command === "env") {
    const action = positional[1];
    const reference = positional[2];
    const file = positional[3];
    if (action !== "push" || !reference || !file) throw new Error("Usage: space env push <application> <file>");
    const app = await resolveApplication(reference, flags);
    const env = fs.readFileSync(file, "utf8");
    const result = await request(`/space/ops/applications/${encodeURIComponent(app.uuid)}/env`, {
      method: "POST",
      body: { env },
      flags,
    });
    console.log(result.message || "Environment variables imported.");
    return;
  }

  if (command === "db") {
    const action = positional[1];
    const reference = positional[2];
    if (action !== "branch" || !reference) throw new Error("Usage: space db branch <database> [name]");
    const databases = await request("/databases", { flags });
    const list = Array.isArray(databases) ? databases : databases?.data ?? [];
    const database = list.find((item) => item.uuid === reference || String(item.name).toLowerCase() === String(reference).toLowerCase());
    if (!database) throw new Error(`Database ${reference} not found.`);
    const result = await request(`/space/ops/databases/${encodeURIComponent(database.uuid)}/branch`, {
      method: "POST",
      body: { name: positional[3] },
      flags,
    });
    console.log(result.message || "Database branch queued.");
    if (result.uuid) console.log(`Branch: ${result.uuid}`);
    return;
  }

  if (command === "watch") {
    const reference = positional[1];
    if (!reference) throw new Error("Usage: space watch <application>");
    const app = await resolveApplication(reference, flags);
    let last = null;
    const max = flags.follow ? Infinity : 20;
    for (let i = 0; i < max; i += 1) {
      const deployments = await request(`/deployments/applications/${encodeURIComponent(app.uuid)}`, { flags });
      const latest = (Array.isArray(deployments) ? deployments : deployments?.data ?? [])[0];
      if (latest) {
        const line = `${latest.status || "unknown"} ${latest.commit ? String(latest.commit).slice(0, 7) : latest.uuid || ""}`;
        if (line !== last) {
          console.log(`${new Date().toISOString()} ${line}`);
          last = line;
        }
        if (latest.status === "finished" || latest.status === "failed") break;
      }
      if (i < max - 1) await new Promise((resolve) => setTimeout(resolve, 3000));
    }
    return;
  }

  if (command === "raw") {
    const pathname = positional[1];
    if (!pathname) throw new Error("Usage: space raw /path");
    const result = await request(pathname, { flags });
    console.log(JSON.stringify(result, null, 2));
    return;
  }

  throw new Error(`Unknown command: ${command}. Run space help.`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
