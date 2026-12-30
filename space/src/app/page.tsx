import { Starfield } from "@/components/marketing/starfield";
import { SiteHeader } from "@/components/marketing/site-header";
import { Hero } from "@/components/marketing/hero";
import { StackMarquee } from "@/components/marketing/marquee";
import { ProductPreview } from "@/components/marketing/product-preview";
import { StatsBand } from "@/components/marketing/stats-band";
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
      {/* Ambient cosmos backdrop */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute inset-0 bg-background" />
        <div className="absolute -top-[30%] left-1/2 h-[70vh] w-[120vw] -translate-x-1/2 rounded-[100%] bg-[radial-gradient(ellipse_at_center,rgba(161,161,170,0.22),rgba(161,161,170,0.07)_45%,transparent_70%)] blur-3xl opacity-60 animate-aurora dark:opacity-100" />
        <div className="absolute left-[-10%] top-[38%] size-[520px] rounded-full bg-[radial-gradient(circle,rgba(244,114,182,0.12),transparent_65%)] blur-3xl animate-float-slow" />
        <div className="absolute right-[-12%] top-[58%] size-[620px] rounded-full bg-[radial-gradient(circle,rgba(161,161,170,0.12),transparent_65%)] blur-3xl animate-float" />
        <div className="cosmic-grid absolute inset-0 opacity-50 [mask-image:radial-gradient(ellipse_at_50%_0%,#000_25%,transparent_75%)]" />
        <Starfield density={1.1} />
        <div className="noise absolute inset-0 opacity-[0.035]" />
      </div>

      <StructuredData />
      <SiteHeader />
      <main>
        <Hero />
        <StackMarquee />
        <ProductPreview />
        <StatsBand />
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
