import { useUiText as useAppUiText } from "@/hooks/useUiText";
import React from "react";
import type { MediaItemNormalized } from "../types";

interface DetailMediaCardProps {
  mediaList: MediaItemNormalized[];
  onOpenLightbox?: (url: string, type: "image" | "video") => void;
}

export function DetailMediaCard({ mediaList, onOpenLightbox }: DetailMediaCardProps) {
  const $ui = useAppUiText();
  return (
    <div className="bg-white border border-border rounded-lg shadow-2xs overflow-hidden">
      <div className="flex items-center gap-1.5 px-3 py-1.5 border-b border-border">
        <i className="ri-image-line text-primary dark:text-blue-400 text-xs" />
        <h3 className="text-xs font-bold text-foreground">{$ui("Media Attachments")}</h3>
      </div>

      <div className="p-3">
        {mediaList.length > 0 ? (
          <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-7 gap-2">
            {mediaList.map((item, idx) => (
              <div
                key={idx}
                onClick={() => onOpenLightbox?.(item.url, item.type)}
                className="group relative aspect-4/3 rounded-md overflow-hidden border border-border bg-muted cursor-pointer shadow-2xs hover:shadow-md transition-all"
              >
                {item.type === "video" ? (
                  <div className="w-full h-full flex items-center justify-center bg-slate-900 text-white">
                    <i className="ri-play-circle-line text-xl text-white/90 group-hover:scale-110 transition-transform" />
                  </div>
                ) : (
                  <img
                    src={item.url}
                    alt={item.name || $ui("Attachment")}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                  />
                )}
                <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                  <i className="ri-zoom-in-line text-sm" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="py-4 text-center text-muted-foreground">
            <i className="ri-image-line text-xl mb-0.5 text-slate-300 dark:text-foreground" />
            <p className="text-[11px] font-medium text-muted-foreground">{$ui("No media attachments recorded")}</p>
          </div>
        )}
      </div>
    </div>
  );
}

