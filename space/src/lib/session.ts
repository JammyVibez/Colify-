import { cookies } from "next/headers";

export const TOKEN_COOKIE = "space_token";
export const ADMIN_COOKIE = "space_admin";

export type SpaceSession = {
  authenticated: boolean;
  token: string | null;
  isAdmin: boolean;
};

/**
 * The Space session is the API token in an http-only cookie together with the
 * admin flag that Space set when the user signed in. Every API request uses
 * that token, so Space sees the permissions of the signed-in account.
 */
export async function getSession(): Promise<SpaceSession> {
  const store = await cookies();
  const encoded = store.get(TOKEN_COOKIE)?.value;
  let token: string | null = null;

  if (encoded) {
    try {
      token = Buffer.from(encoded, "base64url").toString("utf8") || null;
    } catch {
      token = null;
    }
  }

  return {
    authenticated: Boolean(token),
    token,
    isAdmin: store.get(ADMIN_COOKIE)?.value === "1",
  };
}

export function encodeToken(token: string) {
  return Buffer.from(token, "utf8").toString("base64url");
}

export const cookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: 60 * 60 * 24 * 30,
};
