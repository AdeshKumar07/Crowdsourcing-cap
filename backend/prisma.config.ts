import { resolve } from "node:path";
import dotenv from "dotenv";
import { defineConfig } from "prisma/config";

dotenv.config({ path: resolve(process.cwd(), ".env"), quiet: true });
dotenv.config({ path: resolve(process.cwd(), "..", ".env"), quiet: true });

const databaseUrl = new URL(
  `postgresql://${encodeURIComponent(process.env.DB_USERNAME ?? "postgres.htdzlvlfdyssleumlyzi")}:${encodeURIComponent(process.env.DB_PASSWORD ?? "")}@${process.env.DB_HOST ?? "aws-0-ap-northeast-2.pooler.supabase.com"}:${process.env.DB_PORT ?? "5432"}/${process.env.DB_NAME ?? "postgres"}`,
);
databaseUrl.searchParams.set("sslmode", "require");

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: databaseUrl.toString() },
});
