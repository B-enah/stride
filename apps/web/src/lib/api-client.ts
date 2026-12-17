import {
  apiErrorResponseSchema,
  type ErrorCode,
  type SettingsInput,
  type SettingsResponse,
  settingsResponseSchema,
  type TopicCreateInput,
  type TopicResponse,
  type TopicUpdateInput,
  topicResponseSchema,
  type UnitCreateInput,
  type UnitDetailResponse,
  type UnitResponse,
  type UnitUpdateInput,
  unitDetailResponseSchema,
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

type RequestOptions<T> = {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  parse?: (data: unknown) => T;
};

async function apiRequest<T>(
  path: string,
  options: RequestOptions<T> = {},
): Promise<T> {
  const method = options.method ?? "GET";
  const hasBody = options.body !== undefined;
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      credentials: "include",
      cache: "no-store",
      ...(hasBody
        ? {
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(options.body),
          }
        : {}),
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

  if (response.status === 204) {
    return undefined as T;
  }

  const data: unknown = await response.json();
  if (options.parse) {
    return options.parse(data);
  }
  return data as T;
}

function parseSettings(data: unknown): SettingsResponse {
  return settingsResponseSchema.parse(data);
}

function parseUnits(data: unknown): UnitResponse[] {
  return unitResponseSchema.array().parse(data);
}

function parseUnit(data: unknown): UnitResponse {
  return unitResponseSchema.parse(data);
}

function parseUnitDetail(data: unknown): UnitDetailResponse {
  return unitDetailResponseSchema.parse(data);
}

function parseTopic(data: unknown): TopicResponse {
  return topicResponseSchema.parse(data);
}

export function getSettings(): Promise<SettingsResponse> {
  return apiRequest("/api/settings", { parse: parseSettings });
}

export function updateSettings(
  input: SettingsInput,
): Promise<SettingsResponse> {
  return apiRequest("/api/settings", {
    method: "PATCH",
    body: input,
    parse: parseSettings,
  });
}

export function getUnits(): Promise<UnitResponse[]> {
  return apiRequest("/api/units", { parse: parseUnits });
}

export function getUnit(unitId: string): Promise<UnitDetailResponse> {
  return apiRequest(`/api/units/${encodeURIComponent(unitId)}`, {
    parse: parseUnitDetail,
  });
}

export function createUnit(input: UnitCreateInput): Promise<UnitResponse> {
  return apiRequest("/api/units", {
    method: "POST",
    body: input,
    parse: parseUnit,
  });
}

export function updateUnit(
  unitId: string,
  input: UnitUpdateInput,
): Promise<UnitResponse> {
  return apiRequest(`/api/units/${encodeURIComponent(unitId)}`, {
    method: "PATCH",
    body: input,
    parse: parseUnit,
  });
}

export function deleteUnit(unitId: string): Promise<void> {
  return apiRequest(`/api/units/${encodeURIComponent(unitId)}`, {
    method: "DELETE",
  });
}

export function createTopic(
  unitId: string,
  input: TopicCreateInput,
): Promise<TopicResponse> {
  return apiRequest(`/api/units/${encodeURIComponent(unitId)}/topics`, {
    method: "POST",
    body: input,
    parse: parseTopic,
  });
}

export function updateTopic(
  topicId: string,
  input: TopicUpdateInput,
): Promise<TopicResponse> {
  return apiRequest(`/api/topics/${encodeURIComponent(topicId)}`, {
    method: "PATCH",
    body: input,
    parse: parseTopic,
  });
}

export function deleteTopic(topicId: string): Promise<void> {
  return apiRequest(`/api/topics/${encodeURIComponent(topicId)}`, {
    method: "DELETE",
  });
}
