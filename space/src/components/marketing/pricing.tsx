import Link from "next/link";
import { Check } from "lucide-react";
import { Reveal } from "@/components/motion/reveal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const plans = [
  {
    name: "Free",
    price: "$0",
    period: "forever",
    description: "For side projects and your first deploys.",
    features: [
      "2 applications",
      "2 projects",
      "Deploy from Git",
      "Build and runtime logs",
      "Community support",
    ],
    cta: "Start free",
    href: "/register",
    featured: false,
  },
  {
    name: "Pro",
    price: "$19",
    period: "per month",
    description: "For production apps and growing teams.",
    features: [
      "25 applications",
      "10 projects",
      "Preview deployments",
      "Priority build queue",
      "Email support",
    ],
    cta: "Start with Pro",
    href: "/register",
    featured: true,
  },
  {
    name: "Enterprise",
    price: "Custom",
    period: "annual",
    description: "For agencies and larger fleets of applications.",
    features: [
      "Unlimited applications",
      "Unlimited projects",
      "Single sign-on",
      "Audit log export",
      "Dedicated support",
    ],
    cta: "Get started",
    href: "/register",
    featured: false,
  },
];

export function Pricing() {
  return (
    <section id="pricing" className="relative py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <Reveal className="mx-auto max-w-2xl text-center">
          <Badge variant="primary" className="mb-4">
            Pricing
          </Badge>
          <h2 className="text-balance text-3xl font-semibold tracking-[-0.03em] sm:text-4xl lg:text-[2.75rem]">
            Simple plans that{" "}
            <span className="text-gradient-brand">scale with you</span>
          </h2>
          <p className="mt-4 text-pretty text-[15.5px] leading-relaxed text-muted-foreground">
            Start free with 2 apps. Move up when your apps and your team
            grow. No lock-in, no surprise bills.
          </p>
        </Reveal>

        <div className="mt-14 grid items-stretch gap-4 lg:grid-cols-3">
          {plans.map((plan, i) => (
            <Reveal key={plan.name} delay={i * 0.08}>
              <div
                className={cn(
                  "relative flex h-full flex-col rounded-2xl border p-6 backdrop-blur-xl sm:p-7",
                  plan.featured
                    ? "border-foreground/30 bg-card shadow-[0_30px_80px_-40px_rgba(0,0,0,0.65)]"
                    : "border-border bg-card",
                )}
              >
                {plan.featured && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-cosmic px-3 py-1 text-[10.5px] font-semibold uppercase tracking-wider text-white shadow-lg">
                    Most popular
                  </span>
                )}
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-semibold tracking-tight">{plan.name}</h3>
                  {plan.featured && <Badge variant="cosmic">Pro</Badge>}
                </div>
                <div className="mt-4 flex items-end gap-1.5">
                  <span className="text-4xl font-semibold tracking-tight">{plan.price}</span>
                  <span className="pb-1 text-[12.5px] text-muted-foreground">{plan.period}</span>
                </div>
                <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
                  {plan.description}
                </p>

                <ul className="mt-6 flex-1 space-y-3">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2.5 text-[13.5px]">
                      <span
                        className={cn(
                          "mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full",
                          plan.featured ? "bg-cosmic text-white" : "bg-primary/10 text-foreground",
                        )}
                      >
                        <Check className="size-2.5" />
                      </span>
                      <span className="text-foreground/85">{feature}</span>
                    </li>
                  ))}
                </ul>

                <Button
                  asChild
                  size="lg"
                  variant={plan.featured ? "default" : "secondary"}
                  className="mt-7 w-full"
                >
                  <Link href={plan.href}>{plan.cta}</Link>
                </Button>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
