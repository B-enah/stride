import type {
  ApiErrorResponse,
  ErrorCode,
  ValidationDetail,
} from "@stride/types";
import type { Response } from "express";

export function sendError(
  res: Response,
  status: number,
  code: ErrorCode,
  message: string,
  details?: ValidationDetail[],
): void {
  const body: ApiErrorResponse = {
    error: {
      code,
      message,
      ...(details ? { details } : {}),
    },
  };
  res.status(status).json(body);
}
