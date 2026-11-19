import { randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
const origin = process.env.APP_URL || "http://localhost:3000";
const url = new URL(origin);
let token = process.env.RECRUITING_CRON_SECRET;
if (!token) {
  if (!["localhost", "127.0.0.1"].includes(url.hostname)) throw new Error("Set RECRUITING_CRON_SECRET for a hosted scheduler.");
  const dir = path.join(process.cwd(), ".jarvis");
  await mkdir(dir, {
    recursive: true
  });
  const file = path.join(dir, "scheduler-token");
  try {
    token = (await readFile(file, "utf8")).trim();
  } catch {
    token = randomBytes(32).toString("hex");
    await writeFile(file, token, {
      mode: 0o600,
      flag: "wx"
    });
  }
}
let running = false;
async function tick() {
  if (running) return;
  running = true;
  try {
    const response = await fetch(new URL("/api/recruiting/run", origin), {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`
      },
      signal: AbortSignal.timeout(240_000)
    });
    if (!response.ok) console.error(`Recruiting scheduler: HTTP ${response.status}`);else console.log(`Recruiting scheduler checked at ${new Date().toISOString()}`);
  } catch {
    console.error("Recruiting scheduler cannot reach Jarvis. It will retry in one minute.");
  } finally {
    running = false;
  }
}
console.log("Recruiting scheduler is running. Keep Jarvis running for daily checks.");
await tick();
setInterval(() => void tick(), 60_000);
