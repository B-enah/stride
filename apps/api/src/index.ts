import { APP_NAME } from "@stride/types";
import { checkDbConnection } from "./db";

const port = Number(process.env.PORT) || 4000;

const server = Bun.serve({
  port,
  async fetch(req) {
    const url = new URL(req.url);

    if (url.pathname === "/health") {
      try {
        await checkDbConnection();
        return Response.json({ status: "ok", app: APP_NAME, db: "connected" });
      } catch (error) {
        console.error("Database health check failed:", error);
        return Response.json(
          { status: "error", app: APP_NAME, db: "disconnected" },
          { status: 503 },
        );
      }
    }

    return Response.json({ app: APP_NAME, message: `${APP_NAME} API running` });
  },
});

console.log(`${APP_NAME} API listening on ${server.url}`);