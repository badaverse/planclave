# Thread Resolution with Decision & Instruction

## Overview

When a plan author resolves a review thread, they can now choose to **accept** or **reject** the feedback and optionally write a **modification instruction**. This gives structure to the resolve action — instead of a simple open/closed toggle, each resolution carries a decision and actionable guidance.

The CLI plugin consumes this data read-only: resolved threads become modification instructions for Claude Code, and unresolved threads are surfaced for the author to decide on with AI assistance.

## Data Model

Add 4 nullable columns to the existing `blockThreads` table:

| Column | Type | Description |
|--------|------|-------------|
| `decision` | `text` (nullable) | `"accept"` \| `"reject"` \| `null` |
| `instruction` | `text` (nullable) | Free-text modification instruction |
| `resolvedByEmail` | `text` (nullable) | Email of the person who resolved |
| `resolvedByName` | `text` (nullable) | Display name of the person who resolved |

### State Combinations

| `status` | `decision` | Meaning |
|----------|-----------|---------|
| `open` | `null` | Open thread, no decision |
| `resolved` | `accept` | Accepted feedback, resolved |
| `resolved` | `reject` | Rejected feedback, resolved |
| `resolved` | `null` | Legacy resolve (backward compatible) |

### Reopen Behavior

When a thread is reopened (`status: "open"`), `decision`, `instruction`, `resolvedByEmail`, and `resolvedByName` are reset to `null`.

If `decision` or `instruction` are sent with `status: "open"`, they are ignored (the reset takes precedence).

## API Changes

### `PATCH /api/threads/[tid]`

Extend the existing endpoint to accept optional `decision` and `instruction` fields.

**Request body:**

```typescript
{
  status: "resolved" | "open";
  decision?: "accept" | "reject";   // optional, only when resolving
  instruction?: string;              // optional, only when resolving
}
```

**Behavior:**

- When `status: "resolved"`: save `decision`, `instruction`, and set `resolvedByEmail`/`resolvedByName` from auth identity
- When `status: "open"`: reset `decision`, `instruction`, `resolvedByEmail`, `resolvedByName` to `null`
- Validate `decision` against `["accept", "reject"]` — return 400 for invalid values
- Add `getIdentity()` auth check (currently missing on this endpoint)

**No new endpoints needed.** The existing `GET /api/plans/[id]/threads` returns full thread objects, so the new columns are included automatically.

### Export Endpoint (`GET /api/plans/[id]/export`)

The export endpoint must include `decision`, `instruction`, `resolvedByName` in the thread data it returns. The CLI plugin consumes this endpoint directly, so these fields must be present for the CLI output formatting described below.

### Drizzle Schema

The `schema.ts` file must be updated alongside the SQL migration to declare the new columns, since Drizzle only returns columns declared in the schema definition.

## Web UI Changes

### BlockThread.tsx — Resolve Flow

Replace the current instant-resolve button with an inline resolve form:

1. User clicks "Resolve" button
2. **Inline form appears** below the thread:
   - **Accept / Reject** toggle buttons (neither selected by default — both optional)
   - **Instruction** textarea (optional, multi-line, placeholder: "수정 지시사항을 입력하세요")
   - **Confirm** button (submits the resolve) / **Cancel** button (closes form)
3. On confirm: `PATCH /api/threads/[tid]` with `{ status: "resolved", decision, instruction }`

### BlockThread.tsx — Resolved Thread Display

Update the resolved state rendering:

- **Badge by decision:**
  - `accept` → emerald badge "accepted"
  - `reject` → rose/red badge "rejected"
  - `null` → gray badge "resolved" (backward compatible)
- **Instruction display:** If `instruction` is present, show it below the badge in a collapsible section (collapsed by default)
- **Resolved by:** Show "resolved by {name}" using `resolvedByName`

### Left Border Color

- `open` → amber (unchanged)
- `resolved` + `accept` → emerald (unchanged from current "resolved")
- `resolved` + `reject` → rose/red
- `resolved` + `null` → emerald (backward compatible)

### ReviewerPanel — No Changes

Reviewer completion tracking remains independent from thread resolution.

## CLI Plugin Changes

### `/planclave-import` — Read-Only Consumption

When importing plan feedback, include resolution data in the output:

**Resolved threads (with decision):**

```
## Resolved Feedback

### [Accepted] L15-L20: "에러 핸들링 추가"
- Reviewer: 김철수
- Resolved by: 박지민
- Instruction: "섹션 3의 에러 핸들링을 try-catch로 변경"

### [Rejected] L30: "로깅 추가"
- Reviewer: 이영희
- Resolved by: 박지민
```

**Unresolved threads:**

```
## Unresolved Review Feedback (3건)

### Thread #1 (L15-L20: "에러 핸들링 추가")
- Reviewer: 김철수
- Comment: "이 부분에 try-catch가 없어서 런타임 에러 발생 가능"
- Decision: 미결정
```

Claude Code consumes this context to:
- Use accepted instructions as modification guidance
- Help the author decide on unresolved threads when asked

**The CLI does not write back to the server.** All resolution decisions are made in the web UI.

## Permissions

Any authenticated user can resolve/reopen any thread. There is no role-based restriction (e.g., "only plan author can resolve"). This matches the current behavior where anyone can resolve threads.

## Migration Strategy

- Use additive `ALTER TABLE` with nullable columns — no data loss, no breaking changes
- Existing resolved threads remain valid with `decision: null` (backward compatible)
- Auto-run via existing `runMigrations()` pattern with error suppression
- Both SQL migration and Drizzle `schema.ts` must be updated together

## Scope Exclusions

- No notification system for reviewers when their thread is rejected
- No enforcement of "all threads must be resolved before plan approval"
- No resolution history/audit log
- CLI does not modify resolution data on the server
