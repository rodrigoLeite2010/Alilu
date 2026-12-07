import { adminAnalyticsResponse } from "@/lib/analytics/backend/analytics-route";
import { getToolSignals } from "@/lib/analytics/backend/analytics-service";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function GET(): Promise<Response> {
  return adminAnalyticsResponse(getToolSignals);
}
