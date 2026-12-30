import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSession } from "@/lib/session";
import { RegisterView } from "@/components/auth/register-view";

export const metadata: Metadata = {
  title: "Create account",
  description: "Create a free Space account and deploy your first app in seconds.",
  alternates: { canonical: "/register" },
};

export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  const session = await getSession();
  if (session.authenticated) {
    redirect("/dashboard");
  }

  return <RegisterView />;
}
