
import "dotenv/config";

import app from "./app.js";
import { db } from "./config/database.js";
import { startEmailWorker, stopEmailWorker } from "./modules/emails/email.worker.js";


const PORT = process.env.PORT || 5000;
let server: ReturnType<typeof app.listen> | null = null;


async function shutdown(signal: string) {
  console.log(`${signal} received. Shutting down...`);

  if (!server) {
    await stopEmailWorker();
    await db.end();
    process.exit(0);
    return;
  }

  server.close(async () => {
    await stopEmailWorker();
    await db.end();

    console.log("Backend shut down successfully");
    process.exit(0);
  });
}
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
async function startServer() {
  try {
    const connection = await db.getConnection();

    console.log("Database connected successfully");

    connection.release();

  server = app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);

  startEmailWorker();
});
  } catch (error) {
    console.error("Database connection failed:", error);
    process.exit(1);
  }
}

startServer();
