import { z } from "zod";

export const APP_NAME = "Stride";

export const TOPIC_STATUSES = [
  "not_started",
  "in_progress",
  "completed",
] as const;

export const topicStatusSchema = z.enum(TOPIC_STATUSES);
export type TopicStatus = z.infer<typeof topicStatusSchema>;

export const ERROR_CODES = [
  "VALIDATION_ERROR",
  "UNAUTHORIZED",
  "NOT_FOUND",
  "INTERNAL",
] as const;

export const errorCodeSchema = z.enum(ERROR_CODES);
export type ErrorCode = z.infer<typeof errorCodeSchema>;

export const validationDetailSchema = z.object({
  path: z.string(),
  message: z.string(),
});

export type ValidationDetail = z.infer<typeof validationDetailSchema>;

export const healthResponseSchema = z.object({
  status: z.literal("ok"),
  app: z.string(),
  db: z.literal("connected"),
});

export type HealthResponse = z.infer<typeof healthResponseSchema>;

export const apiErrorResponseSchema = z.object({
  error: z.object({
    code: errorCodeSchema,
    message: z.string(),
    details: z.unknown().optional(),
  }),
});

export type ApiErrorResponse = z.infer<typeof apiErrorResponseSchema>;

export const semesterSchema = z.union([z.literal(1), z.literal(2)]);

export const settingsInputSchema = z
  .object({
    currentYear: z.number().int().min(1),
    currentSemester: semesterSchema,
  })
  .strict();

export type SettingsInput = z.infer<typeof settingsInputSchema>;

export const settingsResponseSchema = z.object({
  currentYear: z.number().int().min(1),
  currentSemester: semesterSchema,
});

export type SettingsResponse = z.infer<typeof settingsResponseSchema>;

export const unitCreateSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    code: z.string().max(32).nullable().optional(),
    description: z.string().max(2000).nullable().optional(),
    year: z.number().int().min(1).max(10),
    semester: semesterSchema,
  })
  .strict();

export type UnitCreateInput = z.infer<typeof unitCreateSchema>;

export const unitUpdateSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    code: z.string().max(32).nullable().optional(),
    description: z.string().max(2000).nullable().optional(),
    year: z.number().int().min(1).max(10).optional(),
    semester: semesterSchema.optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field is required",
  });

export type UnitUpdateInput = z.infer<typeof unitUpdateSchema>;

export const unitFiltersSchema = z
  .object({
    year: z.coerce.number().int().min(1).max(10).optional(),
    semester: z.coerce.number().int().pipe(semesterSchema).optional(),
  })
  .strict();

export type UnitFilters = z.infer<typeof unitFiltersSchema>;

export const unitResponseSchema = z.object({
  id: z.string(),
  title: z.string(),
  code: z.string().nullable(),
  description: z.string().nullable(),
  year: z.number().int().min(1),
  semester: semesterSchema,
  totalTopics: z.number().int().min(0),
  completedTopics: z.number().int().min(0),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});

export type UnitResponse = z.infer<typeof unitResponseSchema>;

export const topicResponseSchema = z.object({
  id: z.string(),
  unitId: z.string(),
  title: z.string(),
  status: topicStatusSchema,
  position: z.number().int().min(1),
  completedAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});

export type TopicResponse = z.infer<typeof topicResponseSchema>;

export const unitDetailResponseSchema = unitResponseSchema.extend({
  topics: z.array(topicResponseSchema),
});

export type UnitDetailResponse = z.infer<typeof unitDetailResponseSchema>;

export const topicCreateSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
  })
  .strict();

export type TopicCreateInput = z.infer<typeof topicCreateSchema>;

export const topicUpdateSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    status: topicStatusSchema.optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field is required",
  });

export type TopicUpdateInput = z.infer<typeof topicUpdateSchema>;
