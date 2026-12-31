import { SiteHeader } from "@/components/marketing/site-header";
import { Hero } from "@/components/marketing/hero";
import { StackMarquee } from "@/components/marketing/marquee";
import { ProductPreview } from "@/components/marketing/product-preview";
import { Features } from "@/components/marketing/features";
import { HowItWorks } from "@/components/marketing/how-it-works";
import { Speed } from "@/components/marketing/speed";
import { Pricing } from "@/components/marketing/pricing";
import { FAQ } from "@/components/marketing/faq";
import { CTASection } from "@/components/marketing/cta";
import { SiteFooter } from "@/components/marketing/site-footer";
import { StructuredData } from "@/components/marketing/structured-data";
import type { Metadata } from "next";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE, SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "en_US",
    title: `${SITE_NAME} — ${SITE_TAGLINE}`,
    description: SITE_DESCRIPTION,
    url: SITE_URL,
  },
};

export default function LandingPage() {
  return (
    <div className="relative min-h-screen overflow-hidden">
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-background">
        <div className="cosmic-grid absolute inset-0 opacity-45 [mask-image:linear-gradient(to_bottom,#000_0%,transparent_72%)]" />
        <div className="noise absolute inset-0 opacity-[0.025]" />
      </div>

      <StructuredData />
      <SiteHeader />
      <main>
        <Hero />
        <StackMarquee />
        <ProductPreview />
        <Features />
        <HowItWorks />
        <Speed />
        <Pricing />
        <FAQ />
        <CTASection />
      </main>
      <SiteFooter />
    </div>
  );
}
