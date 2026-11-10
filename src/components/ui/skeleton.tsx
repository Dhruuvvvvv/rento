import * as React from "react";
import { cn } from "@/lib/utils";

export function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-lg bg-muted/80 border border-border/40",
        className
      )}
      {...props}
    />
  );
}

export function ListingCardSkeleton() {
  return (
    <div className="bg-card rounded-xl border border-border overflow-hidden flex flex-col h-full">
      <Skeleton className="aspect-[4/3] w-full rounded-none border-0" />
      <div className="p-4 flex flex-col gap-3 flex-1">
        <div className="flex justify-between items-center">
          <Skeleton className="h-4 w-20 rounded-md" />
          <Skeleton className="h-4 w-14 rounded-md" />
        </div>
        <Skeleton className="h-5 w-4/5" />
        <Skeleton className="h-3.5 w-1/2" />
        <div className="mt-auto pt-3 border-t border-border/60 flex items-center justify-between">
          <Skeleton className="h-6 w-24" />
          <Skeleton className="h-4 w-12" />
        </div>
      </div>
    </div>
  );
}

