import { ForgotView } from "@/components/auth/forgot-view";

export const metadata = {
  title: "Forgot password",
  description: "Request a password reset link for your Space account.",
};

export default function ForgotPasswordPage() {
  return <ForgotView />;
}
