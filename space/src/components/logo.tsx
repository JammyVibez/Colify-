import { cn } from "@/lib/utils";

export function SpaceMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={cn("size-8", className)} aria-hidden="true">
      <rect x="0.75" y="0.75" width="62.5" height="62.5" rx="17.25" fill="currentColor" fillOpacity="0.06" />
      <rect x="0.75" y="0.75" width="62.5" height="62.5" rx="17.25" stroke="currentColor" strokeOpacity="0.3" strokeWidth="1.5" />
      <circle cx="32" cy="32" r="11.5" fill="currentColor" />
      <circle cx="28" cy="28" r="4" fill="white" fillOpacity="0.35" />
      <ellipse cx="32" cy="32" rx="24" ry="8.5" stroke="currentColor" strokeWidth="2.4" transform="rotate(-24 32 32)" />
      <circle cx="51" cy="16.5" r="2.4" fill="currentColor" fillOpacity="0.75" />
      <circle cx="13.5" cy="46" r="1.6" fill="currentColor" fillOpacity="0.55" />
    </svg>
  );
}

export function SpaceLogo({
  className,
  markClassName,
  showWordmark = true,
}: {
  className?: string;
  markClassName?: string;
  showWordmark?: boolean;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <SpaceMark className={markClassName} />
      {showWordmark && (
        <span className="text-[17px] font-semibold tracking-tight text-foreground">
          Space
        </span>
      )}
    </span>
  );
}
