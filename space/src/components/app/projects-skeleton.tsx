import { Skeleton } from "@/components/ui/skeleton";

export function ProjectsGridSkeleton({ cards = 6 }: { cards?: number }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
      {Array.from({ length: cards }).map((_, index) => (
        <div
          key={index}
          className="rounded-2xl border border-border bg-card p-4 backdrop-blur-xl sm:p-5"
        >
          <div className="flex items-start justify-between">
            <Skeleton className="size-11 rounded-2xl" />
            <Skeleton className="size-4 rounded-md" />
          </div>
          <Skeleton className="mt-4 h-4 w-32 max-w-[70%] rounded-md" />
          <Skeleton className="mt-2 h-3 w-full rounded-md" />
          <Skeleton className="mt-1.5 h-3 w-4/5 rounded-md" />
          <div className="mt-4 flex gap-1.5">
            <Skeleton className="h-5 w-14 rounded-full" />
            <Skeleton className="h-5 w-16 rounded-full" />
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-border/70 pt-3">
            <Skeleton className="h-3 w-28 rounded-md" />
            <Skeleton className="h-3 w-16 rounded-md" />
          </div>
        </div>
      ))}
    </div>
  );
}
