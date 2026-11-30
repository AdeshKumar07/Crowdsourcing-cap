import { getPrisma } from "../config/database.js";

export async function queryDatabase(): Promise<boolean> {
  const rows = await getPrisma().$queryRaw<Array<{ result: number }>>`SELECT 1 AS result`;
  return rows[0]?.result === 1;
}
