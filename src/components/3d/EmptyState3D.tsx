"use client";

import { useEffect, useState, type ComponentType } from "react";
import { CATEGORY_3D_MODELS } from "@/lib/model-registry";
import { renderStudioThumbnail } from "@/lib/studio-thumbnail-renderer";

interface EmptyState3DProps {
  categoryKey?: "cameras" | "tools" | "electronics" | "camping";
  FallbackIcon: ComponentType<{ className?: string }>;
  label?: string;
}

export function EmptyState3D({
  categoryKey = "cameras",
  FallbackIcon,
  label = "3D equipment illustration",
}: EmptyState3DProps) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const config = CATEGORY_3D_MODELS[categoryKey];
    if (!config) return;

    renderStudioThumbnail(`empty-${categoryKey}`, config).then((url) => {
      if (active && url) setDataUrl(url);
    });

    return () => {
      active = false;
    };
  }, [categoryKey]);

  return (
    <div
      className="group relative w-24 h-20 rounded-2xl border border-border/80 shadow-2xs flex items-center justify-center mb-4 mx-auto overflow-hidden"
      style={{
        background:
          "radial-gradient(circle at 50% 40%, #FCFBF8 0%, #ECE9E0 85%)",
      }}
    >
      {dataUrl ? (
        <img
          src={dataUrl}
          alt={label}
          className="w-full h-full object-contain p-1.5 transition-transform duration-300 ease-out group-hover:-translate-y-0.5 group-hover:scale-105"
        />
      ) : (
        <FallbackIcon className="w-7 h-7 text-primary/70" />
      )}
    </div>
  );
}
