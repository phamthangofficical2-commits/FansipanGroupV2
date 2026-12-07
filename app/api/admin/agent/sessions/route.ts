import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/auth";
import { createAgentSession, listAgentSessions } from "@/lib/agent/sessions";

export const runtime = "nodejs";

export async function GET() {
  if (!(await isAdmin())) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const sessions = await listAgentSessions();
  return NextResponse.json({ ok: true, sessions });
}

export async function POST(request: Request) {
  if (!(await isAdmin())) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  let body: { title?: string; model?: string } = {};
  try {
    body = (await request.json()) as { title?: string; model?: string };
  } catch {
    // Allow empty body.
  }
  const session = await createAgentSession(body);
  return NextResponse.json({ ok: true, session });
}
