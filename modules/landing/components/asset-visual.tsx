"use client";

import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

interface AssetVisualProps {
  src: string;
  alt: string;
  width: number;
  height: number;
  className?: string;
  fallback: ReactNode;
}

/**
 * Renders an image from /assets/* with a clean built-in UI fallback
 * if the user has not yet placed the generated PNG in public/assets/.
 */
export function AssetVisual({
  src,
  alt,
  width,
  height,
  className,
  fallback,
}: AssetVisualProps) {
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    return <>{fallback}</>;
  }

  return (
    <div
      className={cn(
        "overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm",
        className,
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        width={width}
        height={height}
        loading="lazy"
        onError={() => setHasError(true)}
        className="h-auto w-full object-cover"
      />
    </div>
  );
}
