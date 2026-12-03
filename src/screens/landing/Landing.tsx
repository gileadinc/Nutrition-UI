import type { ReactNode } from "react";
import { AppImage } from "@/components/AppImage";
import { Icon } from "@/components/Icon";
import { Link } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { Brand } from "./Brand";
import { ContactForm } from "./ContactForm";
import { BetaSignupButton } from "./BetaSignup";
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
  { label: "Telegram", href: "", icon: <Icon name="shareMessage" size={20} /> },
  { label: "Instagram", href: "", icon: <Icon name="shareInstagram" size={20} /> },
  { label: "Facebook", href: "", icon: <span className="type-numeral">f</span> },
];

function Hero() {
  return (
    <section className="relative overflow-hidden pb-14 pt-20 md:pb-52 md:pt-[18rem]">
      {/* Mobile: plates sit above the copy. Desktop: they flank the headline. */}
      <div aria-hidden className="relative h-72 md:static md:h-0">
        <AppImage
          src={`${IMG}/salad.webp`}
          alt=""
          priority
          className="absolute -left-12 top-0 w-60 -scale-x-100 md:left-auto md:scale-x-100 md:right-0 md:top-[440px] md:w-[29vw] md:max-w-[480px]"
        />
        <AppImage
          src={`${IMG}/burger.webp`}
          alt=""
          priority
          className="absolute -right-8 top-24 w-56 md:left-0 md:right-auto md:top-[420px] md:w-[25vw] md:max-w-[400px]"
        />
      </div>
      <div
        className={cn(
          WRAP,
          "relative flex flex-col items-start text-left md:items-center md:text-center",
        )}
      >
        <h1 className="text-[36px] leading-[1.05] tracking-[-0.045em] text-brand-navy md:text-[clamp(56px,6.4vw,100px)] md:leading-[1.02]">
          <span className="type-body">Healthy can be </span>
          <strong className="type-numeral md:font-light">hard!</strong>
          <span className="mt-1 block text-[34px] type-body md:text-[clamp(44px,5.2vw,84px)]">
            We’re here to make it easier.
          </span>
        </h1>
        <p className="mt-6 max-w-md text-base type-meta text-text-secondary md:mt-14 md:max-w-[min(44rem,90vw)] md:text-[clamp(16px,0.93vw,20px)] md:leading-[1.3]">
          Simple macro tracking, healthy recipes, fast food hacks, movement goals, GLP-1/
          {/* Desktop: break after "GLP-1/" so it sets in two lines like the design. */}
          <br className="hidden md:inline" />
          peptide calendars, and helpful reminders to keep you on track toward your goals.
        </p>
        <div className="mt-7 flex w-full flex-wrap items-center gap-6 md:w-auto md:justify-center">
          <BetaSignupButton
            className={cn(
              CTA,
              "w-full bg-primary text-white hover:bg-primary-hover md:h-14 md:w-auto md:justify-center md:gap-5 md:px-10 md:text-base md:font-normal",
            )}
          >
            Sign up as beta tester <span aria-hidden>↗</span>
          </BetaSignupButton>
        </div>
        <p className="mt-5 text-sm type-meta text-text-secondary">
          It&apos;s all free.
          <br className="md:hidden" /> Join the beta to be among the first to try ForkThis!
        </p>
      </div>
    </section>
  );
}

const CREAM = "bg-[#fef5ec]";

function FeatureCard({
  lead,
  leadClass,
  body,
  children,
}: {
  lead: string;
  leadClass: string;
  body: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "relative flex min-h-[30rem] flex-col overflow-hidden rounded-[1.5rem] md:min-h-[40.5rem]",
        CREAM,
      )}
    >
      <div className="relative flex-1">{children}</div>
      <div className="relative px-6 pb-7 pt-4 md:px-5 md:pb-8">
        <h3 className="text-[2.25rem] font-semibold leading-none tracking-[-0.045em] md:text-[2.5rem]">
          <span className={leadClass}>{lead}</span>
          <span className="text-[#101c3a]">This!</span>
        </h3>
        <p className="mt-3 max-w-[30rem] text-base leading-[1.45] type-meta text-[#4a5063]">{body}</p>
      </div>
    </div>
  );
}

/** Four small progress cards, tilted like the design's TrackThis! illustration. */
function TrackWidgets() {
  const WIDGET = "absolute rounded-[1.4rem] shadow-[0_8px_24px_rgba(120,60,20,0.14)]";
  return (
    <div aria-hidden className="relative mx-auto mt-6 h-[19rem] w-full max-w-[28rem] md:h-[22rem]">
      <div className={cn(WIDGET, "left-[1%] top-[6%] w-[52%] -rotate-[6deg] bg-[#fff7ee] p-3.5")}>
        <div className="flex items-center gap-2.5">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#ff9a1f] text-white">
            <Icon name="forkSpoon" size={20} />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-[#3b2a1b]">Food</p>
            <p className="text-xl font-semibold leading-none text-[#3b2a1b]">1,250</p>
            <p className="text-[9px] text-[#8a7560]">of 2,000 kcal</p>
          </div>
          <svg viewBox="0 0 36 36" className="ml-auto size-11 shrink-0 -rotate-90">
            <circle cx="18" cy="18" r="14" fill="none" stroke="#fde9cc" strokeWidth="5" />
            <circle
              cx="18"
              cy="18"
              r="14"
              fill="none"
              stroke="#ff9a1f"
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray="88"
              strokeDashoffset="33"
            />
          </svg>
        </div>
      </div>
      <div className={cn(WIDGET, "right-[0%] top-[2%] w-[47%] rotate-[5deg] bg-[#fff7ee] p-3.5")}>
        <div className="flex items-center gap-2">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#18c15c] text-white">
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="5" y="4" width="14" height="16" rx="3" />
              <path d="M9 9h6" strokeLinecap="round" />
            </svg>
          </span>
          <div>
            <p className="text-[11px] font-semibold text-[#3b2a1b]">Weight</p>
            <p className="text-lg font-semibold leading-none text-[#3b2a1b]">72.5 kg</p>
          </div>
        </div>
        <div className="mt-1.5 flex items-end justify-between gap-2">
          <p className="text-[9px] text-[#8a7560]">-1.5 kg this month</p>
          <svg viewBox="0 0 48 22" className="h-6 w-12 shrink-0" fill="none">
            <path d="M1 3 C10 4 14 12 24 12 S40 14 47 19" stroke="#18c15c" strokeWidth="2" strokeLinecap="round" />
            <path d="M1 3 C10 4 14 12 24 12 S40 14 47 19 V22 H1Z" fill="#18c15c" opacity="0.15" />
          </svg>
        </div>
      </div>
      <div
        className={cn(
          WIDGET,
          "left-[0%] top-[38%] w-[68%] -rotate-[5deg] bg-gradient-to-br from-[#16794a] to-[#0b5233] p-4 text-white",
        )}
      >
        <div className="flex items-center gap-3">
          <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-[#c9f24a] text-[#0b5233]">
            <svg viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="14" cy="4.5" r="1.8" />
              <path d="M9 21l3-6 3 1.5V21M12 15l-1.5-4.5L8 12l-2.5 3M10.5 10.5l3-1.5 2.5 3 3 .5" />
            </svg>
          </span>
          <div>
            <p className="text-sm font-semibold">Activity</p>
            <p className="text-2xl font-semibold leading-none">8,320</p>
            <p className="mt-0.5 text-[10px] opacity-80">of 10,000 steps</p>
          </div>
        </div>
        <div className="mt-3 flex items-end gap-1">
          {["#a7e23a", "#a7e23a", "#b5ea3a", "#c9f24a", "#dcf53f", "#f1ef2d"].map((c, i) => (
            <span key={i} className="flex-1 rounded-full" style={{ background: c, height: 8 + i * 3 }} />
          ))}
        </div>
      </div>
      <div className={cn(WIDGET, "bottom-[4%] right-[0%] w-[39%] rotate-[6deg] bg-[#fff7ee] p-3.5")}>
        <div className="flex items-center gap-2">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#ff4b3e] text-white">
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="8" />
              <circle cx="12" cy="12" r="4" />
              <circle cx="12" cy="12" r="0.8" fill="currentColor" />
            </svg>
          </span>
          <div>
            <p className="text-[11px] font-semibold text-[#3b2a1b]">Track</p>
            <p className="text-[9px] text-[#8a7560]">3 of 4 goals</p>
          </div>
        </div>
        <div className="mt-2.5 flex gap-1.5">
          {[true, true, true, false].map((done, i) => (
            <span
              key={i}
              className={cn(
                "grid size-5 place-items-center rounded-full border-2 border-[#ff4b3e] text-white",
                done && "bg-[#ff4b3e]",
              )}
            >
              {done && (
                <svg viewBox="0 0 12 12" className="size-3" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M2.5 6.5l2.2 2.2 4.8-5" />
                </svg>
              )}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function Features() {
  return (
    <section id="features" className={cn(WRAP, "px-6 py-12 md:px-8 md:py-24")}>
      <div className="md:text-center">
        <h2 className={cn(H2, "tracking-[-0.06em] md:text-[clamp(44px,5vw,72px)]")}>
          <span className="text-accent-graphic">ForkThis!</span>{" "}
          <span className="font-medium text-black">makes healthy easier</span>
        </h2>
        <p className={cn(SUB, "mt-5 md:mx-auto md:max-w-[46rem] md:text-base")}>
          FREE: Explore healthy recipes, discover smarter restaurant picks, and create your free
          profile to unlock everything ForkThis! has to offer.
        </p>
      </div>
      <div className="mt-8 grid gap-3 md:mt-14 md:grid-cols-3">
        <FeatureCard
          lead="Cook"
          leadClass="text-[#e8590c]"
          body="We make healthy cooking at home simple. Low calorie, high protein meals, step-by-step instructions, and downloadable shopping lists."
        >
          <AppImage src={`${IMG}/card-cook.webp`} alt="" className="mx-auto block w-full max-w-[28rem]" />
        </FeatureCard>
        <FeatureCard
          lead="Hack"
          leadClass="text-[#1d4ba3]"
          body="Stay on track even when you’re eating out: higher-protein, lower calorie menu hacks that still taste great!"
        >
          <AppImage src={`${IMG}/card-hack.webp`} alt="" className="mx-auto block w-full max-w-[28rem]" />
        </FeatureCard>
        <FeatureCard
          lead="Track"
          leadClass="text-[#14a39e]"
          body="Your goals. Your pace. Track your meals, protein, movement, and habits. This is about you."
        >
          <TrackWidgets />
        </FeatureCard>
      </div>
    </section>
  );
}

function BrowseCard({
  word,
  wordClass,
  image,
  imageClass,
  mobileImage,
  mobileImageClass,
  cardClass,
  cardOffset,
  children,
}: {
  word: string;
  wordClass: string;
  image: string;
  imageClass: string;
  /** Separate photo crop for small screens (hidden from md up). */
  mobileImage?: string;
  mobileImageClass?: string;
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
      {mobileImage && (
        <AppImage
          src={mobileImage}
          alt=""
          className={cn("relative z-10 mt-1 md:hidden", mobileImageClass)}
        />
      )}
      <AppImage
        src={image}
        alt=""
        className={cn(
          "relative z-10 mt-1 md:-mt-[3.6rem]",
          mobileImage && "hidden md:block",
          imageClass,
        )}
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

const HACKS = [
  "Kale Crunch Side, made into an entrée.",
  "Add grilled chicken nuggets (12-count).",
  "2 Texas Pete hot sauces",
];

function RecipesAndHacks() {
  return (
    <section id="recipes" className="overflow-hidden py-10 md:py-20">
      <div className={cn(WRAP, "grid gap-20 md:grid-cols-2 md:gap-16")}>
        <BrowseCard
          word="Recipes"
          wordClass="text-[#8798b4] md:text-[#b0bacf]"
          image={`${IMG}/chili.webp`}
          imageClass="ml-3 w-[21rem] max-w-none md:ml-0 md:w-[98%]"
          cardOffset="ml-3 mr-3 md:ml-[5%] md:mr-0"
          cardClass="border-brand-navy shadow-[-8px_8px_0_var(--color-brand-navy)] md:shadow-[-18px_17px_0_var(--color-brand-navy)]"
        >
          <h3 className="text-3xl type-body leading-[1.05] tracking-[-0.04em] text-text-primary md:text-[2.15rem]">
            Elevate your favorite foods with a healthy twist
          </h3>
          <p className="mt-3 text-base type-meta text-text-secondary">
            Unlike other meal plans, ForkThis! gives you hundreds of flavorful recipes and endless
            options, so you never get bored.
          </p>
          <Link
            to="/recipes"
            className={cn(
              CTA,
              "mt-5 h-12 w-full bg-primary pr-5 text-white hover:bg-primary-hover md:mt-8 md:h-16",
            )}
          >
            Browse recipes <span aria-hidden>↗</span>
          </Link>
        </BrowseCard>
        <BrowseCard
          word="Hacks"
          wordClass="text-accent md:text-[#fbd0b8]"
          image={`${IMG}/hacks-box.webp`}
          mobileImage={`${IMG}/hacks-m.webp`}
          mobileImageClass="-ml-[33px] -mt-9 w-[115vw] max-w-none"
          imageClass="ml-3 w-[20rem] max-w-none md:-mt-20 md:ml-[2%] md:w-[84%]"
          cardOffset="-mt-[60vw] ml-10 mr-0 md:ml-[3%] md:mr-0 md:mt-0"
          cardClass="border-accent-graphic shadow-[-8px_8px_0_#c54a00] md:shadow-[-18px_17px_0_#cc4c00]"
        >
          <h3 className="text-[2rem] type-body leading-[1.02] tracking-[-0.05em] text-text-primary md:text-[2.25rem] md:leading-[1.05] md:tracking-[-0.04em]">
            Same cravings.
            <br className="md:hidden" /> <span className="text-accent-graphic">A better fit.</span>
          </h3>
          <p className="mt-3 text-[14px] leading-[1.3] type-meta text-text-secondary md:text-base md:leading-normal">
            ForkThis! has hundreds of fast-food and restaurant hacks with low calorie,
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
          <Link
            to="/fast-hacks"
            className={cn(
              CTA,
              "mt-5 h-[52px] w-full bg-[#ff6200] pr-5 text-[11px] font-normal text-white hover:opacity-90 md:mt-5 md:h-16 md:text-base md:font-semibold",
            )}
          >
            Order This! <span aria-hidden>↗</span>
          </Link>
        </BrowseCard>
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
  "Our mission is to make wellness feel realistic, flexible, and sustainable. ForkTHIS! brings together food, movement, progress, habits, and everyday lifestyle tracking in one place, with tools designed to meet people wherever they are. ForkTHIS! was created from two perspectives that rarely come together in one wellness platform: someone who has personally lost the weight and lived through the realities of long-term lifestyle change, and a plastic surgeon who cares for patients before, during, and after weight loss.",
  "Together, we saw the same gap. There were plenty of tools focused on dieting, calorie counting, rigid meal plans, or chasing a number on the scale, but far fewer designed to support the entire journey—from preparing for bariatric surgery or skin removal surgery, to active weight loss, recovery, maintenance, and simply building a healthier lifestyle.",
  "But ForkTHIS! was never meant only for people going through major weight loss or surgery. It was also created for everyday people who simply want to eat better, move more, build healthier habits, or make more informed choices without completely overhauling their lives. Whether you’re trying to lose weight, preparing for surgery, recovering after surgery, maintaining your progress, improving your nutrition, becoming more active, or simply trying to make healthier choices day to day, ForkTHIS! is built to fit into real life.",
  "From major transformations to small everyday changes- and every stage in between- ForkTHIS! is designed to make healthy living easier to understand, easier to personalize, and easier to stick with.",
];

function Team() {
  return (
    <section
      id="team"
      className="relative z-10 -mt-10 overflow-hidden rounded-t-[3rem] bg-white py-14 md:-mt-12 md:min-h-[calc(150px+min(42vw,640px)*1.45)] md:rounded-t-[4rem] md:pb-14 md:pt-48"
    >
      <AppImage
        src={`${IMG}/mission-ramen.webp`}
        alt="A bowl of ramen with sliced pork, mushrooms, greens and a soft-boiled egg"
        className="pointer-events-none absolute right-0 top-[150px] hidden w-[min(42vw,640px)] md:block"
      />
      <div className={cn(WRAP, "relative")}>
        <div className="md:max-w-[58%]">
          <Eyebrow n="04" label="Our mission" />
          <h2 className={cn(H2, "md:text-[clamp(44px,4.4vw,64px)] md:leading-[1.1]")}>
            Built by a doctor and someone who has lived it.
          </h2>
          <AppImage
            src={`${IMG}/mission-ramen.webp`}
            alt=""
            className="-mr-5 ml-auto mt-6 w-[75%] md:hidden"
          />
          <div className="mt-6 space-y-5 text-justify text-[15px] leading-[1.85] type-meta text-text-primary md:mt-8 md:space-y-8">
            {TEAM_COPY.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
          <p className="mt-10 max-w-[28rem] text-sm italic type-meta text-text-primary">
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
            "md:grid md:grid-cols-[1fr_minmax(0,29rem)] md:items-center md:justify-between md:gap-12",
          )}
        >
          <div>
            <Eyebrow n="05" label="Contact us" lineFirst />
            <h2 className={cn(H2, "md:text-[clamp(44px,4.4vw,68px)]")}>
              Help us make
              <br />
              ForkThis! better.
            </h2>
            <p className={cn(SUB, "mt-5 max-w-[21rem] md:max-w-[36rem] md:text-base")}>
              Have a question, a restaurant you’d like us to add, or an idea for a new recipe or tool?
              Tell us what would make ForkThis! more useful to you.
            </p>
            <ul className="mt-6 space-y-3">
              <InfoCard
                tone="bg-icon-well text-icon-well-ink"
                icon={<Icon name="shareEmail" size={20} />}
                title="hello@forkthis.app"
                sub="Write to us anytime"
              />
              <InfoCard
                tone="bg-primary-soft text-brand-navy"
                icon={<Icon name="location" size={20} />}
                title="Remote-first team"
                sub="Built across time zones"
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
  const muted = "text-[#8d96b3]";
  return (
    <footer className="px-3 pb-3 md:px-6 md:pb-6">
      <div className="mx-auto flex flex-col rounded-[1.75rem] bg-text-primary px-0 py-8 text-white md:min-h-[32rem] md:py-14">
        <div
          className={cn(WRAP, "flex flex-1 flex-col justify-between gap-10 px-6 md:gap-12 md:px-8")}
        >
          <div>
            <Brand reversed />
            <p className={cn("mt-6 max-w-[22rem] text-base type-meta md:mt-8 md:text-base", muted)}>
              ForkThis! makes healthy living easier with recipes, restaurant hacks, and simple food,
              movement, and habit tracking—all free, all at your pace.
            </p>
          </div>
          <div className="flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
            <div className="order-1 md:order-2">
              <h3 className="text-2xl type-body md:text-xl">Contact Us</h3>
              <p className={cn("mt-3 text-sm type-meta md:mt-2 md:text-sm", muted)}>
                Questions or ideas?
              </p>
              <a
                href="mailto:hello@forkthis.app"
                className={cn("block text-sm type-meta hover:text-white md:text-sm", muted)}
              >
                hello@forkthis.app
              </a>
            </div>
            <div className="order-2 flex flex-col gap-8 md:order-1 md:flex-row md:items-center md:gap-12">
              <div className="flex gap-3 md:gap-2.5">
                {SOCIALS.map((s) => {
                  const cls =
                    "flex size-12 items-center justify-center rounded-full bg-white text-text-primary md:size-10";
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
              <p className={cn("text-sm type-meta", muted)}>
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
    <main className="min-h-dvh overflow-x-clip bg-white">
      <LandingHeader />
      <Hero />
      <Features />
      <RecipesAndHacks />
      <TrackingSection />
      <Team />
      <div aria-hidden className="h-[3px] bg-teal-500" />
      <Contact />
      <Footer />
    </main>
  );
}
