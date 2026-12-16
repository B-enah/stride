import { TOPIC_STATUSES } from "@stride/types";
import { relations, sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { user } from "./auth-schema";

const topicStatusSqlList = sql.raw(
  TOPIC_STATUSES.map((status) => `'${status}'`).join(", "),
);

export const unit = pgTable(
  "unit",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    code: text("code"),
    description: text("description"),
    year: integer("year").notNull(),
    semester: integer("semester").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("unit_user_year_semester_idx").on(
      table.userId,
      table.year,
      table.semester,
    ),
    check(
      "unit_title_length_check",
      sql`char_length(btrim(${table.title})) >= 1 AND char_length(btrim(${table.title})) <= 200`,
    ),
    check(
      "unit_code_length_check",
      sql`${table.code} IS NULL OR char_length(${table.code}) <= 32`,
    ),
    check(
      "unit_description_length_check",
      sql`${table.description} IS NULL OR char_length(${table.description}) <= 2000`,
    ),
    check("unit_year_check", sql`${table.year} >= 1 AND ${table.year} <= 10`),
    check("unit_semester_check", sql`${table.semester} IN (1, 2)`),
  ],
);

export const topic = pgTable(
  "topic",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    unitId: text("unit_id")
      .notNull()
      .references(() => unit.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    status: text("status", { enum: TOPIC_STATUSES })
      .default(TOPIC_STATUSES[0])
      .notNull(),
    position: integer("position").notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("topic_unit_position_idx").on(table.unitId, table.position),
    index("topic_user_id_idx").on(table.userId),
    check(
      "topic_title_length_check",
      sql`char_length(btrim(${table.title})) >= 1 AND char_length(btrim(${table.title})) <= 200`,
    ),
    check("topic_status_check", sql`${table.status} IN (${topicStatusSqlList})`),
    check("topic_position_check", sql`${table.position} >= 1`),
    check(
      "topic_completed_at_check",
      sql`${table.status} = 'completed' OR ${table.completedAt} IS NULL`,
    ),
  ],
);

export const settings = pgTable(
  "settings",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .unique()
      .references(() => user.id, { onDelete: "cascade" }),
    currentYear: integer("current_year").notNull(),
    currentSemester: integer("current_semester").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    check("settings_current_year_check", sql`${table.currentYear} >= 1`),
    check(
      "settings_current_semester_check",
      sql`${table.currentSemester} IN (1, 2)`,
    ),
  ],
);

export const unitRelations = relations(unit, ({ one, many }) => ({
  user: one(user, {
    fields: [unit.userId],
    references: [user.id],
  }),
  topics: many(topic),
}));

export const topicRelations = relations(topic, ({ one }) => ({
  user: one(user, {
    fields: [topic.userId],
    references: [user.id],
  }),
  unit: one(unit, {
    fields: [topic.unitId],
    references: [unit.id],
  }),
}));

export const settingsRelations = relations(settings, ({ one }) => ({
  user: one(user, {
    fields: [settings.userId],
    references: [user.id],
  }),
}));
