import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { recruitingUser } from "@/data/recruiting";
import { recruitingImports } from "@/db/schema";
export async function GET(_request: Request, {
  params
}: {
  params: Promise<{
    id: string;
  }>;
}) {
  try {
    const {
      id
    } = await params;
    z.uuid().parse(id);
    const {
      db,
      userId
    } = await recruitingUser();
    const [row] = await db.select().from(recruitingImports).where(and(eq(recruitingImports.id, id), eq(recruitingImports.userId, userId)));
    const source = (row?.raw as {
      sourceArchive?: string;
    } | undefined)?.sourceArchive;
    if (!row || !source) return NextResponse.json({
      error: "Source file unavailable"
    }, {
      status: 404
    });
    return new NextResponse(new Uint8Array(Buffer.from(source, "base64")), {
      headers: {
        "Content-Type": row.name.endsWith(".csv") ? "text/csv" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${row.name.replace(/[^a-zA-Z0-9._-]/g, "_")}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff"
      }
    });
  } catch {
    return NextResponse.json({
      error: "Source file unavailable"
    }, {
      status: 404
    });
  }
}
