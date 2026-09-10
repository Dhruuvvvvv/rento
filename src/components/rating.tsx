import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

interface RatingProps {
  value: number;
  count?: number;
  size?: "sm" | "md" | "lg";
  showCount?: boolean;
}

export function Rating({ value, count, size = "md", showCount = true }: RatingProps) {
  const iconSize = size === "sm" ? "w-3 h-3" : size === "lg" ? "w-5 h-5" : "w-4 h-4";
  const textSize = size === "sm" ? "text-xs" : size === "lg" ? "text-base" : "text-sm";

  return (
    <div className="flex items-center gap-1">
      <Star className={cn(iconSize, "fill-warning text-warning")} />
      <span className={cn("font-medium", textSize)}>{value.toFixed(1)}</span>
      {showCount && count !== undefined && (
        <span className={cn("text-muted-foreground", textSize)}>
          ({count})
        </span>
      )}
    </div>
  );
}
