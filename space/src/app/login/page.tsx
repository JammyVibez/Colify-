import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getAuthConfig } from "@/lib/coolify";
import { getSession } from "@/lib/session";
import { LoginView } from "@/components/auth/login-view";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to your Space account and deploy apps, databases, and previews.",
  alternates: { canonical: "/login" },
};

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const session = await getSession();
  if (session.authenticated) {
    redirect("/dashboard");
  }

  const config = await getAuthConfig();
  return <LoginView backendOnline={config !== null} />;
}
