"use client";

import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export interface LoaderProps {
  size?: "xs" | "sm" | "md" | "lg";
  label?: string;
  showLabel?: boolean;
  centered?: boolean;
  className?: string;
}

const sizeClasses = {
  xs: "h-3 w-3",
  sm: "h-3.5 w-3.5",
  md: "h-5 w-5",
  lg: "h-7 w-7",
} as const;

export function Loader({
  size = "md",
  label = "Loading",
  showLabel = false,
  centered = false,
  className,
}: LoaderProps) {
  const spinner = (
    <span
      role="status"
      aria-label={label}
      className={cn("inline-flex items-center gap-2 text-zinc-500", className)}
    >
      <Loader2 className={cn("shrink-0 animate-spin", sizeClasses[size])} />
      {showLabel ? (
        <span className="text-sm">{label}</span>
      ) : (
        <span className="sr-only">{label}</span>
      )}
    </span>
  );

  if (!centered) return spinner;

  return (
    <div className="flex min-h-[120px] w-full items-center justify-center p-6">
      {spinner}
    </div>
  );
}
