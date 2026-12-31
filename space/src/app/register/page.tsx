import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getAuthConfig } from "@/lib/coolify";
import { getSession } from "@/lib/session";
import { RegisterView } from "@/components/auth/register-view";

export const metadata: Metadata = {
  title: "Create account",
  description: "Create a free Space account and deploy your first app from a Git repository.",
  alternates: { canonical: "/register" },
};

export const dynamic = "force-dynamic";

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ social_error?: string }>;
}) {
  const session = await getSession();
  if (session.authenticated) {
    redirect("/dashboard");
  }

  const [{ social_error: socialError }, config] = await Promise.all([searchParams, getAuthConfig()]);
  return <RegisterView social={config?.social} initialError={socialError} />;
}
