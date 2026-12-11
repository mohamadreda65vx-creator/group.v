import { Badge, type BadgeVariant } from "@/components/ui/badge";

const variants: Record<string, BadgeVariant> = {
  Active: "success",
  Approved: "success",
  "Approved (demo)": "success",
  Live: "success",
  Connected: "success",
  "Demo configuration": "purple",
  Scheduled: "info",
  "In review": "warning",
  Pending: "warning",
  Onboarding: "info",
  Draft: "neutral",
  Paused: "neutral",
  "Not connected": "neutral",
  "Needs attention": "warning",
  "Revision requested": "warning",
  "At risk": "warning",
  VIP: "purple",
  Lead: "info",
  Unsubscribed: "danger",
  "Published (demo)": "success",
  "Failed (demo)": "danger",
  "Completed (demo)": "success",
  Cancelled: "neutral",
  Completed: "success",
};

export function StatusBadge({
  status,
  dot = false,
  className,
}: {
  status: string;
  dot?: boolean;
  className?: string;
}) {
  return (
    <Badge
      variant={variants[status] ?? "neutral"}
      dot={dot}
      className={className}
    >
      {status}
    </Badge>
  );
}
