import { env } from "../config/env.js";

export async function isAiServiceAvailable(): Promise<boolean> {
  try {
    const response = await fetch(new URL("/health", env.AI_SERVICE_BASE_URL), {
      signal: AbortSignal.timeout(2500),
    });
    if (!response.ok) return false;
    const payload: unknown = await response.json();
    return (
      typeof payload === "object" &&
      payload !== null &&
      "status" in payload &&
      payload.status === "ok"
    );
  } catch {
    return false;
  }
}
