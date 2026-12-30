import { ResetView } from "@/components/auth/reset-view";

export const metadata = {
  title: "Reset password",
  description: "Choose a new password for your account.",
};

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; email?: string }>;
}) {
  const { token, email } = await searchParams;
  return <ResetView token={token ?? ""} initialEmail={email ?? ""} />;
}
