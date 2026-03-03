"use client";

import { List, Columns3 } from "lucide-react";

type ViewMode = "list" | "kanban";

interface ViewToggleProps {
  view: ViewMode;
  onViewChange: (view: ViewMode) => void;
}

export default function ViewToggle({ view, onViewChange }: ViewToggleProps) {
  return (
    <div
      className="inline-flex items-center rounded-lg border border-border/50 p-0.5"
      style={{ background: "oklch(0.13 0.01 260)" }}
    >
      <button
        onClick={() => onViewChange("list")}
        className="flex items-center justify-center rounded-md p-1.5 transition-colors"
        style={{
          background:
            view === "list" ? "oklch(0.82 0.155 75 / 15%)" : "transparent",
          color:
            view === "list"
              ? "oklch(0.82 0.155 75)"
              : "oklch(0.58 0.02 260)",
        }}
        aria-label="List view"
      >
        <List className="h-4 w-4" />
      </button>
      <button
        onClick={() => onViewChange("kanban")}
        className="flex items-center justify-center rounded-md p-1.5 transition-colors"
        style={{
          background:
            view === "kanban" ? "oklch(0.82 0.155 75 / 15%)" : "transparent",
          color:
            view === "kanban"
              ? "oklch(0.82 0.155 75)"
              : "oklch(0.58 0.02 260)",
        }}
        aria-label="Kanban view"
      >
        <Columns3 className="h-4 w-4" />
      </button>
    </div>
  );
}
