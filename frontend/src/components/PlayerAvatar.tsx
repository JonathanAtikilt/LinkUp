"use client";

import { useCallback, useMemo, useState } from "react";
import clsx from "clsx";
import { X } from "lucide-react";

export type AvatarSize = "sm" | "md" | "lg" | "xl";

const sizeClass: Record<AvatarSize, string> = {
  sm: "h-8 w-8 min-h-8 min-w-8 text-[10px]",
  md: "h-10 w-10 min-h-10 min-w-10 text-xs",
  lg: "h-14 w-14 min-h-14 min-w-14 text-sm",
  xl: "h-20 w-20 min-h-20 min-w-20 text-lg",
};

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export interface PlayerAvatarProps {
  name: string;
  imageUrl?: string | null;
  size?: AvatarSize;
  position?: string;
  className?: string;
}

export function PlayerAvatar({ name, imageUrl, size = "md", position, className }: PlayerAvatarProps) {
  const [broken, setBroken] = useState(false);
  const showImg = Boolean(imageUrl?.trim()) && !broken;

  const onError = useCallback(() => setBroken(true), []);

  const label = useMemo(() => initials(name), [name]);

  return (
    <div
      className={clsx(
        "relative flex shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-white/20 bg-gradient-to-br from-pitch-900/80 via-[#12351f] to-[#07110c] font-semibold text-pitch-100 shadow-inner shadow-black/40 ring-2 ring-pitch-400/20",
        sizeClass[size],
        className
      )}
      title={position ? `${name} (${position})` : name}
    >
      {showImg ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageUrl!.trim()}
          alt=""
          className="h-full w-full object-cover"
          onError={onError}
        />
      ) : (
        <span aria-hidden>{label}</span>
      )}
      {position && (
        <span className="absolute bottom-0 right-0 rounded-full border border-black/40 bg-[#f5c84c] px-1 text-[8px] font-bold leading-3 text-[#07110c]">
          {position}
        </span>
      )}
    </div>
  );
}

export interface PlayerVisualCardProps {
  name: string;
  club: string;
  position?: string;
  archetype?: string;
  imageUrl?: string | null;
  size?: AvatarSize;
  onRemove?: () => void;
  compact?: boolean;
}

export function PlayerVisualCard({
  name,
  club,
  position,
  archetype,
  imageUrl,
  size = "md",
  onRemove,
  compact,
}: PlayerVisualCardProps) {
  return (
    <div
      className={clsx(
        "relative flex items-center gap-3 overflow-hidden rounded-lg border border-[var(--border)] bg-[#07110c]/90 px-3 py-2 shadow-sm",
        compact && "py-1.5"
      )}
    >
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.05),transparent)] opacity-50" />
      <PlayerAvatar name={name} imageUrl={imageUrl} size={size} position={position} />
      <div className="relative min-w-0 flex-1">
        <p className="truncate font-semibold leading-tight">{name}</p>
        <p className="truncate text-xs text-[var(--muted)]">
          {club}
          {position ? ` · ${position}` : ""}
        </p>
        {archetype && <span className="badge mt-1 inline-block max-w-full truncate text-[10px]">{archetype}</span>}
      </div>
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          className="relative shrink-0 rounded-full p-1 text-[var(--muted)] transition hover:bg-red-500/10 hover:text-red-300"
          aria-label="Remove player"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
