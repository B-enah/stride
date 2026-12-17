import {
  apiErrorResponseSchema,
  type ErrorCode,
  type SettingsResponse,
  settingsResponseSchema,
  type UnitResponse,
  unitResponseSchema,
} from "@stride/types";
import { API_URL } from "./api";

export class ApiClientError extends Error {
  code: ErrorCode | "NETWORK";
  details?: unknown;
  status: number;

  constructor(options: {
    code: ErrorCode | "NETWORK";
    message: string;
    status: number;
    details?: unknown;
  }) {
    super(options.message);
    this.name = "ApiClientError";
    this.code = options.code;
    this.status = options.status;
    this.details = options.details;
  }
}

async function apiRequest<T>(
  path: string,
  parse: (data: unknown) => T,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      credentials: "include",
      cache: "no-store",
    });
  } catch {
    throw new ApiClientError({
      code: "NETWORK",
      message: "Cannot reach the server. Check that the API is running.",
      status: 0,
    });
  }

  if (!response.ok) {
    let code: ErrorCode = "INTERNAL";
    let message = "Something went wrong.";
    let details: unknown;
    try {
      const body = apiErrorResponseSchema.safeParse(await response.json());
      if (body.success) {
        code = body.data.error.code;
        message = body.data.error.message;
        details = body.data.error.details;
      }
    } catch {
      // Body is not JSON. Keep the defaults.
    }
    throw new ApiClientError({
      code,
      message,
      status: response.status,
      details,
    });
  }

  const data: unknown = await response.json();
  return parse(data);
}

export function getSettings(): Promise<SettingsResponse> {
  return apiRequest("/api/settings", (data) =>
    settingsResponseSchema.parse(data),
  );
}

export function getUnits(): Promise<UnitResponse[]> {
  return apiRequest("/api/units", (data) =>
    unitResponseSchema.array().parse(data),
  );
}
