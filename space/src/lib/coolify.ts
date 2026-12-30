import { getSession } from "./session";

export function coolifyBaseUrl() {
  return (process.env.COOLIFY_API_URL || "http://localhost:8000").replace(/\/+$/, "");
}

export type ApiResult<T> = {
  data: T | null;
  ok: boolean;
  status: number;
  error?: string;
};

export type SocialProviderOption = {
  enabled: boolean;
  label: string;
  start_url: string | null;
};

export type AuthConfig = {
  name: string;
  version: string | null;
  has_users: boolean;
  registration_enabled: boolean;
  social?: Record<string, SocialProviderOption>;
};

/** Reads the public auth settings of the Space backend (no token needed). */
export async function getAuthConfig(): Promise<AuthConfig | null> {
  try {
    const res = await fetch(`${coolifyBaseUrl()}/api/v1/auth/config`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    return (await res.json()) as AuthConfig;
  } catch {
    return null;
  }
}

function readError(body: unknown, status: number): string {
  if (body && typeof body === "object") {
    const b = body as Record<string, unknown>;
    if (typeof b.message === "string" && b.message.trim()) return b.message;
    if (typeof b.error === "string" && b.error.trim()) return b.error;
    const errors = b.errors;
    if (errors && typeof errors === "object") {
      const first = Object.values(errors as Record<string, unknown>)[0];
      if (Array.isArray(first) && typeof first[0] === "string") return first[0];
    }
  }
  if (status === 401) return "Your session expired. Sign in again.";
  if (status === 403) return "You do not have permission for this action.";
  if (status === 404) return "This resource was not found.";
  if (status === 422) return "The request could not be processed.";
  return `Space answered with status ${status}.`;
}

/**
 * Reads a path from the Space API (`/api/v1`) with the token in the session
 * cookie. There is no sample fallback: on an error the caller gets `ok: false`
 * and the backend's message.
 */
export async function apiGet<T>(path: string): Promise<ApiResult<T>> {
  const session = await getSession();
  if (!session.token) {
    return { data: null, ok: false, status: 401, error: "Not signed in." };
  }

  try {
    const res = await fetch(`${coolifyBaseUrl()}/api/v1${path}`, {
      headers: {
        Authorization: `Bearer ${session.token}`,
        Accept: "application/json",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });

    let body: unknown = null;
    const text = await res.text();
    if (text) {
      try {
        body = JSON.parse(text);
      } catch {
        body = text;
      }
    }

    if (!res.ok) {
      return { data: null, ok: false, status: res.status, error: readError(body, res.status) };
    }

    return { data: (body as T) ?? null, ok: true, status: res.status };
  } catch {
    return {
      data: null,
      ok: false,
      status: 0,
      error: "Space could not reach the platform. Try again in a moment.",
    };
  }
}

export function asArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}
