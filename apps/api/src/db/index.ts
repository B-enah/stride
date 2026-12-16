import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as authSchema from "./auth-schema";
import * as appSchema from "./schema";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL environment variable is not set");
}

export const schema = {
  ...authSchema,
  ...appSchema,
};

export const client = postgres(databaseUrl);
export const db = drizzle(client, { schema });

export async function checkDbConnection(): Promise<void> {
  await db.execute(sql`select 1`);
}
