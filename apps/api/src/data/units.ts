import { randomUUID } from "node:crypto";
import type {
  TopicResponse,
  UnitCreateInput,
  UnitDetailResponse,
  UnitFilters,
  UnitResponse,
  UnitUpdateInput,
} from "@stride/types";
import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "../db";
import { topic, unit } from "../db/schema";

function toIso(value: Date): string {
  return value.toISOString();
}

function normalizeCode(value: string | null | undefined): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

function normalizeDescription(
  value: string | null | undefined,
): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  return value.trim() === "" ? null : value;
}

const unitColumns = {
  id: unit.id,
  title: unit.title,
  code: unit.code,
  description: unit.description,
  year: unit.year,
  semester: unit.semester,
  createdAt: unit.createdAt,
  updatedAt: unit.updatedAt,
};

type UnitRow = {
  id: string;
  title: string;
  code: string | null;
  description: string | null;
  year: number;
  semester: number;
  createdAt: Date;
  updatedAt: Date;
};

function toUnitResponse(
  row: UnitRow,
  totalTopics: number,
  completedTopics: number,
): UnitResponse {
  return {
    id: row.id,
    title: row.title,
    code: row.code,
    description: row.description,
    year: row.year,
    semester: row.semester === 2 ? 2 : 1,
    totalTopics,
    completedTopics,
    createdAt: toIso(row.createdAt),
    updatedAt: toIso(row.updatedAt),
  };
}

export async function listUnitsForUser(
  userId: string,
  filters: UnitFilters,
): Promise<UnitResponse[]> {
  const conditions = [eq(unit.userId, userId)];
  if (filters.year !== undefined) {
    conditions.push(eq(unit.year, filters.year));
  }
  if (filters.semester !== undefined) {
    conditions.push(eq(unit.semester, filters.semester));
  }

  const rows = await db
    .select({
      ...unitColumns,
      totalTopics: sql<number>`count(${topic.id})`.mapWith(Number),
      completedTopics:
        sql<number>`count(case when ${topic.status} = 'completed' then 1 end)`.mapWith(
          Number,
        ),
    })
    .from(unit)
    .leftJoin(
      topic,
      and(eq(topic.unitId, unit.id), eq(topic.userId, userId)),
    )
    .where(and(...conditions))
    .groupBy(unit.id)
    .orderBy(asc(unit.year), asc(unit.semester), asc(unit.createdAt), asc(unit.id));

  return rows.map((row) =>
    toUnitResponse(row, row.totalTopics, row.completedTopics),
  );
}

async function getUnitSummaryForUser(
  userId: string,
  unitId: string,
): Promise<UnitResponse | null> {
  const rows = await db
    .select({
      ...unitColumns,
      totalTopics: sql<number>`count(${topic.id})`.mapWith(Number),
      completedTopics:
        sql<number>`count(case when ${topic.status} = 'completed' then 1 end)`.mapWith(
          Number,
        ),
    })
    .from(unit)
    .leftJoin(
      topic,
      and(eq(topic.unitId, unit.id), eq(topic.userId, userId)),
    )
    .where(and(eq(unit.userId, userId), eq(unit.id, unitId)))
    .groupBy(unit.id)
    .limit(1);

  const row = rows[0];
  if (!row) return null;
  return toUnitResponse(row, row.totalTopics, row.completedTopics);
}

export async function getUnitForUser(
  userId: string,
  unitId: string,
): Promise<UnitDetailResponse | null> {
  const summary = await getUnitSummaryForUser(userId, unitId);
  if (!summary) return null;

  const topicRows = await db
    .select({
      id: topic.id,
      unitId: topic.unitId,
      title: topic.title,
      status: topic.status,
      position: topic.position,
      completedAt: topic.completedAt,
      createdAt: topic.createdAt,
      updatedAt: topic.updatedAt,
    })
    .from(topic)
    .where(and(eq(topic.userId, userId), eq(topic.unitId, unitId)))
    .orderBy(asc(topic.position), asc(topic.id));

  const topics: TopicResponse[] = topicRows.map((row) => ({
    id: row.id,
    unitId: row.unitId,
    title: row.title,
    status: row.status,
    position: row.position,
    completedAt: row.completedAt ? toIso(row.completedAt) : null,
    createdAt: toIso(row.createdAt),
    updatedAt: toIso(row.updatedAt),
  }));

  return {
    ...summary,
    totalTopics: topics.length,
    completedTopics: topics.filter((t) => t.status === "completed").length,
    topics,
  };
}

export async function createUnitForUser(
  userId: string,
  input: UnitCreateInput,
): Promise<UnitResponse> {
  const now = new Date();
  const rows = await db
    .insert(unit)
    .values({
      id: randomUUID(),
      userId,
      title: input.title,
      code: normalizeCode(input.code) ?? null,
      description: normalizeDescription(input.description) ?? null,
      year: input.year,
      semester: input.semester,
      createdAt: now,
      updatedAt: now,
    })
    .returning(unitColumns);

  const row = rows[0];
  if (!row) {
    throw new Error("Unit insert returned no row");
  }
  return toUnitResponse(row, 0, 0);
}

export async function updateUnitForUser(
  userId: string,
  unitId: string,
  input: UnitUpdateInput,
): Promise<UnitResponse | null> {
  const changes: Partial<typeof unit.$inferInsert> = {
    updatedAt: new Date(),
  };
  if (input.title !== undefined) changes.title = input.title;
  if (input.year !== undefined) changes.year = input.year;
  if (input.semester !== undefined) changes.semester = input.semester;
  const code = normalizeCode(input.code);
  if (code !== undefined) changes.code = code;
  const description = normalizeDescription(input.description);
  if (description !== undefined) changes.description = description;

  const rows = await db
    .update(unit)
    .set(changes)
    .where(and(eq(unit.userId, userId), eq(unit.id, unitId)))
    .returning({ id: unit.id });

  if (rows.length === 0) return null;
  return getUnitSummaryForUser(userId, unitId);
}

export async function deleteUnitForUser(
  userId: string,
  unitId: string,
): Promise<boolean> {
  const rows = await db
    .delete(unit)
    .where(and(eq(unit.userId, userId), eq(unit.id, unitId)))
    .returning({ id: unit.id });
  return rows.length > 0;
}
