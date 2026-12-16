import type { HealthResponse } from "@stride/types";
import { APP_NAME } from "@stride/types";
import { toNodeHandler } from "better-auth/node";
import cors from "cors";
import express, {
  type NextFunction,
  type Request,
  type Response,
} from "express";
import { auth } from "./auth";
import { checkDbConnection } from "./db";
import { sendError } from "./lib/errors";
import { requireAuth } from "./middleware/require-auth";
import { settingsRouter } from "./routes/settings";
import { topicsRouter } from "./routes/topics";
import { unitsRouter } from "./routes/units";

const port = Number(process.env.PORT) || 4000;
const webOrigin = process.env.WEB_ORIGIN || "http://localhost:3000";

const app = express();

app.use(
  cors({
    origin: webOrigin,
    credentials: true,
  }),
);

// Mount Better Auth before express.json() using Express 5 wildcard syntax.
app.all("/api/auth/*splat", toNodeHandler(auth));

app.use(express.json());

app.get("/api/health", async (_req, res) => {
  try {
    await checkDbConnection();
    const body: HealthResponse = {
      status: "ok",
      app: APP_NAME,
      db: "connected",
    };
    res.json(body);
  } catch (error) {
    console.error("Database health check failed:", error);
    sendError(res, 500, "INTERNAL", "Database connection failed");
  }
});

// Every other /api route is a Stride route and requires a session.
app.use("/api", requireAuth);

app.use("/api", settingsRouter);
app.use("/api", unitsRouter);
app.use("/api", topicsRouter);

// Unknown /api routes (authenticated): standard not-found format.
const notFound = (_req: Request, res: Response) => {
  sendError(res, 404, "NOT_FOUND", "Route not found");
};
app.use("/api", notFound);

// Non-/api routes: standard not-found format.
app.use(notFound);

// Final error handler: no internal detail leaks to the client.
app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (
    error instanceof SyntaxError &&
    "status" in error &&
    (error as { status?: number }).status === 400
  ) {
    sendError(res, 400, "VALIDATION_ERROR", "Invalid JSON body", [
      { path: "body", message: "Request body is not valid JSON" },
    ]);
    return;
  }
  console.error("Unhandled request error:", error);
  sendError(res, 500, "INTERNAL", "Unexpected error");
});

app.listen(port, () => {
  console.log(`${APP_NAME} API listening on http://localhost:${port}`);
});
