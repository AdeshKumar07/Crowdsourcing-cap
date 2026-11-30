import { app } from "./app.js";
import { assertDatabaseTlsConfiguration, disconnectDatabase } from "./config/database.js";
import { env } from "./config/env.js";

assertDatabaseTlsConfiguration();

const server = app.listen(env.PORT, "0.0.0.0", () => {
  console.info(`Backend listening on port ${env.PORT}.`);
});

async function shutdown(signal: string): Promise<void> {
  console.info(`Received ${signal}; shutting down.`);
  server.close(async () => {
    await disconnectDatabase();
    process.exit(0);
  });
}

process.once("SIGINT", () => void shutdown("SIGINT"));
process.once("SIGTERM", () => void shutdown("SIGTERM"));
