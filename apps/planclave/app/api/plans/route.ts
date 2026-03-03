import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { desc, eq, sql } from "drizzle-orm";
import * as schema from "@/lib/db/schema";
import { getIdentity } from "@/lib/auth";

export async function GET() {
  const db = getDb();
  const allPlans = db
    .select()
    .from(schema.plans)
    .orderBy(desc(schema.plans.updatedAt))
    .all();

  const enriched = allPlans.map((plan) => {
    const latestVersion = db
      .select({ version: schema.planVersions.version })
      .from(schema.planVersions)
      .where(eq(schema.planVersions.planId, plan.id))
      .orderBy(desc(schema.planVersions.version))
      .limit(1)
      .get();

    const openThreads = db
      .select({ count: sql<number>`count(*)` })
      .from(schema.blockThreads)
      .where(
        sql`${schema.blockThreads.planId} = ${plan.id} AND ${schema.blockThreads.status} = 'open'`
      )
      .get();

    return {
      ...plan,
      latestVersion: latestVersion?.version ?? null,
      openThreadCount: openThreads?.count ?? 0,
    };
  });

  return NextResponse.json(enriched);
}

export async function POST(request: NextRequest) {
  const identity = await getIdentity();
  if (!identity) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const { id, title, content, projectName, planFilename } = body;

  if (!id || !title || !content) {
    return NextResponse.json(
      { error: "id, title, and content are required" },
      { status: 400 }
    );
  }

  const db = getDb();
  const now = new Date(new Date().getTime());

  db.insert(schema.plans)
    .values({
      id,
      title,
      projectName: projectName || "",
      planFilename: planFilename || "",
      createdByEmail: identity.email,
      createdByName: identity.name,
      createdAt: now,
      updatedAt: now,
    })
    .run();

  db.insert(schema.planVersions)
    .values({
      planId: id,
      version: 1,
      content,
      submittedByEmail: identity.email,
      submittedByName: identity.name,
      createdAt: now,
    })
    .run();

  const plan = db.select().from(schema.plans).where(
    eq(schema.plans.id, id)
  ).get();

  return NextResponse.json(plan, { status: 201 });
}
