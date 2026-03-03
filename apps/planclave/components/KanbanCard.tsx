"use client";

import Link from "next/link";
import { GripVertical } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useSortable } from "@dnd-kit/react/sortable";
import type { Plan, PlanStatus } from "@/lib/types";

interface KanbanCardProps {
  plan: Plan;
  index: number;
  column: PlanStatus;
}

function relativeTime(ts: number): string {
  const now = Date.now();
  const diff = now - ts;
  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (seconds < 60) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7) return `${days}d ago`;
  return new Date(ts).toLocaleDateString("ko-KR", {
    month: "short",
    day: "numeric",
  });
}

export default function KanbanCard({ plan, index, column }: KanbanCardProps) {
  const { ref, handleRef, isDragging } = useSortable({
    id: plan.id,
    index,
    group: column,
    type: "item",
  });

  return (
    <div
      ref={ref}
      className="group relative rounded-lg border border-border/50 transition-shadow"
      style={{
        background: "oklch(0.145 0.008 260)",
        opacity: isDragging ? 0.5 : 1,
      }}
    >
      <div className="flex items-start gap-2 p-3">
        {/* Drag handle */}
        <button
          ref={handleRef}
          className="mt-0.5 shrink-0 cursor-grab rounded p-0.5 opacity-0 transition-opacity group-hover:opacity-60 active:cursor-grabbing"
          style={{ color: "oklch(0.58 0.02 260)" }}
          aria-label="Drag to move"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <GripVertical className="h-3.5 w-3.5" />
        </button>

        {/* Card content — clickable link to plan detail */}
        <Link
          href={`/plans/${plan.id}`}
          className="min-w-0 flex-1"
          onClick={(e) => {
            if (isDragging) e.preventDefault();
          }}
        >
          {/* Project badge */}
          {plan.projectName && (
            <span
              className="mb-1 inline-block rounded px-1.5 py-0.5 font-mono text-[10px] font-medium"
              style={{
                background: "oklch(0.82 0.155 75 / 10%)",
                color: "oklch(0.82 0.155 75 / 80%)",
              }}
            >
              {plan.projectName}
            </span>
          )}

          {/* Title */}
          <h3 className="truncate font-display text-[13px] font-semibold leading-snug text-foreground">
            {plan.title}
          </h3>

          {/* Meta row */}
          <div className="mt-1.5 flex items-center gap-2">
            <span className="truncate text-[11px] text-muted-foreground">
              {plan.createdByName}
            </span>
            <span className="text-[11px] text-muted-foreground/40">/</span>
            <span className="text-[11px] text-muted-foreground/70">
              {relativeTime(plan.updatedAt)}
            </span>
          </div>
        </Link>

        {/* Right badges */}
        <div className="flex shrink-0 flex-col items-end gap-1">
          {plan.latestVersion != null && (
            <Badge
              variant="secondary"
              className="font-mono text-[10px] tabular-nums px-1.5 py-0"
            >
              v{plan.latestVersion}
            </Badge>
          )}
          {plan.openThreadCount != null && plan.openThreadCount > 0 && (
            <span
              className="inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-medium"
              style={{
                background: "oklch(0.82 0.155 75 / 12%)",
                color: "oklch(0.82 0.155 75)",
              }}
            >
              <svg
                className="h-2.5 w-2.5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M7.5 8.25h9m-9 3H12m-9.75 1.51c0 1.6 1.123 2.994 2.707 3.227 1.087.16 2.185.283 3.293.369V21l4.076-4.076a1.526 1.526 0 0 1 1.037-.443 48.282 48.282 0 0 0 5.68-.494c1.584-.233 2.707-1.626 2.707-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0 0 12 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018Z"
                />
              </svg>
              {plan.openThreadCount}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
