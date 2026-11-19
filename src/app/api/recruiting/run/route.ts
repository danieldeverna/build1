import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { isLocalPreviewConfigured } from "@/lib/local-preview";
import { runScheduledRecruiting } from "@/jobs/recruiting";
export const runtime = "nodejs";
export async function POST(request: NextRequest) {
  let expected = process.env.RECRUITING_CRON_SECRET;
  if (!expected && isLocalPreviewConfigured() && ["localhost", "127.0.0.1"].includes(request.nextUrl.hostname)) try {
    expected = (await readFile(path.join(process.cwd(), ".jarvis", "scheduler-token"), "utf8")).trim();
  } catch {}
  const actual = request.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
  if (!expected || actual.length !== expected.length || !timingSafeEqual(Buffer.from(actual), Buffer.from(expected))) return NextResponse.json({
    error: "Unauthorized"
  }, {
    status: 401
  });
  return NextResponse.json({
    results: await runScheduledRecruiting()
  });
}
