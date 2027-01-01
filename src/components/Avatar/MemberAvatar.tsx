"use client";

import { useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";
import { AppImage } from "@/components/AppImage";

export type ProfileAvatarId = "neutral" | "feminine" | "masculine";

/** The three illustrated portraits (forkthis-web `PROFILE_AVATARS`). */
export const PROFILE_AVATARS: readonly {
  id: ProfileAvatarId;
  label: string;
  src: string;
  bg: string;
}[] = [
  {
    id: "neutral",
    label: "Balanced",
    src: "/img/avatars/avatar-neutral",
    bg: "linear-gradient(135deg, #DCE7FA, #9FC3F2)",
  },
  {
    id: "feminine",
    label: "Soft",
    src: "/img/avatars/avatar-feminine",
    bg: "linear-gradient(135deg, #FCE3C7, #F9B383)",
  },
  {
    id: "masculine",
    label: "Bold",
    src: "/img/avatars/avatar-masculine",
    bg: "linear-gradient(135deg, #E2F0DC, #A7D49B)",
  },
] as const;

/** The picture preference stays on this device; it is not account data. */
const KEY = "forkthis.profileAvatar";
const listeners = new Set<() => void>();
const readAvatar = (): ProfileAvatarId | null => {
  try {
    const v = window.localStorage.getItem(KEY);
    return v === "neutral" || v === "feminine" || v === "masculine" ? v : null;
  } catch {
    return null;
  }
};
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
};

export function useProfileAvatar(): [ProfileAvatarId | null, (id: ProfileAvatarId) => void] {
  const value = useSyncExternalStore(subscribe, readAvatar, () => null);
  const set = (id: ProfileAvatarId) => {
    try {
      window.localStorage.setItem(KEY, id);
    } catch {
      // No storage: the choice holds until reload.
    }
    listeners.forEach((l) => l());
  };
  return [value, set];
}

export const avatarOption = (id?: ProfileAvatarId | null) =>
  PROFILE_AVATARS.find((a) => a.id === id) ?? PROFILE_AVATARS[0];

/** The member's avatar badge: the chosen portrait, else one picked from the name. */
export function MemberAvatar({
  seed,
  sizeClass = "size-7",
  photo,
}: {
  seed: string;
  sizeClass?: string;
  /** A profile photo URL, when the account has one. */
  photo?: string | null;
}) {
  const [chosen] = useProfileAvatar();
  const pick = chosen
    ? avatarOption(chosen)
    : PROFILE_AVATARS[(seed.charCodeAt(0) || 0) % PROFILE_AVATARS.length];
  return (
    <span
      aria-hidden
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden rounded-full",
        sizeClass,
      )}
      style={photo ? undefined : { background: pick.bg }}
    >
      <AppImage
        src={photo || pick.src}
        alt=""
        sizes="80px"
        className="size-full object-cover"
      />
    </span>
  );
}
