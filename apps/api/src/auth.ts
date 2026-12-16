import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "./db";
import * as authSchema from "./db/auth-schema";

const secret = process.env.BETTER_AUTH_SECRET;
if (!secret) {
  throw new Error("BETTER_AUTH_SECRET environment variable is not set");
}

const baseURL = process.env.BETTER_AUTH_URL || "http://localhost:4000";
const webOrigin = process.env.WEB_ORIGIN || "http://localhost:3000";

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: authSchema,
  }),
  secret,
  baseURL,
  trustedOrigins: [webOrigin],
  emailAndPassword: {
    enabled: true,
  },
});

