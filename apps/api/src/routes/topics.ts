import {
  topicCreateSchema,
  topicResponseSchema,
  topicUpdateSchema,
} from "@stride/types";
import { Router, type Request, type Response } from "express";
import {
  createTopicForUser,
  deleteTopicForUser,
  updateTopicForUser,
} from "../data/topics";
import { sendError } from "../lib/errors";
import { validate } from "../lib/validate";

export const topicsRouter = Router();

function requireUser(req: Request, res: Response): string | null {
  const user = req.user;
  if (!user) {
    sendError(res, 401, "UNAUTHORIZED", "Authentication required");
    return null;
  }
  return user.id;
}

function param(req: Request, name: string): string {
  const value = req.params[name];
  return typeof value === "string" ? value : "";
}

topicsRouter.post("/units/:unitId/topics", async (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;

  const input = validate(topicCreateSchema, req.body);
  if (!input.success) {
    sendError(res, 400, "VALIDATION_ERROR", "Invalid topic data", input.details);
    return;
  }

  const created = await createTopicForUser(
    userId,
    param(req, "unitId"),
    input.data,
  );
  if (!created) {
    sendError(res, 404, "NOT_FOUND", "Unit not found");
    return;
  }
  res.status(201).json(topicResponseSchema.parse(created));
});

topicsRouter.patch("/topics/:topicId", async (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;

  const input = validate(topicUpdateSchema, req.body);
  if (!input.success) {
    sendError(res, 400, "VALIDATION_ERROR", "Invalid topic data", input.details);
    return;
  }

  const updated = await updateTopicForUser(
    userId,
    param(req, "topicId"),
    input.data,
  );
  if (!updated) {
    sendError(res, 404, "NOT_FOUND", "Topic not found");
    return;
  }
  res.json(topicResponseSchema.parse(updated));
});

topicsRouter.delete("/topics/:topicId", async (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;

  const deleted = await deleteTopicForUser(userId, param(req, "topicId"));
  if (!deleted) {
    sendError(res, 404, "NOT_FOUND", "Topic not found");
    return;
  }
  res.status(204).end();
});
