import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { eq } from "drizzle-orm";
import * as schema from "@/lib/db/schema";
import { getIdentity } from "@/lib/auth";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ tid: string }> }
) {
  const { tid } = await params;
  const identity = await getIdentity();
  if (!identity) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const { status, decision, instruction } = body;

  if (!status || !["open", "resolved"].includes(status)) {
    return NextResponse.json(
      { error: "status must be 'open' or 'resolved'" },
      { status: 400 }
    );
  }

  if (decision !== undefined && !["accept", "reject"].includes(decision)) {
    return NextResponse.json(
      { error: "decision must be 'accept' or 'reject'" },
      { status: 400 }
    );
  }

  const db = getDb();

  const thread = db
    .select()
    .from(schema.blockThreads)
    .where(eq(schema.blockThreads.id, tid))
    .get();

  if (!thread) {
    return NextResponse.json({ error: "Thread not found" }, { status: 404 });
  }

  if (status === "resolved") {
    db.update(schema.blockThreads)
      .set({
        status,
        decision: decision ?? null,
        instruction: instruction ?? null,
        resolvedByEmail: identity.email,
        resolvedByName: identity.name,
      })
      .where(eq(schema.blockThreads.id, tid))
      .run();
  } else {
    // Reopen: reset all resolution fields
    db.update(schema.blockThreads)
      .set({
        status,
        decision: null,
        instruction: null,
        resolvedByEmail: null,
        resolvedByName: null,
      })
      .where(eq(schema.blockThreads.id, tid))
      .run();
  }

  const updated = db
    .select()
    .from(schema.blockThreads)
    .where(eq(schema.blockThreads.id, tid))
    .get();

  return NextResponse.json(updated);
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ tid: string }> }
) {
  const { tid } = await params;
  const db = getDb();

  const thread = db
    .select()
    .from(schema.blockThreads)
    .where(eq(schema.blockThreads.id, tid))
    .get();

  if (!thread) {
    return NextResponse.json({ error: "Thread not found" }, { status: 404 });
  }

  // Comments will be cascade-deleted due to foreign key
  db.delete(schema.blockThreads)
    .where(eq(schema.blockThreads.id, tid))
    .run();

  return NextResponse.json({ ok: true });
}
