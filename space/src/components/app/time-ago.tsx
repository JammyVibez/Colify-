"use client";

import * as React from "react";
import { formatRelativeTime } from "@/lib/utils";

/**
 * Renders relative time after mount so the server HTML and the first client
 * render match. Updates once a minute.
 */
export function TimeAgo({
  value,
  className,
}: {
  value?: string | null;
  className?: string;
}) {
  const [text, setText] = React.useState<string>("—");

  React.useEffect(() => {
    const update = () => setText(formatRelativeTime(value));
    update();
    const id = window.setInterval(update, 60_000);
    return () => window.clearInterval(id);
  }, [value]);

  return (
    <span className={className} suppressHydrationWarning>
      {text}
    </span>
  );
}
