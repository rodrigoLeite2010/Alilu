import { useEffect, useEffectEvent } from "react";

let pending: { toolId: string; file: File; timeout: number } | undefined;

// The file stays in memory in the current tab across a Next.js client navigation.
export function forwardToolFile(toolId: string, file: File) {
  if (pending) window.clearTimeout(pending.timeout);
  const timeout = window.setTimeout(() => {
    pending = undefined;
  }, 30_000);
  pending = { toolId, file, timeout };
}

export function useToolFile(toolId: string | undefined, onFilesSelected: (files: File[]) => void) {
  const select = useEffectEvent(onFilesSelected);

  useEffect(() => {
    if (!pending || pending.toolId !== toolId) return;
    const { file, timeout } = pending;
    pending = undefined;
    window.clearTimeout(timeout);
    select([file]);
  }, [toolId]);
}
