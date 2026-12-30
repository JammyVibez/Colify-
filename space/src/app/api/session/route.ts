import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { ADMIN_COOKIE, TOKEN_COOKIE, cookieOptions, encodeToken, getSession } from "@/lib/session";
import { coolifyBaseUrl } from "@/lib/coolify";

type Body = {
  mode?: "password" | "register" | "social" | "forgot" | "reset";
  name?: string;
  email?: string;
  password?: string;
  password_confirmation?: string;
  token?: string;
  code?: string;
};

function backendError(body: unknown, fallback: string): string {
  if (body && typeof body === "object") {
    const b = body as Record<string, unknown>;
    const errors = b.errors;
    if (errors && typeof errors === "object") {
      const first = Object.values(errors as Record<string, unknown>)[0];
      if (Array.isArray(first) && typeof first[0] === "string") return first[0];
    }
    if (typeof b.message === "string" && b.message.trim()) return b.message;
    if (typeof b.error === "string" && b.error.trim()) return b.error;
  }
  return fallback;
}

async function callBackend(path: string, init: RequestInit) {
  try {
    const res = await fetch(`${coolifyBaseUrl()}/api/v1${path}`, {
      ...init,
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        ...(init.headers ?? {}),
      },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    let body: Record<string, unknown> = {};
    try {
      body = (await res.json()) as Record<string, unknown>;
    } catch {
      body = {};
    }
    return { res, body };
  } catch {
    return { res: null, body: {} as Record<string, unknown> };
  }
}

const OFFLINE = "Space is offline right now. Try again in a moment.";

export async function GET() {
  const session = await getSession();
  return NextResponse.json({ authenticated: session.authenticated, admin: session.isAdmin });
}

export async function POST(request: NextRequest) {
  let body: Body = {};
  try {
    body = (await request.json()) as Body;
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const store = await cookies();
  const mode = body.mode ?? "password";

  if (mode === "password") {
    if (!body.email || !body.password) {
      return NextResponse.json({ error: "Enter your email and password." }, { status: 422 });
    }
    const { res, body: data } = await callBackend("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email: body.email, password: body.password }),
    });
    if (!res) {
      return NextResponse.json({ error: OFFLINE }, { status: 502 });
    }
    if (!res.ok || typeof data.token !== "string") {
      return NextResponse.json(
        { error: backendError(data, "Could not sign in. Check your email and password.") },
        { status: res.status === 429 ? 429 : res.status === 403 ? 403 : 401 },
      );
    }
    const user = (data.user ?? {}) as Record<string, unknown>;
    store.set(TOKEN_COOKIE, encodeToken(data.token), cookieOptions);
    store.set(ADMIN_COOKIE, user.is_admin === true ? "1" : "0", cookieOptions);
    return NextResponse.json({ ok: true, redirect: "/dashboard" });
  }

  if (mode === "register") {
    if (!body.name || !String(body.name).trim()) {
      return NextResponse.json({ error: "Enter your name." }, { status: 422 });
    }
    const { res, body: data } = await callBackend("/auth/register", {
      method: "POST",
      body: JSON.stringify({
        name: body.name,
        email: body.email,
        password: body.password,
        password_confirmation: body.password_confirmation,
      }),
    });
    if (!res) {
      return NextResponse.json({ error: OFFLINE }, { status: 502 });
    }
    if (!res.ok || typeof data.token !== "string") {
      return NextResponse.json(
        { error: backendError(data, "Could not create the account.") },
        { status: res.status === 429 ? 429 : 422 },
      );
    }
    const user = (data.user ?? {}) as Record<string, unknown>;
    store.set(TOKEN_COOKIE, encodeToken(data.token), cookieOptions);
    store.set(ADMIN_COOKIE, user.is_admin === true ? "1" : "0", cookieOptions);
    return NextResponse.json({ ok: true, redirect: "/dashboard" });
  }

  if (mode === "social") {
    if (!body.code) {
      return NextResponse.json({ error: "The sign-in code is missing." }, { status: 422 });
    }
    const { res, body: data } = await callBackend("/space/auth/social/exchange", {
      method: "POST",
      body: JSON.stringify({ code: body.code }),
    });
    if (!res) {
      return NextResponse.json({ error: OFFLINE }, { status: 502 });
    }
    if (!res.ok || typeof data.token !== "string") {
      return NextResponse.json(
        { error: backendError(data, "Could not complete the sign-in. Try again.") },
        { status: res.status === 403 ? 403 : 422 },
      );
    }
    const user = (data.user ?? {}) as Record<string, unknown>;
    store.set(TOKEN_COOKIE, encodeToken(data.token), cookieOptions);
    store.set(ADMIN_COOKIE, user.is_admin === true ? "1" : "0", cookieOptions);
    return NextResponse.json({ ok: true, redirect: "/dashboard" });
  }

  if (mode === "forgot") {
    if (!body.email) {
      return NextResponse.json({ error: "Enter the email of your account." }, { status: 422 });
    }
    const { res, body: data } = await callBackend("/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email: body.email }),
    });
    if (!res) {
      return NextResponse.json({ error: OFFLINE }, { status: 502 });
    }
    if (!res.ok) {
      return NextResponse.json(
        { error: backendError(data, "Could not send the reset email.") },
        { status: res.status === 429 ? 429 : 400 },
      );
    }
    return NextResponse.json({
      ok: true,
      message: "If an account exists for that email, a password reset link is on its way.",
    });
  }

  if (mode === "reset") {
    const { res, body: data } = await callBackend("/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({
        token: body.token,
        email: body.email,
        password: body.password,
        password_confirmation: body.password_confirmation,
      }),
    });
    if (!res) {
      return NextResponse.json({ error: OFFLINE }, { status: 502 });
    }
    if (!res.ok) {
      return NextResponse.json(
        { error: backendError(data, "Could not reset the password. The link may be expired.") },
        { status: res.status === 429 ? 429 : 422 },
      );
    }
    return NextResponse.json({ ok: true, message: "Your password was reset. You can sign in now." });
  }

  return NextResponse.json({ error: "Unknown action." }, { status: 400 });
}

export async function DELETE() {
  const session = await getSession();
  if (session.token) {
    try {
      await fetch(`${coolifyBaseUrl()}/api/v1/auth/logout`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session.token}`,
          Accept: "application/json",
        },
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      });
    } catch {
      // The cookie is cleared even if the backend cannot be reached.
    }
  }

  const store = await cookies();
  store.delete(TOKEN_COOKIE);
  store.delete(ADMIN_COOKIE);
  return NextResponse.json({ ok: true });
}
