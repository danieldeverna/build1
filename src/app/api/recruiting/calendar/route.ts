import { NextResponse } from "next/server";
import { getCurrentViewer } from "@/lib/auth";
import { recruitingSnapshot } from "@/data/recruiting";
export async function GET() {
  if (!(await getCurrentViewer())) return NextResponse.json({
    error: "Unauthorized"
  }, {
    status: 401
  });
  try {
    const s = await recruitingSnapshot();
    return NextResponse.json({
      events: s.calls.filter(c => c.stage !== "Canceled").map(c => ({
        id: `recruiting:${c.id}`,
        title: c.title,
        start: c.startsAt,
        end: c.endsAt,
        allDay: false,
        source: "jarvis",
        color: "amber",
        location: c.location,
        notes: `Recruiting: /recruiting/calls#${c.id}\n${c.notes}`,
        canEdit: false,
        canDelete: false,
        linkedEventId: c.eventId
      }))
    }, {
      headers: {
        "Cache-Control": "private, no-store"
      }
    });
  } catch {
    return NextResponse.json({
      error: "Recruiting calendar unavailable"
    }, {
      status: 503
    });
  }
}
