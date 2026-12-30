const stacks = [
  "Next.js",
  "Laravel",
  "Astro",
  "SvelteKit",
  "Remix",
  "Nuxt",
  "Django",
  "Rails",
  "Go",
  "Rust",
  "Node.js",
  "Bun",
  "PHP",
  "Python",
  "Docker",
  "Static sites",
];

export function StackMarquee() {
  return (
    <section className="relative border-y border-border/60 py-8">
      <p className="mb-6 text-center font-mono text-[10.5px] font-medium uppercase tracking-[0.2em] text-muted-foreground">
        Deploy any stack on your own servers
      </p>
      <div className="mask-fade-x relative overflow-hidden">
        <div className="flex w-max animate-marquee gap-3 pr-3">
          {[...stacks, ...stacks].map((name, i) => (
            <span
              key={`${name}-${i}`}
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-[13px] font-medium text-muted-foreground backdrop-blur"
            >
              <span className="size-1.5 rounded-full bg-zinc-400" />
              {name}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
