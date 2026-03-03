"use client";

interface ProjectFilterProps {
  projects: string[];
  selected: string | null;
  onSelect: (project: string | null) => void;
}

export default function ProjectFilter({
  projects,
  selected,
  onSelect,
}: ProjectFilterProps) {
  if (projects.length === 0) return null;

  const pills = [null, ...projects]; // null = "All"

  return (
    <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
      {pills.map((project) => {
        const isActive = selected === project;
        return (
          <button
            key={project ?? "__all__"}
            onClick={() => onSelect(project)}
            className="shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors"
            style={{
              background: isActive
                ? "oklch(0.82 0.155 75 / 15%)"
                : "oklch(0.18 0.01 260)",
              color: isActive
                ? "oklch(0.82 0.155 75)"
                : "oklch(0.58 0.02 260)",
              borderWidth: "1px",
              borderColor: isActive
                ? "oklch(0.82 0.155 75 / 30%)"
                : "oklch(0.25 0.01 260)",
            }}
          >
            {project ?? "All"}
          </button>
        );
      })}
    </div>
  );
}
