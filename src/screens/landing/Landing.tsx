import type { ReactNode } from "react";
import { AppImage } from "@/components/AppImage";
import { Icon } from "@/components/Icon";
import { cn } from "@/lib/utils";
import { Brand } from "./Brand";
import { BetaSignupButton } from "./BetaSignup";
import { ContactForm } from "./ContactForm";
import { Faq } from "./Faq";
import { LandingHeader } from "./LandingHeader";
import { TrackingSection } from "./TrackingSection";

/** Shared content width: fixed on small screens, 84% of the viewport from xl up (matches the design margins). */
const WRAP = "mx-auto w-full max-w-[1272px] px-5 md:px-8 xl:w-[84vw] xl:max-w-[2000px] xl:px-0";
const H2 =
  "type-body tracking-[-0.04em] text-text-primary text-[40px] leading-[0.98] md:text-[64px]";
const SUB = "max-w-xl text-base type-meta text-text-secondary";
const CTA =
  "inline-flex h-14 items-center justify-between gap-2 rounded-full px-7 text-base type-button transition-colors";
const IMG = "/img/landing";

/** Social icons always render; they become links once a real href is filled in. */
const SOCIALS: { label: string; href: string; icon: ReactNode }[] = [
  {
    label: "Telegram",
    href: "",
    icon: (
      <svg viewBox="0 0 24 24" className="size-[18px]" fill="currentColor" aria-hidden>
        <path
          fillRule="evenodd"
          d="M20.7 4.3 3.4 11c-.7.3-.7.8-.1 1l4.4 1.4 1.7 5.2c.2.5.4.6.8.3l2.4-2 4.5 3.3c.8.5 1.4.2 1.6-.8l3-14.2c.3-1.2-.4-1.7-1.1-1.4ZM8.6 13l9-5.6c.4-.3.8-.1.5.2l-7.3 6.7-.3 3.1Z"
        />
      </svg>
    ),
  },
  {
    label: "Instagram",
    href: "",
    icon: (
      <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
        <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.2" cy="6.8" r="0.9" fill="currentColor" stroke="none" />
      </svg>
    ),
  },
  {
    label: "Facebook",
    href: "",
    icon: (
      <svg viewBox="0 0 24 24" className="size-[18px]" fill="currentColor" aria-hidden>
        <path d="M12 2a10 10 0 1 0 1.7 19.9v-7h-2.5V12h2.5V9.8c0-2.5 1.5-3.9 3.8-3.9 1.1 0 2.2.2 2.2.2v2.5h-1.3c-1.2 0-1.6.8-1.6 1.6V12h2.8l-.4 2.9h-2.4v7A10 10 0 0 0 12 2Z" />
      </svg>
    ),
  },
];

function Hero() {
  return (
    <section className="relative overflow-hidden pb-14 pt-20 md:pb-24 md:pt-[7rem] lg:pb-40">
      {/* Mobile: plates sit above the copy. Desktop: they flank the headline. */}
      <div aria-hidden className="relative h-[min(82vw,24rem)] md:static md:h-0">
        <AppImage
          src={`${IMG}/salad.webp`}
          alt=""
          priority
          className="absolute right-0 hidden md:top-[calc(264px+6vw)] md:block md:w-[27vw] md:max-w-[448px]"
        />
        <AppImage
          src={`${IMG}/burger.webp`}
          alt=""
          priority
          className="absolute -left-[6%] top-2 w-[88%] max-w-[26rem] md:left-0 md:top-[calc(244px+6vw)] md:w-[25vw] md:max-w-[400px]"
        />
      </div>
      <div
        className={cn(
          WRAP,
          "relative flex flex-col items-start text-left md:items-center md:text-center",
        )}
      >
        {/* Empty slot: the header logo is drawn here until the page scrolls (see LandingHeader). */}
        <div
          data-hero-logo
          aria-hidden
          className="invisible mb-10 hidden self-center md:block md:[&_img]:h-[clamp(52px,4.56vw,92px)]"
        >
          <Brand />
        </div>
        <h1 className="text-[36px] leading-[1.05] tracking-[-0.045em] text-brand-navy md:text-[clamp(56px,6.4vw,100px)] md:leading-[1.02]">
          <span className="type-body">Healthy can be </span>
          <strong className="type-body">hard!</strong>
          <span className="mt-1 block text-[34px] type-body md:text-[clamp(44px,5.2vw,84px)]">
            We’re here to make it easier.
          </span>
        </h1>
        <p className="mt-6 max-w-md text-base type-meta text-text-secondary md:mt-14 md:max-w-[40vw] xl:max-w-[min(44rem,90vw)] md:text-[clamp(16px,0.93vw,20px)] md:leading-[1.3]">
          Simple macro tracking, healthy recipes, fast food hacks, movement goals, GLP-1/
          {/* Desktop: break after "GLP-1/" so it sets in two lines like the design. */}
          <br className="hidden md:inline" />
          peptide calendars, and helpful reminders to keep you on track toward your goals.
        </p>
        <div className="mt-7 flex w-full flex-col items-stretch gap-3 md:w-auto md:flex-row md:flex-wrap md:items-center md:justify-center md:gap-6">
          <BetaSignupButton
            className={cn(
              CTA,
              "w-full bg-primary font-normal! text-white hover:bg-primary-hover md:h-14 md:w-auto md:justify-center md:gap-5 md:px-10 md:text-base",
            )}
          >
            Become a beta tester <span aria-hidden>↗</span>
          </BetaSignupButton>
        </div>
        <p className="mt-5 text-sm type-meta text-text-secondary">
          It&apos;s all free.
          <br className="md:hidden" /> Join the beta to be among the first to try ForkThis!
        </p>
        {/* Phones: the salad sits under the buttons, bleeding off the right edge. */}
        <AppImage src={`${IMG}/salad.webp`} alt="" className="-mr-5 mt-8 ml-auto w-[80%] max-w-none self-end md:hidden" />
      </div>
    </section>
  );
}

/**
 * Feature cards. Everything inside is sized in `cqw` (1% of the card width) so the card, its image and its
 * type keep the design's proportions (about 279 x 415) from phone to desktop.
 */
const CARD_BLUE = "bg-[#cde7fd]";

function FeatureCard({
  lead,
  leadClass,
  body,
  className,
  children,
}: {
  lead: string;
  leadClass: string;
  body: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "relative flex aspect-[279/415] flex-col overflow-hidden rounded-[1.5rem] [container-type:inline-size]",
        CARD_BLUE,
        className,
      )}
    >
      <div className="relative min-h-0 flex-1">{children}</div>
      <div className="relative shrink-0 px-[7cqw] pb-[7cqw] pt-[2cqw] text-center">
        <h3 className="text-[clamp(22px,9.2cqw,38px)] font-bold leading-none tracking-[-0.03em]">
          <span className={leadClass}>{lead}</span>
          <span className="text-[#0f1c3f]">This!</span>
        </h3>
        <p className="mt-[2.5cqw] line-clamp-3 h-[18cqw] text-[clamp(12px,4.5cqw,17px)] leading-[1.35] type-meta text-[#3b4252]">{body}</p>
      </div>
    </div>
  );
}

/** Feathers the photo's edges so its background blends into the card colour with no visible box. */
const FEATHER = {
  maskImage:
    "linear-gradient(to right, transparent, #000 5%, #000 95%, transparent), linear-gradient(to bottom, transparent, #000 5%, #000 95%, transparent)",
  WebkitMaskImage:
    "linear-gradient(to right, transparent, #000 5%, #000 95%, transparent), linear-gradient(to bottom, transparent, #000 5%, #000 95%, transparent)",
  maskComposite: "intersect",
  WebkitMaskComposite: "source-in",
} as const;

/** A food photo, centred in the space above the card text. */
function CardPhoto({ src, className }: { src: string; className?: string }) {
  return (
    <div className="flex size-full items-center justify-center px-[5cqw] pt-[9cqw]">
      <div className={cn("max-h-full w-full", className)} style={FEATHER}>
        <AppImage src={src} alt="" className="block h-auto max-h-full w-full object-contain" />
      </div>
    </div>
  );
}

const TRACK_TILE =
  "rounded-[5cqw] bg-white/80 px-[5cqw] py-[4.5cqw] shadow-[0_1.5cqw_5cqw_-2.5cqw_rgba(40,80,160,0.35)]";
const TRACK_CHIPS = ["Move", "Eat", "Weigh", "Water"];

/** The Track card's tiles, built in code (the design's flat tiles, not a picture). They bleed off the right edge. */
function TrackVisual() {
  return (
    <div className="relative size-full overflow-hidden">
      <div className="grid w-[104%] grid-cols-2 items-start gap-[2.2cqw] pt-[19cqw] [&>div]:min-w-0">
        <div className={cn(TRACK_TILE, "min-h-[37cqw]")}>
          <p className="text-[4.4cqw] text-[#3f5f93]">Food</p>
          <p className="mt-[1.5cqw] whitespace-nowrap text-[8.4cqw] font-semibold leading-none text-[#0f2a60]">
            1,250 <span className="text-[4.8cqw]">kcal</span>
          </p>
          <p className="mt-[2.5cqw] text-[4cqw] text-[#3f5f93]">of 2,000 kcal</p>
        </div>
        <div className={cn(TRACK_TILE, "min-h-[37cqw]")}>
          <p className="text-[4.4cqw] text-[#3f5f93]">Weight</p>
          <p className="mt-[1.5cqw] whitespace-nowrap text-[8.4cqw] font-semibold leading-none text-[#0f2a60]">
            72.5 <span className="text-[4.8cqw]">kg</span>
          </p>
          <p className="mt-[3cqw] inline-block whitespace-nowrap rounded-full bg-[#d3e5fc] px-[2.6cqw] py-[1cqw] text-[3.4cqw] text-[#0f2a60]">
            ↓ −1.5 kg this month
          </p>
        </div>
        <div className="rounded-[5cqw] bg-gradient-to-br from-[#0b2a7d] to-[#1c4db5] px-[5cqw] py-[4.5cqw] text-white shadow-[0_1.5cqw_5cqw_-2.5cqw_rgba(11,42,125,0.6)]">
          <p className="text-[4.4cqw] text-white/80">Activity</p>
          <p className="mt-[1.5cqw] whitespace-nowrap text-[8.4cqw] font-semibold leading-none">
            36 <span className="text-[4.8cqw]">min</span>
          </p>
          <p className="mt-[2.5cqw] text-[4cqw] text-white/85">312 kcal burned</p>
        </div>
        <div className={cn(TRACK_TILE, "overflow-hidden")}>
          <p className="text-[6cqw] font-semibold leading-none text-[#0f2a60]">Track</p>
          <p className="mt-[1.5cqw] text-[4.3cqw] text-[#3f5f93]">3 of 4 goals</p>
          <div className="mt-[4cqw] flex gap-[1.6cqw] whitespace-nowrap">
            {TRACK_CHIPS.map((c, i) => (
              <span
                key={c}
                className={cn(
                  "rounded-full px-[2.4cqw] py-[1.2cqw] text-[3.3cqw]",
                  i < 3 ? "bg-[#112c78] text-white" : "bg-[#d3e5fc] text-[#0f2a60]",
                )}
              >
                {c}
              </span>
            ))}
          </div>
        </div>
      </div>
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[24cqw] bg-gradient-to-b from-white to-transparent" />
    </div>
  );
}

function Features() {
  return (
    <section id="features" className={cn(WRAP, "px-6 pb-12 pt-10 md:px-8 md:pb-24 md:pt-20")}>
      <div className="md:text-center">
        <h2 className={cn(H2, "text-[34px] tracking-[-0.06em] md:text-[clamp(44px,5vw,72px)]")}>
          <span className="text-accent-graphic">ForkThis!</span>{" "}
          <span className="font-medium text-black">makes healthy easier</span>
        </h2>
        <p className={cn(SUB, "mt-5 md:mx-auto md:max-w-[46rem] md:text-base")}>
          Recipes, restaurant swaps, and simple tracking for real life. Join our beta and help shape
          what comes next.
        </p>
      </div>
      <div className="-mx-6 mt-8 flex snap-x snap-mandatory gap-2 overflow-x-auto px-6 pb-2 [scrollbar-width:none] md:mx-0 md:mt-14 md:grid md:grid-cols-3 md:overflow-visible md:px-0 md:pb-0 [&>*]:w-[82%] [&>*]:shrink-0 [&>*]:snap-start md:[&>*]:w-auto">
        <FeatureCard
          lead="Cook"
          leadClass="text-[#f26a1b]"
          body="From meal prep to family dinners, find low calorie, high protein recipes that work for your real life."
        >
          <CardPhoto src={`${IMG}/card-cook.webp`} />
        </FeatureCard>
        <FeatureCard
          lead="Hack"
          leadClass="text-[#1d4ba3]"
          body="Restaurant hacks that allow you to eat healthier at the places you already love!"
        >
          <CardPhoto src={`${IMG}/card-hack.webp`} className="scale-[0.86]" />
        </FeatureCard>
        <FeatureCard
          lead="Track"
          leadClass="text-[#14a39e]"
          body="ForkThis! allows you to customize your profile around your goals and move at your own pace by tracking meals, movement, and the habits that matter most to you!"
          className="bg-gradient-to-br from-[#cde7fd] to-[#dcecff]"
        >
          <TrackVisual />
        </FeatureCard>
      </div>
    </section>
  );
}

const HACKS = [
  "Kale Crunch Side, made into an entrée.",
  "Add grilled chicken nuggets (12-count).",
  "2 Texas Pete hot sauces",
];

const BETA_CTA = "mt-6 h-12 w-full justify-center px-6 text-sm md:h-12 md:w-auto md:justify-between md:gap-8";

/** Laptop/desktop (lg and up) keeps the original offset-card layout; the newer design below is for iPad and mobile only. */
function BrowseCard({
  word,
  wordClass,
  image,
  imageClass,
  cardClass,
  cardOffset,
  children,
}: {
  word: string;
  wordClass: string;
  image: string;
  imageClass: string;
  cardClass: string;
  cardOffset: string;
  children: ReactNode;
}) {
  return (
    <div className="relative min-w-0">
      <p
        aria-hidden
        className={cn(
          "relative z-0 text-center text-[92px] leading-[0.82] tracking-[-0.06em] type-numeral md:text-[clamp(120px,12.5vw,190px)]",
          wordClass,
        )}
      >
        {word}
      </p>
      <AppImage
        src={image}
        alt=""
        className={cn("relative z-10 mt-1 md:-mt-[calc(clamp(120px,12.5vw,190px)*0.17)]", imageClass)}
      />
      <div
        className={cn(
          "relative z-20 -mt-10 rounded-[1.75rem] border bg-white p-5 md:mt-0 md:p-8",
          cardOffset,
          cardClass,
        )}
      >
        {children}
      </div>
    </div>
  );
}

function RecipesAndHacks() {
  return (
    <section id="recipes" className="overflow-hidden py-10 md:py-20">
      <div className={cn(WRAP, "hidden gap-20 md:grid-cols-2 md:gap-16 lg:grid")}>
        <BrowseCard
          word="Recipes"
          wordClass="text-[#8798b4] md:left-[1.65vw] md:text-[#b0bacf]"
          image={`${IMG}/chili-full.webp`}
          imageClass="ml-3 w-[21rem] max-w-none md:ml-0 md:w-[98%]"
          cardOffset="ml-3 mr-3 md:-mt-[16.4vw] md:ml-[5%] md:mr-0"
          cardClass="border-brand-navy shadow-[-8px_8px_0_var(--color-brand-navy)] md:shadow-[-18px_17px_0_var(--color-brand-navy)]"
        >
          <h3 className="text-3xl type-body leading-[1.05] tracking-[-0.04em] text-text-primary md:text-[2.15rem]">
            Explore hundreds of <br className="hidden md:inline" />
            flavorful recipes
          </h3>
          <p className="mt-3 text-base type-meta text-text-secondary md:whitespace-nowrap md:text-[clamp(11px,0.93vw,16px)]">
            Making everyday cooking easier, with quick meals, family favorites,{" "}
            <br className="hidden md:inline" />
            meal prep inspiration, and delicious comfort food with a healthier twist.
          </p>
          <a
            href="#contact"
            data-track="try_recipes_beta"
            className={cn(CTA, "mt-5 h-12 bg-primary text-white hover:bg-primary-hover md:mt-8 md:h-16")}
          >
            Try recipes in beta <span aria-hidden>↗</span>
          </a>
        </BrowseCard>
        <BrowseCard
          word="Hacks"
          wordClass="text-accent md:left-[2.65vw] md:text-[#fbd0b8]"
          image={`${IMG}/hacks-box.webp`}
          imageClass="ml-3 w-[20rem] max-w-none md:ml-[17%] md:w-[87.6%]"
          cardOffset="-mt-[60vw] ml-10 mr-0 md:ml-[3%] md:mr-0 md:mt-0"
          cardClass="border-accent-graphic shadow-[-8px_8px_0_#c54a00] md:shadow-[-18px_17px_0_#cc4c00]"
        >
          <h3 className="text-[2rem] type-body leading-[1.02] tracking-[-0.05em] text-text-primary md:text-[2.25rem] md:leading-[1.05] md:tracking-[-0.04em]">
            Same restaurants.
            <br className="md:hidden" /> <span className="text-accent-graphic">Smarter orders.</span>
          </h3>
          <p className="mt-3 text-[14px] leading-[1.3] type-meta text-text-secondary md:text-base md:leading-normal">
            ForkThis! has hundreds of fast food and restaurant hacks with low calorie,
            protein-focused orders to help you stay on track.
          </p>
          <p className="mt-4 flex items-center gap-2 border-b border-border-divider pb-2 text-xs uppercase tracking-[0.04em] text-text-primary md:mt-5 md:pb-3 md:tracking-[0.14em] md:text-text-secondary">
            <Icon name="forkSpoon" size={14} className="hidden text-accent md:block" />
            OrderThis! at Chick-fil-A
          </p>
          <ol className="divide-y divide-border-divider text-[12.5px] type-meta text-text-primary md:text-base">
            {HACKS.map((hack, i) => (
              <li key={hack} className="flex items-center gap-2.5 py-2.5 md:gap-3 md:py-3">
                <span className="text-[22px] font-light text-accent md:text-2xl">
                  {String(i + 1).padStart(2, "0")}
                </span>
                {hack}
              </li>
            ))}
          </ol>
          <a
            href="#contact"
            data-track="try_hacks_beta"
            className={cn(CTA, "mt-5 h-[52px] bg-[#ff6200] text-[11px] font-normal text-white hover:opacity-90 md:mt-5 md:h-16 md:text-base md:font-semibold")}
          >
            Try hacks in beta <span aria-hidden>↗</span>
          </a>
        </BrowseCard>
      </div>

      {/* iPad and mobile only (below lg). */}
      <div className={cn(WRAP, "space-y-16 md:space-y-24 lg:hidden")}>
        {/* Recipes: photo left, copy right on iPad. */}
        <div className="grid items-center gap-1 md:grid-cols-2 md:gap-12">
          <AppImage src={`${IMG}/chili-full.webp`} alt="" className="ml-[calc(-26.5vw-20px)] w-[110vw] max-w-[44rem] [filter:drop-shadow(0_14px_18px_rgba(20,30,60,0.28))] md:mx-auto md:ml-auto md:w-[88%] md:max-w-[26rem]" />
          <div className="px-[8.5%] pt-4 md:px-0 md:pt-0">
            <h2 className="text-[42px] leading-[0.9] tracking-[-0.06em] text-brand-navy type-numeral md:text-[clamp(88px,9.5vw,150px)]">
              Recipes
            </h2>
            <h3 className="mt-4 text-[17px] font-light leading-tight tracking-[-0.02em] text-text-primary md:mt-5 md:text-[22px]">
              Explore hundreds of flavorful recipes
            </h3>
            <p className="mt-3 max-w-md text-sm type-meta text-text-secondary">
              Making everyday cooking easier, with quick meals, family favorites, meal prep inspiration,
              and delicious comfort food with a healthier twist.
            </p>
            <a href="#contact" data-track="try_recipes_beta" className={cn(CTA, BETA_CTA, "bg-brand-navy text-white hover:opacity-90")}>
              Try recipes in beta <span aria-hidden className="hidden md:inline">↗</span>
            </a>
          </div>
        </div>
        {/* Hacks: copy left, photo right on iPad; photo first on mobile. Same box as desktop, uncropped and tilted. */}
        <div className="grid items-center gap-6 md:grid-cols-2 md:gap-12">
          <AppImage src={`${IMG}/hacks-box-full.webp`} alt="" className="my-6 ml-[calc(-1.5vw-20px)] w-[79vw] max-w-[26rem] rotate-[10deg] [filter:drop-shadow(0_14px_18px_rgba(20,30,60,0.28))] md:order-2 md:mx-auto md:my-0 md:w-[82%] md:max-w-[26rem]" />
          <div className="px-[8.5%] md:order-1 md:px-0">
            <h2 className="text-[42px] leading-[0.9] tracking-[-0.06em] text-accent type-numeral md:text-[clamp(88px,9.5vw,150px)]">
              Hacks
            </h2>
            <h3 className="mt-4 text-[17px] font-light leading-tight tracking-[-0.02em] text-text-primary md:mt-5 md:text-xl">
              Same restaurants. Smarter orders.
            </h3>
            <p className="mt-3 max-w-md text-sm type-meta text-text-secondary">
              ForkThis! has hundreds of fast food and restaurant hacks with low calorie,
              protein-focused orders to help you stay on track.
            </p>
            <p className="mt-5 max-w-md border-b border-border-divider pb-2 text-xs uppercase tracking-[0.04em] text-text-primary">
              OrderThis! at Chick-fil-A
            </p>
            <ol className="max-w-md divide-y divide-border-divider text-sm type-meta text-text-primary">
              {HACKS.map((hack, i) => (
                <li key={hack} className="flex items-center gap-3 py-2.5">
                  <span className="text-xl font-light text-accent">{String(i + 1).padStart(2, "0")}</span>
                  {hack}
                </li>
              ))}
            </ol>
            <a href="#contact" data-track="try_hacks_beta" className={cn(CTA, BETA_CTA, "bg-[#ff6200] text-white hover:opacity-90")}>
              Try hacks in beta <span aria-hidden className="hidden md:inline">↗</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

function Eyebrow({ n, label, lineFirst }: { n: string; label: string; lineFirst?: boolean }) {
  return (
    <p className="mb-5 flex items-center gap-3 text-xs uppercase tracking-[0.18em] text-text-secondary md:mb-8">
      <span className="text-accent">{n}</span>
      {lineFirst && <span aria-hidden className="h-px w-12 bg-border-default" />}
      <span>{label}</span>
      {!lineFirst && (
        <span aria-hidden className="h-px flex-1 bg-border-divider md:bg-text-primary" />
      )}
    </p>
  );
}

const TEAM_COPY = [
  "We created ForkThis! with a simple idea in mind: living healthier shouldn’t have to be complicated, overwhelming, or all-consuming. We wanted to bring together the tools, resources, and inspiration people need to make healthier choices, build better habits, and create lasting changes—all in one easy-to-use platform.",
  "ForkThis! was born from two unique perspectives. One comes from someone who has personally experienced significant weight loss and understands firsthand the challenges of making and maintaining long-term lifestyle changes. The other comes from a plastic surgeon who works closely with patients throughout their weight loss and body transformation journeys.",
  "Through these experiences, we recognized something was missing. There are plenty of apps for tracking calories, following meal plans, counting steps, and monitoring workouts. What can be harder to find is practical guidance and useful resources that bring all aspects of a healthier lifestyle together. We wanted to create something different: a platform that adapts to people and their individual needs, rather than expecting everyone to follow the same approach.",
  "Whether you’re simply looking for healthier meal ideas, trying to make smarter choices when eating out, wanting to become more active, working toward weight loss goals, or focused on maintaining the progress you’ve already made, ForkThis! is designed to meet you where you are. For those navigating a more significant transformation, including preparing for or recovering from bariatric surgery or plastic surgery, the app offers resources and guidance to help support those journeys, too.",
  "We believe that a healthier lifestyle isn’t one-size-fits-all, and it doesn’t happen overnight. It’s about finding what works for you, making progress at your own pace, and building habits you can actually stick with. Whether your goals involve small everyday changes or a major life transformation, ForkThis! is here to help make the journey easier, more manageable, and more sustainable.",
];

function Team() {
  return (
    <section
      id="team"
      className="relative z-10 -mt-10 overflow-hidden rounded-t-[3rem] bg-white pb-14 pt-16 md:-mt-12 md:rounded-t-[4rem] md:pb-20 md:pt-24"
    >
      <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-[min(44vw,900px)] translate-x-1/4 items-center md:flex">
        <AppImage
          src={`${IMG}/mission-ramen.webp`}
          alt="A bowl of ramen with shiitake mushrooms and a halved soft-boiled egg"
          className="w-full"
        />
      </div>
      <div className={cn(WRAP, "relative")}>
        <div className="md:max-w-[58%]">
          <Eyebrow n="04" label="The team" />
          <h2 className={cn(H2, "max-w-[19rem] text-[32px] md:max-w-none md:text-[clamp(44px,4.4vw,64px)] md:leading-[1.1]")}>
            Built by a doctor and someone who has lived it.
          </h2>
          <div className="mt-6 space-y-5 text-justify text-sm leading-[1.75] type-meta text-text-primary md:mt-8 md:space-y-8 md:text-[15px] md:leading-[1.85]">
            {TEAM_COPY.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
          {/* Phones: the same bowl, bleeding off the right edge. */}
          <AppImage
            src={`${IMG}/mission-ramen.webp`}
            alt=""
            className="-mr-5 ml-auto mt-8 w-[calc(100%+2.5rem)] max-w-[26rem] md:hidden"
          />
          <p className="mt-7 max-w-[28rem] rounded-2xl bg-[#f6f2ec] p-4 text-xs type-meta text-text-primary md:mt-10 md:rounded-none md:bg-transparent md:p-0 md:text-sm">
            ForkThis! provides general nutrition information, not medical advice. For individual
            health needs, speak with a qualified member of your care team.
          </p>
        </div>
      </div>
    </section>
  );
}

function InfoCard({
  icon,
  title,
  sub,
  tone,
}: {
  icon: ReactNode;
  title: string;
  sub: string;
  tone: string;
}) {
  return (
    <li className="flex items-center gap-4 rounded-3xl border border-border-divider bg-white p-4 shadow-card md:max-w-[26rem] md:rounded-2xl md:p-3.5">
      <span
        aria-hidden
        className={cn(
          "flex size-12 items-center justify-center rounded-2xl md:size-10 md:rounded-xl",
          tone,
        )}
      >
        {icon}
      </span>
      <div>
        <p className="text-base type-button text-text-primary md:text-base">{title}</p>
        <p className="text-sm type-meta text-text-secondary md:text-sm">{sub}</p>
      </div>
    </li>
  );
}

function FaqSection() {
  return (
    <section id="faq" className={cn(WRAP, "px-6 py-12 md:px-8 md:py-24")}>
      <div className="md:max-w-2xl">
        <Eyebrow n="05" label="FAQs" lineFirst />
        <h2 className={cn(H2, "text-[32px] md:text-[clamp(44px,4.4vw,64px)]")}>
          Questions, answered.
        </h2>
        <p className={cn(SUB, "mt-5 md:text-[clamp(12px,1vw,17px)]")}>
          Can&apos;t find what you&apos;re looking for?{" "}
          <a href="#contact" className="underline underline-offset-2 hover:text-text-primary">
            Reach out
          </a>{" "}
          and we&apos;ll help directly.
        </p>
      </div>
      <div className="mt-8 border-t border-border-divider md:mt-12 md:max-w-3xl">
        <Faq />
      </div>
    </section>
  );
}

function Contact() {
  return (
    <section
      id="contact"
      className="relative z-10 px-3 pb-3 pt-3 md:px-6 md:pb-3 md:pt-3"
    >
      <div className="mx-auto rounded-[1.75rem] bg-gradient-to-br from-[#e3f6f6] via-[#f4f7fc] to-[#f3f1fb] py-14 md:py-20">
        <div
          className={cn(
            WRAP,
            "md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] md:items-center md:justify-between md:gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,29rem)]",
          )}
        >
          <div>
            <Eyebrow n="06" label="Beta testers" lineFirst />
            <h2 className={cn(H2, "md:text-[clamp(44px,4.4vw,68px)]")}>
              Help us make
              <br />
              ForkThis! better.
            </h2>
            <p
              className={cn(
                SUB,
                "mt-5 max-w-[21rem] md:max-w-none md:text-[clamp(12px,1vw,17px)] lg:whitespace-nowrap",
              )}
            >
              Be one of our beta testers. Try ForkThis! in your daily routine and tell us what works{" "}
              <br className="hidden lg:inline" />
              and what could be better.
            </p>
            <ul className="mt-6 space-y-3">
              <InfoCard
                tone="bg-icon-well text-icon-well-ink"
                icon={<Icon name="shareEmail" size={20} />}
                title="hello@forkthis.app"
                sub="Write to us anytime"
              />
            </ul>
          </div>
          <div className="mt-8 md:mt-0">
            <ContactForm />
          </div>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  const muted = "text-[#8d99a5]";
  return (
    <footer className="px-3 pb-3 md:px-7 md:pb-7">
      <div className="mx-auto flex flex-col rounded-[1.75rem] bg-[#1b3a6b] py-8 text-white md:min-h-[34rem] md:rounded-[2.25rem] md:py-12">
        <div className="flex flex-1 flex-col justify-between gap-10 px-6 md:gap-12 md:pl-16 md:pr-24">
          <div>
            <Brand reversed />
            <p className={cn("mt-6 max-w-[25rem] text-base type-meta md:mt-8 md:text-[17px]", muted)}>
              Help shape ForkThis! as a beta tester. Explore recipes, restaurant hacks, and everyday
              tracking, then share your feedback.
            </p>
          </div>
          <div className="flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
            <div className="order-1 md:order-2">
              <h3 className="text-2xl type-body">Contact Us</h3>
              <a
                href="mailto:hello@forkthis.app"
                className={cn("block text-sm type-meta hover:text-white md:text-base", muted)}
              >
                hello@forkthis.app
              </a>
            </div>
            <div className="order-2 flex flex-col gap-5 md:order-1">
              <div className="flex gap-3 md:gap-2.5">
                {SOCIALS.map((s) => {
                  const cls =
                    "flex size-12 items-center justify-center rounded-full bg-white text-[#101c3a] md:size-10";
                  return s.href ? (
                    <a key={s.label} href={s.href} aria-label={s.label} className={cls}>
                      {s.icon}
                    </a>
                  ) : (
                    <span key={s.label} aria-hidden className={cls}>
                      {s.icon}
                    </span>
                  );
                })}
              </div>
              <p className={cn("text-xs type-meta md:text-sm", muted)}>
                © {new Date().getFullYear()} ForkThis! — All rights reserved.
              </p>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}

export function LandingPage() {
  return (
    <main className="min-h-dvh overflow-x-clip bg-white max-md:[&_section]:scroll-mt-16">
      <LandingHeader />
      <Hero />
      <Features />
      <RecipesAndHacks />
      <TrackingSection />
      <Team />
      <FaqSection />
      <Contact />
      <Footer />
    </main>
  );
}
