import { randomUUID } from "node:crypto";
import type {
  TopicCreateInput,
  TopicResponse,
  TopicStatus,
  TopicUpdateInput,
} from "@stride/types";
import { and, eq, max } from "drizzle-orm";
import { db } from "../db";
import { topic, unit } from "../db/schema";

const topicColumns = {
  id: topic.id,
  unitId: topic.unitId,
  title: topic.title,
  status: topic.status,
  position: topic.position,
  completedAt: topic.completedAt,
  createdAt: topic.createdAt,
  updatedAt: topic.updatedAt,
};

type TopicRow = {
  id: string;
  unitId: string;
  title: string;
  status: TopicStatus;
  position: number;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

function toTopicResponse(row: TopicRow): TopicResponse {
  return {
    id: row.id,
    unitId: row.unitId,
    title: row.title,
    status: row.status,
    position: row.position,
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function createTopicForUser(
  userId: string,
  unitId: string,
  input: TopicCreateInput,
): Promise<TopicResponse | null> {
  return db.transaction(async (tx) => {
    // Lock the user-owned unit row so concurrent creates get distinct positions.
    const ownedUnits = await tx
      .select({ id: unit.id })
      .from(unit)
      .where(and(eq(unit.userId, userId), eq(unit.id, unitId)))
      .for("update");

    if (ownedUnits.length === 0) return null;

    const maxRows = await tx
      .select({ maxPosition: max(topic.position) })
      .from(topic)
      .where(and(eq(topic.userId, userId), eq(topic.unitId, unitId)));

    const nextPosition = (maxRows[0]?.maxPosition ?? 0) + 1;
    const now = new Date();

    const rows = await tx
      .insert(topic)
      .values({
        id: randomUUID(),
        userId,
        unitId,
        title: input.title,
        status: "not_started",
        position: nextPosition,
        completedAt: null,
        createdAt: now,
        updatedAt: now,
      })
      .returning(topicColumns);

    const row = rows[0];
    if (!row) {
      throw new Error("Topic insert returned no row");
    }
    return toTopicResponse(row);
  });
}

export async function updateTopicForUser(
  userId: string,
  topicId: string,
  input: TopicUpdateInput,
): Promise<TopicResponse | null> {
  const existingRows = await db
    .select(topicColumns)
    .from(topic)
    .where(and(eq(topic.userId, userId), eq(topic.id, topicId)))
    .limit(1);

  const existing = existingRows[0];
  if (!existing) return null;

  const newStatus: TopicStatus = input.status ?? existing.status;
  const newTitle = input.title ?? existing.title;

  let completedAt: Date | null;
  if (newStatus !== "completed") {
    completedAt = null;
  } else if (existing.status === "completed") {
    // Already completed: keep the original completedAt.
    completedAt = existing.completedAt;
  } else {
    completedAt = new Date();
  }

  const completedAtUnchanged =
    (completedAt === null && existing.completedAt === null) ||
    (completedAt !== null &&
      existing.completedAt !== null &&
      completedAt.getTime() === existing.completedAt.getTime());

  // Setting the same title and status on an already completed topic changes nothing.
  if (
    newTitle === existing.title &&
    newStatus === existing.status &&
    completedAtUnchanged
  ) {
    return toTopicResponse(existing);
  }

  const rows = await db
    .update(topic)
    .set({
      title: newTitle,
      status: newStatus,
      completedAt,
      updatedAt: new Date(),
    })
    .where(and(eq(topic.userId, userId), eq(topic.id, topicId)))
    .returning(topicColumns);

  const row = rows[0];
  if (!row) return null;
  return toTopicResponse(row);
}

export async function deleteTopicForUser(
  userId: string,
  topicId: string,
): Promise<boolean> {
  const rows = await db
    .delete(topic)
    .where(and(eq(topic.userId, userId), eq(topic.id, topicId)))
    .returning({ id: topic.id });
  return rows.length > 0;
}
