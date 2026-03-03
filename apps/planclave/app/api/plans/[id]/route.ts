import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { eq, desc } from "drizzle-orm";
import * as schema from "@/lib/db/schema";
import { getIdentity } from "@/lib/auth";
import { PLAN_STATUSES } from "@/lib/types";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const db = getDb();

  const plan = db.select().from(schema.plans).where(eq(schema.plans.id, id)).get();
  if (!plan) {
    return NextResponse.json({ error: "Plan not found" }, { status: 404 });
  }

  const latestVersion = db
    .select()
    .from(schema.planVersions)
    .where(eq(schema.planVersions.planId, id))
    .orderBy(desc(schema.planVersions.version))
    .get();

  return NextResponse.json({
    ...plan,
    latestVersion: latestVersion?.version ?? 0,
  });
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const identity = await getIdentity();
  if (!identity) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const { title, status } = body;

  if (!title && !status) {
    return NextResponse.json(
      { error: "title or status is required" },
      { status: 400 }
    );
  }

  if (status && !PLAN_STATUSES.includes(status)) {
    return NextResponse.json(
      { error: `status must be one of: ${PLAN_STATUSES.join(", ")}` },
      { status: 400 }
    );
  }

  const db = getDb();

  const plan = db.select().from(schema.plans).where(eq(schema.plans.id, id)).get();
  if (!plan) {
    return NextResponse.json({ error: "Plan not found" }, { status: 404 });
  }

  const updates: Record<string, unknown> = { updatedAt: new Date() };
  if (title) updates.title = title;
  if (status) updates.status = status;

  db.update(schema.plans)
    .set(updates)
    .where(eq(schema.plans.id, id))
    .run();

  const updated = db.select().from(schema.plans).where(eq(schema.plans.id, id)).get();
  return NextResponse.json(updated);
}
