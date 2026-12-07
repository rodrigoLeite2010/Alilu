import { useEffect, useRef } from "react";
import { classifyToolDemand, type Demand, type TrackedTool } from "./tool-demand-topics";
import { loadPostHog } from "./posthog-client";

async function captureToolEvent(event: "alilu_tool_used" | "alilu_tool_search_empty", item: TrackedTool | Demand) {
  try {
    (await loadPostHog())?.capture(event, { tool_topic: item });
  } catch {
    // Analytics is optional and never blocks the tool.
  }
}

export function trackToolUse(tool: TrackedTool) {
  return captureToolEvent("alilu_tool_used", tool);
}

export function useNoToolSearchResult(query: string, count: number) {
  const sent = useRef(new Set<Demand>());
  useEffect(() => {
    if (count !== 0 || query.trim().length < 3) return;
    const topic = classifyToolDemand(query);
    if (sent.current.has(topic)) return;
    const timer = window.setTimeout(() => {
      sent.current.add(topic);
      void captureToolEvent("alilu_tool_search_empty", topic);
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [count, query]);
}
