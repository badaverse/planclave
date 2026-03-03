"use client";

import { useState, useRef, useCallback } from "react";
import { DragDropProvider } from "@dnd-kit/react";
import { move } from "@dnd-kit/helpers";
import type { Plan, PlanStatus } from "@/lib/types";
import { PLAN_STATUSES } from "@/lib/types";
import KanbanColumn from "./KanbanColumn";

interface KanbanBoardProps {
  plans: Plan[];
  onStatusChange: (planId: string, newStatus: PlanStatus) => Promise<boolean>;
}

type ColumnarPlans = Record<PlanStatus, Plan[]>;

function groupByStatus(plans: Plan[]): ColumnarPlans {
  const grouped: ColumnarPlans = {
    draft: [],
    in_review: [],
    approved: [],
    completed: [],
  };
  for (const plan of plans) {
    const status = PLAN_STATUSES.includes(plan.status) ? plan.status : "draft";
    grouped[status].push(plan);
  }
  return grouped;
}

function findPlanColumn(
  columns: ColumnarPlans,
  planId: string
): PlanStatus | null {
  for (const status of PLAN_STATUSES) {
    if (columns[status].some((p) => p.id === planId)) {
      return status;
    }
  }
  return null;
}

export default function KanbanBoard({
  plans,
  onStatusChange,
}: KanbanBoardProps) {
  const [columns, setColumns] = useState<ColumnarPlans>(() =>
    groupByStatus(plans)
  );
  const previousColumns = useRef<ColumnarPlans>(columns);

  // Sync when plans prop changes (e.g. after refetch)
  const lastPlansRef = useRef(plans);
  if (plans !== lastPlansRef.current) {
    lastPlansRef.current = plans;
    setColumns(groupByStatus(plans));
  }

  const handleDragOver = useCallback(
    (event: Parameters<NonNullable<React.ComponentProps<typeof DragDropProvider>["onDragOver"]>>[0]) => {
      setColumns((current) => move(current, event));
    },
    []
  );

  const handleDragEnd = useCallback(
    async (event: Parameters<NonNullable<React.ComponentProps<typeof DragDropProvider>["onDragEnd"]>>[0]) => {
      // Apply the final move
      setColumns((current) => {
        const next = move(current, event);
        previousColumns.current = current;
        return next;
      });

      // Find the dragged plan and its new column
      const draggedId = event.operation.source?.id as string | undefined;
      if (!draggedId) return;

      // Wait for state to settle, then check the new column
      // We need to find the new column from the moved state
      setColumns((current) => {
        const newColumn = findPlanColumn(current, draggedId);
        const oldColumn = findPlanColumn(previousColumns.current, draggedId);

        if (newColumn && oldColumn && newColumn !== oldColumn) {
          // Fire API call (don't await in setState)
          onStatusChange(draggedId, newColumn).then((success) => {
            if (!success) {
              // Rollback on failure
              setColumns(previousColumns.current);
            }
          });
        }

        return current; // no change in this call
      });
    },
    [onStatusChange]
  );

  return (
    <DragDropProvider onDragOver={handleDragOver} onDragEnd={handleDragEnd}>
      <div className="flex gap-4 overflow-x-auto pb-4">
        {PLAN_STATUSES.map((status) => (
          <KanbanColumn
            key={status}
            status={status}
            plans={columns[status]}
          />
        ))}
      </div>
    </DragDropProvider>
  );
}
