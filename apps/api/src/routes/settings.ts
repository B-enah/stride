import { settingsInputSchema, settingsResponseSchema } from "@stride/types";
import type { SettingsResponse } from "@stride/types";
import { Router } from "express";
import { getSettingsForUser, upsertSettingsForUser } from "../data/settings";
import { sendError } from "../lib/errors";
import { validate } from "../lib/validate";

export const settingsRouter = Router();

settingsRouter.get("/settings", async (req, res) => {
  const user = req.user;
  if (!user) {
    sendError(res, 401, "UNAUTHORIZED", "Authentication required");
    return;
  }

  const data = await getSettingsForUser(user.id);
  const body: SettingsResponse = settingsResponseSchema.parse(data);
  res.json(body);
});

settingsRouter.patch("/settings", async (req, res) => {
  const user = req.user;
  if (!user) {
    sendError(res, 401, "UNAUTHORIZED", "Authentication required");
    return;
  }

  const result = validate(settingsInputSchema, req.body);
  if (!result.success) {
    sendError(
      res,
      400,
      "VALIDATION_ERROR",
      "Invalid settings data",
      result.details,
    );
    return;
  }

  const data = await upsertSettingsForUser(user.id, result.data);
  const body: SettingsResponse = settingsResponseSchema.parse(data);
  res.json(body);
});
