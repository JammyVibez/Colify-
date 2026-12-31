import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";
import { SpaceMark } from "@/components/logo";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-4 text-center">
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute inset-0 bg-background" />
        <div className="cosmic-grid absolute inset-0 opacity-30 [mask-image:linear-gradient(to_bottom,#000_0%,transparent_80%)]" />
      </div>

      <div className="relative flex size-20 items-center justify-center">
        <span className="absolute inset-0 animate-spin-slow rounded-full border border-dashed border-primary/40" />
        <SpaceMark className="size-12" />
      </div>
      <p className="mt-6 font-mono text-[11px] font-semibold uppercase tracking-[0.24em] text-foreground">
        404
      </p>
      <h1 className="mt-3 text-4xl font-semibold tracking-[-0.035em] sm:text-5xl">
        This page does not exist.
      </h1>
      <p className="mt-4 max-w-md text-pretty text-[15px] leading-relaxed text-muted-foreground">
        The address may be wrong, or the resource was removed. Open the
        dashboard to find what you need.
      </p>
      <div className="mt-7 flex flex-col gap-2 sm:flex-row">
        <Button asChild size="lg">
          <Link href="/">
            <ArrowLeft className="size-4" />
            Back to Space
          </Link>
        </Button>
        <Button asChild size="lg" variant="secondary">
          <Link href="/dashboard">
            <Compass className="size-4" />
            Open dashboard
          </Link>
        </Button>
      </div>
    </div>
  );
}
