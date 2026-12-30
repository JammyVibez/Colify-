import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { RegisterView } from "@/components/auth/register-view";

export const metadata = {
  title: "Create account",
  description: "Create a Space account and deploy your first app.",
};

export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  const session = await getSession();
  if (session.authenticated) {
    redirect("/dashboard");
  }

  return <RegisterView />;
}
