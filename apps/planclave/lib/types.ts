export const PLAN_STATUSES = ["draft", "in_review", "approved", "completed"] as const;
export type PlanStatus = (typeof PLAN_STATUSES)[number];

export const STATUS_LABELS: Record<PlanStatus, string> = {
  draft: "Draft",
  in_review: "In Review",
  approved: "Approved",
  completed: "Completed",
};

export interface Plan {
  id: string;
  title: string;
  status: PlanStatus;
  projectName: string;
  planFilename: string;
  createdByName: string;
  createdByEmail: string;
  createdAt: number;
  updatedAt: number;
  latestVersion?: number;
  openThreadCount?: number;
}
