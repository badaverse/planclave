"use client";

import { useDroppable } from "@dnd-kit/react";
import { CollisionPriority } from "@dnd-kit/abstract";
import type { PlanStatus, Plan } from "@/lib/types";
import { STATUS_LABELS } from "@/lib/types";
import KanbanCard from "./KanbanCard";

const STATUS_COLORS: Record<PlanStatus, string> = {
  draft: "oklch(0.58 0.02 260)",
  in_review: "oklch(0.82 0.155 75)",
  approved: "oklch(0.72 0.17 155)",
  completed: "oklch(0.65 0.10 260)",
};

interface KanbanColumnProps {
  status: PlanStatus;
  plans: Plan[];
}

export default function KanbanColumn({ status, plans }: KanbanColumnProps) {
  const { ref, isDropTarget } = useDroppable({
    id: status,
    type: "column",
    collisionPriority: CollisionPriority.Low,
  });

  const color = STATUS_COLORS[status];

  return (
    <div className="flex min-w-[260px] flex-1 flex-col">
      {/* Column header */}
      <div className="mb-3 flex items-center gap-2 px-1">
        <span
          className="inline-block h-2 w-2 rounded-full"
          style={{ background: color }}
        />
        <h3
          className="font-display text-xs font-semibold uppercase tracking-wider"
          style={{ color }}
        >
          {STATUS_LABELS[status]}
        </h3>
        <span
          className="inline-flex h-4.5 min-w-[18px] items-center justify-center rounded-full px-1.5 text-[10px] font-medium tabular-nums"
          style={{
            background: `color-mix(in oklch, ${color} 15%, transparent)`,
            color,
          }}
        >
          {plans.length}
        </span>
      </div>

      {/* Drop zone */}
      <div
        ref={ref}
        className="flex flex-1 flex-col gap-2 rounded-xl border p-2 transition-colors"
        style={{
          borderColor: isDropTarget
            ? color
            : "oklch(0.2 0.01 260)",
          background: isDropTarget
            ? `color-mix(in oklch, ${color} 5%, transparent)`
            : "oklch(0.12 0.008 260)",
          minHeight: "120px",
        }}
      >
        {plans.map((plan, index) => (
          <KanbanCard
            key={plan.id}
            plan={plan}
            index={index}
            column={status}
          />
        ))}

        {plans.length === 0 && (
          <div className="flex flex-1 items-center justify-center py-8">
            <p className="text-xs text-muted-foreground/40">No plans</p>
          </div>
        )}
      </div>
    </div>
  );
}
