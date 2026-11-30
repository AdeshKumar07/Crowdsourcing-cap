import { queryDatabase } from "../repositories/health.repository.js";

export async function isDatabaseAvailable(): Promise<boolean> {
  return queryDatabase();
}
