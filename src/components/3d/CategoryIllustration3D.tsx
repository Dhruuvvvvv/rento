"use client";

import { useEffect, useState, type ComponentType } from "react";
import { CATEGORY_3D_MODELS } from "@/lib/model-registry";
import { renderStudioThumbnail } from "@/lib/studio-thumbnail-renderer";

interface CategoryIllustration3DProps {
  slug: string;
  name: string;
  FallbackIcon: ComponentType<{ className?: string }>;
}

export function CategoryIllustration3D({
  slug,
  name,
  FallbackIcon,
}: CategoryIllustration3DProps) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const config = CATEGORY_3D_MODELS[slug];
    if (!config) return;

    renderStudioThumbnail(`cat-${slug}`, config).then((url) => {
      if (active && url) {
        setDataUrl(url);
      }
    });

    return () => {
      active = false;
    };
  }, [slug]);

  return (
    <div
      className="relative w-full h-20 rounded-lg overflow-hidden mb-3 flex items-center justify-center border border-border/60 transition-colors group-hover:border-primary/35"
      style={{
        background:
          "radial-gradient(circle at 50% 42%, #FAF9F5 0%, #ECE9E0 85%)",
      }}
    >
      {dataUrl ? (
        <img
          src={dataUrl}
          alt={`${name} 3D illustration`}
          className="w-full h-full object-contain p-1 transition-transform duration-300 ease-out group-hover:-translate-y-1 group-hover:scale-108"
        />
      ) : (
        <div className="w-10 h-10 rounded-lg bg-card/80 text-primary flex items-center justify-center shadow-2xs">
          <FallbackIcon className="w-5 h-5" />
        </div>
      )}
    </div>
  );
}
