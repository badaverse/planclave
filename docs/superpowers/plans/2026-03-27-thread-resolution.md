# Thread Resolution Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add accept/reject decisions and modification instructions to thread resolution, consumed by web UI and CLI plugin.

**Architecture:** Extend existing `blockThreads` table with 4 nullable columns (decision, instruction, resolvedByEmail, resolvedByName). Modify the PATCH endpoint to accept and validate these fields. Update BlockThread UI to show an inline resolve form and decision-aware badges. Update the export endpoint to include resolution data for CLI consumption.

**Tech Stack:** Next.js 15, Drizzle ORM + SQLite, shadcn/ui (Radix + Tailwind), TypeScript

**Spec:** `docs/superpowers/specs/2026-03-25-thread-resolution-design.md`

---

## File Structure

| File | Action | Responsibility |
|------|--------|----------------|
| `apps/planclave/lib/db/schema.ts` | Modify | Add 4 columns to blockThreads |
| `apps/planclave/lib/db/index.ts` | Modify | Add ALTER TABLE migration statements |
| `apps/planclave/app/api/threads/[tid]/route.ts` | Modify | Extend PATCH with decision/instruction, add auth |
| `apps/planclave/components/BlockThread.tsx` | Modify | Inline resolve form, decision badges, instruction display |
| `apps/planclave/app/plans/[id]/page.tsx` | Modify | Update handleResolve signature, pass new fields |
| `apps/planclave/app/api/plans/[id]/export/route.ts` | Modify | Include decision/instruction in export output |

---

### Task 1: Database Schema & Migration

**Files:**
- Modify: `apps/planclave/lib/db/schema.ts:44-59`
- Modify: `apps/planclave/lib/db/index.ts:97-109`

- [ ] **Step 1: Add columns to Drizzle schema**

In `schema.ts`, add 4 columns to the `blockThreads` table definition after the `status` column (around line 52):

```typescript
decision: text("decision"),           // "accept" | "reject" | null
instruction: text("instruction"),     // free-text modification instruction
resolvedByEmail: text("resolved_by_email"),
resolvedByName: text("resolved_by_name"),
```

- [ ] **Step 2: Add ALTER TABLE migration**

In `index.ts`, inside `runMigrations()`, add after the existing ALTER TABLE block (after line 109):

```typescript
const alterBlockThreadsResolution = [
  `ALTER TABLE block_threads ADD COLUMN decision TEXT`,
  `ALTER TABLE block_threads ADD COLUMN instruction TEXT`,
  `ALTER TABLE block_threads ADD COLUMN resolved_by_email TEXT`,
  `ALTER TABLE block_threads ADD COLUMN resolved_by_name TEXT`,
];
for (const sql of alterBlockThreadsResolution) {
  try { sqlite.exec(sql); } catch {}
}
```

- [ ] **Step 3: Verify migration runs**

Run: `cd apps/planclave && npm run dev`

Start the dev server briefly and verify no migration errors in console. Stop the server.

- [ ] **Step 4: Commit**

```
git add apps/planclave/lib/db/schema.ts apps/planclave/lib/db/index.ts
git commit -m "feat: add decision/instruction columns to blockThreads schema"
```

---

### Task 2: PATCH API Endpoint

**Files:**
- Modify: `apps/planclave/app/api/threads/[tid]/route.ts:6-45`

- [ ] **Step 1: Add auth import and identity check**

Add import at top of file:

```typescript
import { getIdentity } from "@/lib/auth";
```

Inside the PATCH handler, after `const { tid } = await params;`, add auth check:

```typescript
const identity = await getIdentity();
if (!identity) {
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}
```

- [ ] **Step 2: Extend request body parsing and validation**

Replace the existing body parsing (line 12) and validation (line 14) with:

```typescript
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
```

- [ ] **Step 3: Update the SET clause**

Replace the `.set({ status })` call (line 34) with conditional logic:

```typescript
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
```

- [ ] **Step 4: Manual test with curl**

Test resolve with accept:
```
curl -X PATCH http://localhost:4002/api/threads/<thread-id> \
  -H "Content-Type: application/json" \
  -H "X-Planclave-Email: test@test.com" \
  -H "X-Planclave-Name: Tester" \
  -d '{"status":"resolved","decision":"accept","instruction":"try-catch로 변경"}'
```

Test reopen:
```
curl -X PATCH http://localhost:4002/api/threads/<thread-id> \
  -H "Content-Type: application/json" \
  -H "X-Planclave-Email: test@test.com" \
  -H "X-Planclave-Name: Tester" \
  -d '{"status":"open"}'
```

Test invalid decision returns 400:
```
curl -X PATCH http://localhost:4002/api/threads/<thread-id> \
  -H "Content-Type: application/json" \
  -H "X-Planclave-Email: test@test.com" \
  -H "X-Planclave-Name: Tester" \
  -d '{"status":"resolved","decision":"maybe"}'
```

- [ ] **Step 5: Commit**

```
git add apps/planclave/app/api/threads/[tid]/route.ts
git commit -m "feat: extend PATCH threads endpoint with decision, instruction, and auth"
```

---

### Task 3: BlockThread UI — Inline Resolve Form

**Files:**
- Modify: `apps/planclave/components/BlockThread.tsx`

- [ ] **Step 1: Update props interface**

Change `onResolve` prop signature (line 29):

```typescript
onResolve: (threadId: string, decision?: "accept" | "reject", instruction?: string) => void;
```

- [ ] **Step 2: Add resolve form state**

Inside the `BlockThread` component, add state after existing state declarations:

```typescript
const [showResolveForm, setShowResolveForm] = useState(false);
const [resolveDecision, setResolveDecision] = useState<"accept" | "reject" | null>(null);
const [resolveInstruction, setResolveInstruction] = useState("");
```

- [ ] **Step 3: Add resolve form submission handler**

```typescript
function handleResolveSubmit() {
  onResolve(
    thread.id,
    resolveDecision ?? undefined,
    resolveInstruction.trim() || undefined
  );
  setShowResolveForm(false);
  setResolveDecision(null);
  setResolveInstruction("");
}

function handleResolveCancel() {
  setShowResolveForm(false);
  setResolveDecision(null);
  setResolveInstruction("");
}
```

- [ ] **Step 4: Replace Resolve button with form trigger**

Replace the Resolve button (around line 213-221) — instead of calling `onResolve(thread.id)` directly, toggle the form:

```typescript
{isOpen ? (
  <Button
    variant="outline"
    size="xs"
    className="border-border/60 hover:border-primary/50 hover:text-primary"
    onClick={() => setShowResolveForm(!showResolveForm)}
  >
    Resolve
  </Button>
) : (
  // Reopen button stays the same
)}
```

- [ ] **Step 5: Add inline resolve form UI**

Insert the resolve form right before the action buttons row. This form shows only when `showResolveForm && isOpen`:

```tsx
{showResolveForm && isOpen && (
  <div className="border-t border-border/40 pt-3 mt-2 space-y-3">
    {/* Accept / Reject toggles */}
    <div className="flex items-center gap-2">
      <span className="text-xs text-muted-foreground">Decision:</span>
      <Button
        variant={resolveDecision === "accept" ? "default" : "outline"}
        size="xs"
        className={cn(
          resolveDecision === "accept"
            ? "bg-emerald-600 hover:bg-emerald-700 text-white"
            : "border-border/60 hover:border-emerald-500/50 hover:text-emerald-500"
        )}
        onClick={() => setResolveDecision(resolveDecision === "accept" ? null : "accept")}
      >
        Accept
      </Button>
      <Button
        variant={resolveDecision === "reject" ? "default" : "outline"}
        size="xs"
        className={cn(
          resolveDecision === "reject"
            ? "bg-rose-600 hover:bg-rose-700 text-white"
            : "border-border/60 hover:border-rose-500/50 hover:text-rose-500"
        )}
        onClick={() => setResolveDecision(resolveDecision === "reject" ? null : "reject")}
      >
        Reject
      </Button>
    </div>

    {/* Instruction textarea */}
    <Textarea
      value={resolveInstruction}
      onChange={(e) => setResolveInstruction(e.target.value)}
      placeholder="수정 지시사항을 입력하세요"
      className="min-h-[60px] text-sm bg-background/50 border-border/60 focus:border-primary/50"
      rows={2}
    />

    {/* Confirm / Cancel */}
    <div className="flex items-center gap-2">
      <Button
        size="xs"
        className="bg-primary text-primary-foreground hover:bg-primary/90"
        onClick={handleResolveSubmit}
      >
        Confirm
      </Button>
      <Button
        variant="outline"
        size="xs"
        className="border-border/60"
        onClick={handleResolveCancel}
      >
        Cancel
      </Button>
    </div>
  </div>
)}
```

Ensure `Textarea` is imported from `@/components/ui/textarea`.

- [ ] **Step 6: Update status badge to reflect decision**

Replace the status badge rendering (around line 138-148) with decision-aware badges:

```tsx
{thread.status === "open" ? (
  <Badge
    variant="outline"
    className="ml-auto text-[10px] font-medium border-primary/50 text-primary"
  >
    open
  </Badge>
) : (
  <Badge
    variant="outline"
    className={cn(
      "ml-auto text-[10px] font-medium",
      thread.decision === "accept"
        ? "border-emerald-500/50 text-emerald-500"
        : thread.decision === "reject"
          ? "border-rose-500/50 text-rose-500"
          : "border-emerald-500/50 text-emerald-500"
    )}
  >
    {thread.decision === "accept"
      ? "accepted"
      : thread.decision === "reject"
        ? "rejected"
        : "resolved"}
  </Badge>
)}
```

- [ ] **Step 7: Update left border color**

Update the container's left border class to reflect decision:

```typescript
const borderColor = thread.status === "open"
  ? "border-l-primary/70"
  : thread.decision === "reject"
    ? "border-l-rose-500/70"
    : "border-l-emerald-500/70";
```

- [ ] **Step 8: Add instruction display for resolved threads**

After the status badge area, for resolved threads with an instruction, add a collapsible instruction section:

```tsx
{thread.status === "resolved" && (thread.instruction || thread.resolvedByName) && (
  <div className="mt-2 space-y-1">
    {thread.resolvedByName && (
      <p className="text-[11px] text-muted-foreground">
        resolved by {thread.resolvedByName}
      </p>
    )}
    {thread.instruction && (
      <details className="group">
        <summary className="text-[11px] text-muted-foreground cursor-pointer hover:text-foreground/80">
          Instruction
        </summary>
        <p className="mt-1 text-xs text-foreground/80 bg-background/50 rounded px-2 py-1.5 border border-border/40">
          {thread.instruction}
        </p>
      </details>
    )}
  </div>
)}
```

- [ ] **Step 9: Update the Thread type in BlockThread.tsx**

The `Thread` interface is defined locally in `BlockThread.tsx` (lines 16-24). Add the 4 new fields:

```typescript
interface Thread {
  id: string;
  planId: string;
  version: number;
  blockId: string;
  startLine: number;
  endLine: number;
  authorEmail: string;
  authorName: string;
  status: "open" | "resolved";
  createdAt: string;
  decision?: "accept" | "reject" | null;
  instruction?: string | null;
  resolvedByEmail?: string | null;
  resolvedByName?: string | null;
}
```

- [ ] **Step 10: Commit**

```
git add apps/planclave/components/BlockThread.tsx
git commit -m "feat: add inline resolve form with accept/reject and instruction to BlockThread"
```

---

### Task 4: Plan Detail Page — Wire Up New Resolve Signature

**Files:**
- Modify: `apps/planclave/app/plans/[id]/page.tsx:15-31,179-189`

- [ ] **Step 1: Update the Thread interface in page.tsx**

The `Thread` interface is also defined locally in `page.tsx` (lines 15-31). Add the same 4 new fields:

```typescript
decision?: "accept" | "reject" | null;
instruction?: string | null;
resolvedByEmail?: string | null;
resolvedByName?: string | null;
```

- [ ] **Step 2: Update handleResolve function**

Replace the existing `handleResolve` (lines 179-189) with:

```typescript
async function handleResolve(
  threadId: string,
  decision?: "accept" | "reject",
  instruction?: string
) {
  await fetch(`/api/threads/${threadId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      status: "resolved",
      ...(decision && { decision }),
      ...(instruction && { instruction }),
    }),
  });
  const res = await fetch(
    `/api/plans/${planId}/threads?version=${currentVersion}`
  );
  if (res.ok) setThreads(await res.json());
}
```

- [ ] **Step 3: Verify type compatibility**

The `onResolve` prop passed to `<BlockThread>` (line 412) should match the new signature without changes since the prop reference `handleResolve` now accepts the optional params. `handleReopen` also needs no changes — it sends `{ status: "open" }` and the API handles resetting resolution fields.

- [ ] **Step 4: Manual test in browser**

1. Open a plan with threads at `http://localhost:4002/plans/<id>`
2. Click "Resolve" on an open thread — verify inline form appears
3. Select "Accept", type an instruction, click "Confirm" — verify thread shows "accepted" badge with instruction
4. Click "Reopen" — verify thread reopens, badge goes back to "open"
5. Resolve with "Reject" and no instruction — verify "rejected" badge in rose color
6. Resolve with no decision — verify "resolved" badge (backward compatible)

- [ ] **Step 5: Commit**

```
git add apps/planclave/app/plans/[id]/page.tsx
git commit -m "feat: wire up resolve form with decision and instruction in plan detail page"
```

---

### Task 5: Export Endpoint — Include Resolution Data

**Files:**
- Modify: `apps/planclave/app/api/plans/[id]/export/route.ts:55-88,92-106`

**Note:** The CLI plugin (`packages/plugin/src/index.ts`) needs no changes — it calls `importPlan()` which fetches from this export endpoint and prints the raw text. All formatting changes happen server-side here.

- [ ] **Step 1: Update thread section formatting**

In the export endpoint, update the thread formatting loop (lines 61-89). For each thread, replace the `[${thread.status}]` label in the section header with a decision-aware label, and append resolvedBy/instruction lines:

```typescript
const decisionLabel = thread.decision === "accept"
  ? "Accepted"
  : thread.decision === "reject"
    ? "Rejected"
    : "Resolved";

let section = `### [${decisionLabel}] L${thread.startLine}-L${thread.endLine}: "${blockSnippet}"\n`;

const firstComment = comments[0];
section += `\n**${firstComment.authorName}**: ${firstComment.content}`;

if (thread.resolvedByName) {
  section += `\n- Resolved by: ${thread.resolvedByName}`;
}

if (thread.instruction) {
  section += `\n- Instruction: ${thread.instruction}`;
}
```

- [ ] **Step 2: Update summary section**

Replace the existing summary line at line 105 (`${openThreads.length}개 미해결, ${resolvedThreads.length}개 해결됨.`) with decision-aware counts:

```typescript
const acceptedThreads = resolvedThreads.filter((t) => t.decision === "accept");
const rejectedThreads = resolvedThreads.filter((t) => t.decision === "reject");
const otherResolved = resolvedThreads.length - acceptedThreads.length - rejectedThreads.length;

// Summary line:
`${openThreads.length}개 미해결, ${acceptedThreads.length}개 수락, ${rejectedThreads.length}개 거부, ${otherResolved}개 해결됨(결정 없음).`
```

- [ ] **Step 3: Manual test**

```
curl http://localhost:4002/api/plans/<plan-id>/export \
  -H "X-Planclave-Email: test@test.com" \
  -H "X-Planclave-Name: Tester"
```

Verify output includes [Accepted], [Rejected] labels, instructions, and resolved-by info.

- [ ] **Step 4: Commit**

```
git add apps/planclave/app/api/plans/[id]/export/route.ts
git commit -m "feat: include resolution decision and instruction in plan export"
```

---

### Task 6: End-to-End Verification

- [ ] **Step 1: Full flow test**

1. Start dev server: `npm run dev`
2. Create or open a plan with review threads
3. Resolve a thread with Accept + instruction — verify badge, instruction display, border color
4. Resolve another with Reject — verify rose badge and border
5. Reopen a resolved thread — verify fields reset
6. Run `/planclave-import <plan-id>` from CLI — verify export includes resolution data
7. Check backward compatibility: existing resolved threads (no decision) show "resolved" badge

- [ ] **Step 2: Type check**

```
cd apps/planclave && npx tsc --noEmit
```

Fix any type errors.

- [ ] **Step 3: Final commit if any fixes**

```
git add -A
git commit -m "fix: address type errors and polish thread resolution feature"
```
