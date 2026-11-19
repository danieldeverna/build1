import { readFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { z } from "zod";
if (process.env.DEV_AUTH_BYPASS !== "true" || !["localhost", "127.0.0.1"].includes(new URL(process.env.APP_URL ?? "http://invalid").hostname)) throw new Error("Use the authenticated question-bank importer in Jarvis outside local preview.");
if (!process.argv[2]) throw new Error("Pass a private question-bank JSON path. Stop Jarvis before running this command.");
const source = JSON.parse(await readFile(process.argv[2], "utf8"));
const schema = z.array(z.object({
  key: z.string().min(1).max(240),
  category: z.string().min(1).max(240),
  number: z.number().int().positive(),
  prompt: z.string().min(1).max(20_000),
  answer: z.string().min(1).max(40_000),
  page: z.number().int().positive(),
  sourceUrl: z.string().default(""),
  resourceUrl: z.string().default(""),
  document: z.string().default("M&I 400"),
  verified: z.boolean().default(false)
})).max(1000);
const questions = schema.parse(Array.isArray(source) ? source : source.questions);
const client = new PGlite(path.join(process.cwd(), ".jarvis", "pglite"));
try {
  await migrate(drizzle(client), {
    migrationsFolder: path.join(process.cwd(), "drizzle")
  });
  await client.query("INSERT INTO users (id,email,name) VALUES ($1,$2,$3) ON CONFLICT (email) DO NOTHING", [randomUUID(), "local@jarvis.dev", "Daniel"]);
  const user = await client.query("SELECT id FROM users WHERE email=$1", ["local@jarvis.dev"]);
  let inserted = 0;
  await client.transaction(async tx => {
    for (const q of questions) {
      const result = await tx.query("INSERT INTO recruiting_questions (user_id,source_key,data) VALUES ($1,$2,$3::jsonb) ON CONFLICT (user_id,source_key) DO NOTHING RETURNING id", [user.rows[0].id, q.key, JSON.stringify(q)]);
      inserted += result.rows.length;
    }
  });
  console.log(`Imported ${inserted} private questions. Existing questions and reviews were preserved.`);
} finally {
  await client.close();
}
