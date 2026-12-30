import { ForgotView } from "@/components/auth/forgot-view";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Forgot password",
  description: "Request a password reset link for your Space account.",
  alternates: { canonical: "/forgot-password" },
  robots: { index: false, follow: true },
};

export default function ForgotPasswordPage() {
  return <ForgotView />;
}
