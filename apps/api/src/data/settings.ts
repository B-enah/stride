import { randomUUID } from "node:crypto";
import type { SettingsInput, SettingsResponse } from "@stride/types";
import { eq } from "drizzle-orm";
import { db } from "../db";
import { settings } from "../db/schema";

export const DEFAULT_SETTINGS: SettingsResponse = {
  currentYear: 1,
  currentSemester: 1,
};

export async function getSettingsForUser(
  userId: string,
): Promise<SettingsResponse> {
  const rows = await db
    .select({
      currentYear: settings.currentYear,
      currentSemester: settings.currentSemester,
    })
    .from(settings)
    .where(eq(settings.userId, userId))
    .limit(1);

  const row = rows[0];
  if (!row) {
    return DEFAULT_SETTINGS;
  }
  return {
    currentYear: row.currentYear,
    currentSemester: row.currentSemester === 2 ? 2 : 1,
  };
}

export async function upsertSettingsForUser(
  userId: string,
  input: SettingsInput,
): Promise<SettingsResponse> {
  const now = new Date();
  const rows = await db
    .insert(settings)
    .values({
      id: randomUUID(),
      userId,
      currentYear: input.currentYear,
      currentSemester: input.currentSemester,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: settings.userId,
      set: {
        currentYear: input.currentYear,
        currentSemester: input.currentSemester,
        updatedAt: now,
      },
    })
    .returning({
      currentYear: settings.currentYear,
      currentSemester: settings.currentSemester,
    });

  const row = rows[0];
  if (!row) {
    throw new Error("Settings upsert returned no row");
  }
  return {
    currentYear: row.currentYear,
    currentSemester: row.currentSemester === 2 ? 2 : 1,
  };
}
