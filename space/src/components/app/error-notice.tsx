import { CircleAlert } from "lucide-react";
import { cn } from "@/lib/utils";

export function ErrorNotice({
  title = "Something went wrong",
  message,
  className,
}: {
  title?: string;
  message?: string | null;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        "flex items-start gap-2.5 rounded-xl border border-foreground bg-foreground/[0.08] px-3.5 py-3 text-[13px] text-foreground dark:text-foreground",
        className,
      )}
    >
      <CircleAlert className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0">
        <p className="font-medium">{title}</p>
        {message && <p className="mt-0.5 break-words text-[12px] opacity-90">{message}</p>}
      </div>
    </div>
  );
}
