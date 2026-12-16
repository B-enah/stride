import {
  unitCreateSchema,
  unitDetailResponseSchema,
  unitFiltersSchema,
  unitResponseSchema,
  unitUpdateSchema,
} from "@stride/types";
import type { UnitResponse } from "@stride/types";
import { Router, type Request, type Response } from "express";
import {
  createUnitForUser,
  deleteUnitForUser,
  getUnitForUser,
  listUnitsForUser,
  updateUnitForUser,
} from "../data/units";
import { sendError } from "../lib/errors";
import { validate } from "../lib/validate";

export const unitsRouter = Router();

function requireUser(req: Request, res: Response): string | null {
  const user = req.user;
  if (!user) {
    sendError(res, 401, "UNAUTHORIZED", "Authentication required");
    return null;
  }
  return user.id;
}

function unitIdParam(req: Request): string {
  const value = req.params.unitId;
  return typeof value === "string" ? value : "";
}

unitsRouter.get("/units", async (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;

  const filters = validate(unitFiltersSchema, req.query);
  if (!filters.success) {
    sendError(
      res,
      400,
      "VALIDATION_ERROR",
      "Invalid query parameters",
      filters.details,
    );
    return;
  }

  const units = await listUnitsForUser(userId, filters.data);
  res.json(units.map((item) => unitResponseSchema.parse(item)));
});

unitsRouter.post("/units", async (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;

  const input = validate(unitCreateSchema, req.body);
  if (!input.success) {
    sendError(res, 400, "VALIDATION_ERROR", "Invalid unit data", input.details);
    return;
  }

  const created = await createUnitForUser(userId, input.data);
  const body: UnitResponse = unitResponseSchema.parse(created);
  res.status(201).json(body);
});

unitsRouter.get("/units/:unitId", async (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;

  const unit = await getUnitForUser(userId, unitIdParam(req));
  if (!unit) {
    sendError(res, 404, "NOT_FOUND", "Unit not found");
    return;
  }
  res.json(unitDetailResponseSchema.parse(unit));
});

unitsRouter.patch("/units/:unitId", async (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;

  const input = validate(unitUpdateSchema, req.body);
  if (!input.success) {
    sendError(res, 400, "VALIDATION_ERROR", "Invalid unit data", input.details);
    return;
  }

  const updated = await updateUnitForUser(
    userId,
    unitIdParam(req),
    input.data,
  );
  if (!updated) {
    sendError(res, 404, "NOT_FOUND", "Unit not found");
    return;
  }
  res.json(unitResponseSchema.parse(updated));
});

unitsRouter.delete("/units/:unitId", async (req, res) => {
  const userId = requireUser(req, res);
  if (!userId) return;

  const deleted = await deleteUnitForUser(userId, unitIdParam(req));
  if (!deleted) {
    sendError(res, 404, "NOT_FOUND", "Unit not found");
    return;
  }
  res.status(204).end();
});
