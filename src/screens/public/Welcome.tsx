"use client";

import { useState } from "react";
import { AppImage } from "@/components/AppImage";
import { PrimaryButton, SecondaryButton } from "@/components/Button";
import { OnboardingDesktopFrame } from "@/components/Onboarding";
import { Logo } from "@/components/Shell/Logo";
import { getErrorMessage } from "@/lib/api";
import { useNavigate } from "@/lib/nav";
import { startGuestSession, toast } from "@/lib/store";

const TRUST = [
  { name: "shield", label: "Secure" },
  { name: "lock", label: "No credit card" },
  { name: "setup", label: "2-minute setup" },
];

export function WelcomeScreen() {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  const continueAsGuest = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await startGuestSession();
      navigate("/home");
    } catch (e) {
      toast.error(getErrorMessage(e));
      setBusy(false);
    }
  };

  return (
    <OnboardingDesktopFrame
      image="/img/figma-2026-11/auth/welcome"
      mobileArtwork={
        <AppImage
          src="/img/auth/welcome-tacos-plate"
          alt=""
          priority
          sizes="127vw"
          className="absolute left-[6.82vw] top-[-71.25vw] h-[232.05vw] w-[126.6vw] max-w-none object-fill drop-shadow-[0_14px_10px_rgba(0,0,0,0.12)]"
        />
      }
    >
      <Logo size="lg" className="[&_img]:h-[81px] md:hidden" />
      <div className="hidden h-9 md:block" aria-hidden />
      <h1 className="pt-3.5 text-[clamp(1.625rem,7.27vw,2rem)] type-display leading-[1.09] tracking-[-1px] text-text-primary md:pt-6 md:text-4xl md:leading-9 md:tracking-[-0.8px] md:text-primary">
        The first step toward a healthier you starts here.
      </h1>
      <p className="mt-3 text-sm type-body leading-[18px] tracking-[-0.176px] text-text-secondary">
        ForkThis! brings everything you need to support a healthier lifestyle into one simple place,
        so you can spend less time figuring it out and more time making progress.
      </p>
      <div className="flex flex-col items-center gap-3 pt-8">
        <PrimaryButton label="Create a free account" onPress={() => navigate("/onboarding")} />
        <SecondaryButton
          label="Sign in"
          onPress={() => navigate("/signin")}
          className="border-[1.5px] border-primary text-base type-button text-primary"
        />
        <button
          type="button"
          onClick={continueAsGuest}
          disabled={busy}
          className="flex min-h-11 items-center justify-center px-4 text-base type-button text-primary disabled:opacity-60 max-md:-mt-1"
        >
          Continue as guest
        </button>
      </div>
      <ul
        aria-label="Getting started"
        className="mt-3 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs type-item-title text-text-secondary md:mt-10"
      >
        {TRUST.map((t) => (
          <li key={t.label} className="flex items-center gap-1">
            {/* The exported glyphs are navy; masking them takes the orange ink. */}
            <span
              aria-hidden
              className="size-6 bg-accent-ink"
              style={{ mask: `url(/design/trust-${t.name}.svg) center / 20px 22px no-repeat` }}
            />
            {t.label}
          </li>
        ))}
      </ul>
    </OnboardingDesktopFrame>
  );
}
