import { NextResponse, type NextRequest } from "next/server";
import { getSession } from "@/lib/session";
import { coolifyBaseUrl } from "@/lib/coolify";

type Ctx = { params: Promise<{ path: string[] }> };

const ALLOWED_METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE"]);

async function forward(request: NextRequest, ctx: Ctx) {
  const session = await getSession();
  if (!session.token) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  const { path } = await ctx.params;
  const segments = (path || []).filter((s) => s !== "" && s !== "." && s !== "..");
  const encoded = segments.map((s) => encodeURIComponent(s)).join("/");
  const search = request.nextUrl.search || "";
  const target = `${coolifyBaseUrl()}/api/v1/${encoded}${search}`;

  const wantsStream = request.headers.get("accept")?.includes("text/event-stream") ?? false;
  const headers: Record<string, string> = {
    Authorization: `Bearer ${session.token}`,
    Accept: wantsStream ? "text/event-stream" : "application/json",
  };
  const contentType = request.headers.get("content-type");
  if (contentType) headers["Content-Type"] = contentType;

  let body: BodyInit | undefined;
  if (!["GET", "HEAD"].includes(request.method)) {
    body = await request.text();
    if (!body) body = undefined;
  }

  try {
    const res = await fetch(target, {
      method: request.method,
      headers,
      body,
      cache: "no-store",
      signal: wantsStream ? undefined : AbortSignal.timeout(60_000),
    });

    if (wantsStream) {
      return new Response(res.body, {
        status: res.status,
        headers: {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache, no-transform",
          Connection: "keep-alive",
          "X-Accel-Buffering": "no",
        },
      });
    }

    const text = await res.text();
    const responseHeaders = new Headers();
    responseHeaders.set("Content-Type", res.headers.get("content-type") || "application/json");
    responseHeaders.set("Cache-Control", "no-store");

    return new NextResponse(text || "{}", {
      status: res.status,
      headers: responseHeaders,
    });
  } catch {
    return NextResponse.json(
      { error: "Space could not reach the platform. Try again in a moment." },
      { status: 502 },
    );
  }
}

export async function GET(request: NextRequest, ctx: Ctx) {
  return handle(request, ctx);
}
export async function POST(request: NextRequest, ctx: Ctx) {
  return handle(request, ctx);
}
export async function PUT(request: NextRequest, ctx: Ctx) {
  return handle(request, ctx);
}
export async function PATCH(request: NextRequest, ctx: Ctx) {
  return handle(request, ctx);
}
export async function DELETE(request: NextRequest, ctx: Ctx) {
  return handle(request, ctx);
}

async function handle(request: NextRequest, ctx: Ctx) {
  if (!ALLOWED_METHODS.has(request.method)) {
    return NextResponse.json({ error: "Method not allowed." }, { status: 405 });
  }
  return forward(request, ctx);
}
