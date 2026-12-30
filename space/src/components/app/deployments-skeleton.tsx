import { Skeleton } from "@/components/ui/skeleton";

export function DeploymentsSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <div>
      <Skeleton className="mb-5 h-10 w-[320px] max-w-full rounded-xl" />

      <div className="overflow-hidden rounded-2xl border border-border bg-card backdrop-blur-xl">
        <div className="hidden grid-cols-[1.5fr_auto_auto_auto_auto] gap-4 border-b border-border/70 px-5 py-3 lg:grid">
          {["Application", "Status", "Duration", "When", "Action"].map((label) => (
            <Skeleton key={label} className="h-2.5 w-16 rounded-md" />
          ))}
        </div>

        <div className="divide-y divide-border/60">
          {Array.from({ length: rows }).map((_, index) => (
            <div
              key={index}
              className="flex items-center gap-3 px-4 py-3.5 sm:px-5"
            >
              <Skeleton className="size-9 shrink-0 rounded-xl" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex items-center gap-2">
                  <Skeleton className="h-3.5 w-36 max-w-[45%] rounded-md" />
                  <Skeleton className="h-4 w-14 rounded-md" />
                </div>
                <Skeleton className="h-3 w-56 max-w-[70%] rounded-md" />
              </div>
              <Skeleton className="h-6 w-20 shrink-0 rounded-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
