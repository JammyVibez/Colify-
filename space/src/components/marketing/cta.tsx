import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/motion/reveal";
import { SpaceMark } from "@/components/logo";

export function CTASection() {
  return (
    <section className="relative py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <Reveal>
          <div className="relative overflow-hidden rounded-2xl border border-border bg-card px-6 py-14 text-center sm:px-12 sm:py-20">
            <div className="pointer-events-none absolute inset-0">
              <div className="cosmic-grid absolute inset-0 opacity-30 [mask-image:linear-gradient(to_bottom,#000,transparent_80%)]" />
            </div>

            <div className="relative mx-auto flex size-16 items-center justify-center rounded-2xl border border-border bg-surface-1">
              <SpaceMark className="size-9" />
            </div>
            <h2 className="relative mx-auto mt-7 max-w-2xl text-balance text-3xl font-semibold tracking-[-0.03em] sm:text-4xl lg:text-5xl">
              Deploy your first app.
            </h2>
            <p className="relative mx-auto mt-4 max-w-xl text-pretty text-[15.5px] leading-relaxed text-muted-foreground">
              Create an account, connect a repository, and keep the URL, logs,
              and database in the same place.
            </p>
            <div className="relative mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Button asChild size="lg" className="group w-full sm:w-auto">
                <Link href="/register">
                  Deploy an app
                  <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="secondary" className="w-full sm:w-auto">
                <Link href="/login">Sign in</Link>
              </Button>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
