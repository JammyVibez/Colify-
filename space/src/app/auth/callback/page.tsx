import { Suspense } from "react";
import type { Metadata } from "next";
import { SocialCallbackView } from "@/components/auth/social-callback-view";

export const metadata: Metadata = {
  title: "Signing in",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default function SocialCallbackPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <SocialCallbackView />
    </Suspense>
  );
}
