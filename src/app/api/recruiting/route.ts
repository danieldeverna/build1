import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentViewer } from "@/lib/auth";
import { isTrustedMutationRequest } from "@/lib/request-security";
import { commitImport, importQuestions, linkWorkTask, recruitingSnapshot, recruitingUser, recordReview, saveApplication, saveCall, saveContact, saveDraft, saveFirm, saveQuestion, saveRecruitingSettings, stageImport } from "@/data/recruiting";
import { previewWorkbook } from "@/domain/recruiting-import";
import { disableRecruitingMail, enableRecruitingMail, runRecruitingChecks, runRecruitingForUser } from "@/jobs/recruiting";
import { localDateKey } from "@/domain/recruiting";
export const runtime = "nodejs";
export async function GET() {
  if (!(await getCurrentViewer())) return NextResponse.json({
    error: "Sign in to continue."
  }, {
    status: 401
  });
  try {
    return NextResponse.json(await recruitingSnapshot(), {
      headers: {
        "Cache-Control": "private, no-store"
      }
    });
  } catch {
    return NextResponse.json({
      error: "Recruiting data is unavailable. Please retry."
    }, {
      status: 503
    });
  }
}
export async function POST(request: NextRequest) {
  if (!isTrustedMutationRequest(request)) return NextResponse.json({
    error: "Untrusted request origin."
  }, {
    status: 403
  });
  if (!(await getCurrentViewer())) return NextResponse.json({
    error: "Sign in to continue."
  }, {
    status: 401
  });
  try {
    let result: unknown = null;
    if (request.headers.get("content-type")?.includes("multipart/form-data")) {
      if (Number(request.headers.get("content-length") ?? 0) > 16_000_000) throw new Error("Workbook must be under 15 MB.");
      const form = await request.formData();
      const file = form.get("file");
      if (!(file instanceof File) || file.size > 15_000_000) throw new Error("Choose a workbook under 15 MB.");
      const source = Buffer.from(await file.arrayBuffer());
      const preview = previewWorkbook(file.name, source);
      const batch = await stageImport(preview, undefined, source.toString("base64"));
      result = {
        ...preview,
        ...batch
      };
    } else {
      const text = await request.text();
      if (text.length > 10_000_000) throw new Error("That request is too large.");
      const body = z.object({
        action: z.string(),
        id: z.uuid().optional(),
        data: z.unknown().optional()
      }).parse(JSON.parse(text));
      switch (body.action) {
        case "firm":
          result = await saveFirm(body.data, body.id);
          break;
        case "contact":
          result = await saveContact(body.data, body.id);
          break;
        case "application":
          result = await saveApplication(body.data, body.id);
          break;
        case "call":
          result = await saveCall(body.data, body.id);
          break;
        case "draft":
          result = await saveDraft(body.data);
          break;
        case "settings":
          result = await saveRecruitingSettings(body.data);
          break;
        case "import":
          if (!body.id) throw new Error("Import preview is missing.");
          result = await commitImport(body.id, body.data);
          break;
        case "questions":
          result = await importQuestions(body.data);
          break;
        case "question":
          if (!body.id) throw new Error("Question is missing.");
          result = await saveQuestion(body.id, body.data);
          break;
        case "review":
          {
            const v = z.object({
              questionId: z.uuid(),
              assessment: z.enum(["Again", "Learning", "Confident"])
            }).parse(body.data);
            result = await recordReview(v.questionId, v.assessment);
            break;
          }
        case "task":
          {
            const v = z.object({
              key: z.string().max(240),
              title: z.string().min(1).max(160),
              date: z.union([z.literal(""), z.iso.date()]),
              href: z.string().startsWith("/recruiting").max(300)
            }).parse(body.data);
            result = await linkWorkTask(v.key, v.title, v.date, v.href);
            break;
          }
        case "enable-mail":
          result = await enableRecruitingMail();
          break;
        case "disable-mail":
          result = await disableRecruitingMail();
          break;
        case "run":
          result = await runRecruitingChecks();
          break;
        case "daily":
          {
            const s = await recruitingSnapshot();
            const hour = Number(new Intl.DateTimeFormat("en-US", {
              timeZone: "America/New_York",
              hour: "numeric",
              hourCycle: "h23"
            }).format(new Date()));
            if (s.settings.dailyEnabled && hour >= s.settings.dailyHour) {
              const {
                userId
              } = await recruitingUser();
              result = await runRecruitingForUser(userId);
            } else result = {
              message: `Next automatic check: ${localDateKey()} after ${s.settings.dailyHour}:00 Eastern.`
            };
            break;
          }
        default:
          throw new Error("Unknown recruiting action.");
      }
    }
    for (const path of ["/recruiting", "/morning-brief", "/dashboard", "/work"]) revalidatePath(path, "layout");
    return NextResponse.json({
      ok: true,
      result
    });
  } catch (error) {
    if (error instanceof z.ZodError) return NextResponse.json({
      error: error.issues.map(i => `${i.path.join(".")}: ${i.message}`).slice(0, 4).join(". ")
    }, {
      status: 400
    });
    const message = error instanceof Error ? error.message : "Could not save that change.";
    const safe = /duplicate key/i.test(message) ? "A matching record already exists. Edit that record instead." : /Failed query|query:|postgres|PGlite|syntax error|violates|constraint/i.test(message) ? "Jarvis could not save that change. Please retry." : message;
    return NextResponse.json({
      error: safe.slice(0, 1000)
    }, {
      status: 400
    });
  }
}
