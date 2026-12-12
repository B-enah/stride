import { APP_NAME } from "@stride/types";
import cors from "cors";
import express from "express";
import { checkDbConnection } from "./db";

const port = Number(process.env.PORT) || 4000;
const webOrigin = process.env.WEB_ORIGIN || "http://localhost:3000";

const app = express();

app.use(
  cors({
    origin: webOrigin,
    credentials: true,
  }),
);
app.use(express.json());

app.get("/health", async (_req, res) => {
  try {
    await checkDbConnection();
    res.json({ status: "ok", app: APP_NAME, db: "connected" });
  } catch (error) {
    console.error("Database health check failed:", error);
    res
      .status(503)
      .json({ status: "error", app: APP_NAME, db: "disconnected" });
  }
});

app.get("/", (_req, res) => {
  res.json({ app: APP_NAME, message: `${APP_NAME} API running` });
});

app.listen(port, () => {
  console.log(`${APP_NAME} API listening on http://localhost:${port}`);
});
