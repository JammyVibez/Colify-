import Link from "next/link";
import { ArrowRight, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/motion/reveal";
import { SpaceMark } from "@/components/logo";

export function CTASection() {
  return (
    <section className="relative py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <Reveal>
          <div className="relative overflow-hidden rounded-[32px] border border-primary/25 bg-card px-6 py-14 text-center backdrop-blur-xl sm:px-12 sm:py-20">
            <div className="pointer-events-none absolute inset-0">
              <div className="absolute -left-24 -top-24 size-[420px] rounded-full bg-[radial-gradient(circle,rgba(161,161,170,0.35),transparent_65%)] blur-3xl" />
              <div className="absolute -bottom-32 -right-20 size-[460px] rounded-full bg-[radial-gradient(circle,rgba(161,161,170,0.22),transparent_65%)] blur-3xl" />
              <div className="cosmic-grid absolute inset-0 opacity-40 [mask-image:radial-gradient(ellipse_at_center,#000_10%,transparent_70%)]" />
            </div>

            <div className="relative mx-auto flex size-16 items-center justify-center rounded-2xl border border-primary/30 bg-card-solid/70 shadow-[0_20px_50px_-20px_rgba(161,161,170,0.8)] backdrop-blur-xl">
              <SpaceMark className="size-9" />
            </div>
            <h2 className="relative mx-auto mt-7 max-w-2xl text-balance text-3xl font-semibold tracking-[-0.03em] sm:text-4xl lg:text-5xl">
              Ready to ship at the{" "}
              <span className="text-gradient-brand">speed of thought?</span>
            </h2>
            <p className="relative mx-auto mt-4 max-w-xl text-pretty text-[15.5px] leading-relaxed text-muted-foreground">
              Create an account and open your real workspace in seconds.
              Every app, database, server, and deploy, live in one place.
            </p>
            <div className="relative mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Button asChild size="lg" className="group w-full sm:w-auto">
                <Link href="/register">
                  Start deploying free
                  <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="secondary" className="w-full sm:w-auto">
                <Link href="/login">Sign in</Link>
              </Button>
              <Button asChild size="lg" variant="ghost" className="w-full sm:w-auto">
                <a href="#features">
                  Explore features
                  <ExternalLink className="size-3.5" />
                </a>
              </Button>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
