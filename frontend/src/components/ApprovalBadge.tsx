import { approvalColors, approvalLabels } from "@/lib/labels";
import type { ApprovalStatus } from "@/lib/types";

export default function ApprovalBadge({ status }: { status: ApprovalStatus }) {
  return (
    <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium ${approvalColors[status]}`}>
      {approvalLabels[status]}
    </span>
  );
}
