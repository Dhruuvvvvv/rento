"use client";

import { Badge } from "@/components/ui/badge";
import type { BookingStatus } from "@/lib/types";

interface StatusBadgeProps {
  status: BookingStatus;
}

const statusConfig: Record<
  BookingStatus,
  {
    label: string;
    variant: "default" | "secondary" | "success" | "warning" | "destructive";
    dotClass: string;
    pulse?: boolean;
  }
> = {
  PENDING: {
    label: "Pending",
    variant: "warning",
    dotClass: "bg-[#B45309]",
    pulse: true,
  },
  APPROVED: {
    label: "Approved",
    variant: "success",
    dotClass: "bg-[#15803D]",
  },
  CONFIRMED: {
    label: "Confirmed",
    variant: "success",
    dotClass: "bg-[#15803D]",
  },
  ACTIVE: {
    label: "Active",
    variant: "default",
    dotClass: "bg-[#2DD4BF]",
    pulse: true,
  },
  COMPLETED: {
    label: "Completed",
    variant: "secondary",
    dotClass: "bg-white/85",
  },
  CANCELLED: {
    label: "Cancelled",
    variant: "destructive",
    dotClass: "bg-white/85",
  },
  REJECTED: {
    label: "Rejected",
    variant: "destructive",
    dotClass: "bg-white/85",
  },
  DISPUTED: {
    label: "Disputed",
    variant: "warning",
    dotClass: "bg-[#B45309]",
    pulse: true,
  },
};

export function StatusBadge({ status }: StatusBadgeProps) {
  const config = statusConfig[status] || statusConfig.PENDING;
  return (
    <Badge
      variant={config.variant}
      className="inline-flex items-center gap-1.5 transition-all duration-200"
    >
      <span
        aria-hidden="true"
        className={`h-1.5 w-1.5 rounded-full ${config.dotClass} ${
          config.pulse ? "animate-pulse" : ""
        }`}
      />
      <span>{config.label}</span>
    </Badge>
  );
}
