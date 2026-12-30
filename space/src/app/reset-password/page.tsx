import type { Metadata } from "next";
import { ResetView } from "@/components/auth/reset-view";

export const metadata: Metadata = {
  title: "Reset password",
  description: "Choose a new password for your Space account.",
  alternates: { canonical: "/reset-password" },
  robots: { index: false, follow: false },
};

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; email?: string }>;
}) {
  const { token, email } = await searchParams;
  return <ResetView token={token ?? ""} initialEmail={email ?? ""} />;
}
