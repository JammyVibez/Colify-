"use client";

import * as React from "react";
import { Terminal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BuildLogViewer } from "./build-log-viewer";

export function DeploymentLogsButton({
  deploymentUuid,
  initialLogs,
  status,
  applicationName,
  iconOnly = false,
}: {
  deploymentUuid: string;
  initialLogs?: unknown;
  status?: string | null;
  applicationName?: string | null;
  iconOnly?: boolean;
}) {
  const [open, setOpen] = React.useState(false);

  return (
    <>
      <Button
        type="button"
        size="xs"
        variant="ghost"
        onClick={() => setOpen(true)}
        title="Open build log"
        aria-label="Open build log"
        className={iconOnly ? "size-7 px-0" : undefined}
      >
        <Terminal className="size-3.5" />
        {!iconOnly && "Logs"}
      </Button>
      <BuildLogViewer
        open={open}
        onOpenChange={setOpen}
        deploymentUuid={deploymentUuid}
        initialLogs={initialLogs}
        initialStatus={status}
        applicationName={applicationName}
      />
    </>
  );
}
