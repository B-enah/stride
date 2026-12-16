import type { ValidationDetail } from "@stride/types";

type ValidationIssue = {
  path: ReadonlyArray<PropertyKey>;
  message: string;
};

type SchemaLike<T> = {
  safeParse: (
    input: unknown,
  ) =>
    | { success: true; data: T }
    | { success: false; error: { issues: ReadonlyArray<ValidationIssue> } };
};

export type ValidationResult<T> =
  | { success: true; data: T }
  | { success: false; details: ValidationDetail[] };

export function validate<T>(
  schema: SchemaLike<T>,
  input: unknown,
): ValidationResult<T> {
  const result = schema.safeParse(input);
  if (result.success) {
    return { success: true, data: result.data };
  }
  return {
    success: false,
    details: result.error.issues.map((issue) => ({
      path: issue.path.map(String).join("."),
      message: issue.message,
    })),
  };
}
