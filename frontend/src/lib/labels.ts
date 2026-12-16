import type { ApprovalStatus, ReadingStatus, Role, SeriesStatus } from "./types";

export const approvalLabels: Record<ApprovalStatus, string> = {
  pending: "Pending review",
  approved: "Published",
  rejected: "Rejected",
};

export const approvalColors: Record<ApprovalStatus, string> = {
  pending: "border-amber-400/30 bg-amber-400/10 text-amber-300",
  approved: "border-emerald-400/30 bg-emerald-400/10 text-emerald-300",
  rejected: "border-red-400/30 bg-red-400/10 text-red-300",
};

export const roleColors: Record<Role, string> = {
  reader: "bg-sky-400/10 text-sky-300",
  publisher: "bg-violet-400/10 text-violet-300",
  admin: "bg-amber-400/10 text-amber-300",
};

export const formatDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString() : "—");

export const readingStatusLabels: Record<ReadingStatus, string> = {
  reading: "Reading",
  plan_to_read: "Plan to Read",
  completed: "Completed",
  on_hold: "On Hold",
  dropped: "Dropped",
};

export const readingStatuses = Object.keys(readingStatusLabels) as ReadingStatus[];

export const seriesStatusLabels: Record<SeriesStatus, string> = {
  ongoing: "Ongoing",
  completed: "Completed",
  hiatus: "On hiatus",
};

export const roleLabels: Record<Role, string> = {
  reader: "Reader",
  publisher: "Publisher",
  admin: "Admin",
};

export const padNumber = (n: number) => String(n).padStart(2, "0");
