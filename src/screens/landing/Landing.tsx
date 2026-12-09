import type { ReactNode } from "react";
import { AppImage } from "@/components/AppImage";
import { Icon } from "@/components/Icon";
import { Link } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { Brand } from "./Brand";
import { ContactForm } from "./ContactForm";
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
    <section className="relative overflow-hidden pb-14 pt-20 lg:pb-52 lg:pt-[7rem]">
      {/* Mobile: plates sit above the copy. Desktop: they flank the headline. */}
      <div aria-hidden className="relative h-72 lg:static lg:h-0">
        <AppImage
          src={`${IMG}/salad.webp`}
          alt=""
          priority
          className="absolute -left-12 top-0 w-60 -scale-x-100 lg:left-auto lg:scale-x-100 lg:right-0 lg:top-[calc(264px+4vw)] lg:w-[29vw] lg:max-w-[480px]"
        />
        <AppImage
          src={`${IMG}/burger.webp`}
          alt=""
          priority
          className="absolute -right-8 top-24 w-56 lg:left-0 lg:right-auto lg:top-[calc(244px+4vw)] lg:w-[25vw] lg:max-w-[400px]"
        />
      </div>
      <div
        className={cn(
          WRAP,
          "relative flex flex-col items-start text-left lg:items-center lg:text-center",
        )}
      >
        <Link
          to="/"
          aria-label="ForkThis! home"
          className="mb-10 hidden self-center text-brand-navy lg:block lg:[&_img]:h-[clamp(52px,4.56vw,92px)]"
        >
          <Brand />
        </Link>
        <h1 className="text-[36px] leading-[1.05] tracking-[-0.045em] text-brand-navy lg:text-[clamp(56px,6.4vw,100px)] lg:leading-[1.02]">
          <span className="type-body">Healthy can be </span>
          <strong className="type-numeral lg:font-light">hard!</strong>
          <span className="mt-1 block text-[34px] type-body lg:text-[clamp(44px,5.2vw,84px)]">
            We’re here to make it easier.
          </span>
        </h1>
        <p className="mt-6 max-w-md text-base type-meta text-text-secondary lg:mt-14 lg:max-w-[40vw] xl:max-w-[min(44rem,90vw)] lg:text-[clamp(16px,0.93vw,20px)] lg:leading-[1.3]">
          Simple macro tracking, healthy recipes, fast food hacks, movement goals, GLP-1/
          {/* Desktop: break after "GLP-1/" so it sets in two lines like the design. */}
          <br className="hidden lg:inline" />
          peptide calendars, and helpful reminders to keep you on track toward your goals.
        </p>
        <a
          href="#contact"
          data-track="join_beta"
          className={cn(
            CTA,
            "mt-7 w-full bg-brand-navy text-white hover:opacity-90 lg:h-14 lg:w-auto lg:justify-center lg:gap-5 lg:px-10 lg:font-normal",
          )}
        >
          Become a beta tester <span aria-hidden>↗</span>
        </a>
        <p className="mt-5 text-sm type-meta text-text-secondary">
          Help shape ForkThis! Try the beta and share your feedback.
        </p>
      </div>
    </section>
  );
}

const CREAM = "bg-gradient-to-b from-[#cfe6f9] to-[#e9f3fc]";

function FeatureCard({
  lead,
  leadClass,
  body,
  children,
}: {
  lead: string;
  leadClass: string;
  /** A string wraps naturally; an array is the design's exact desktop line breaks. */
  body: string | string[];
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
      <div className="relative px-6 pb-7 pt-4 md:min-h-[10.5rem] md:px-5 md:pb-8">
        <h3 className="text-[2.25rem] font-semibold leading-none tracking-[-0.045em] md:text-[2.5rem]">
          <span className={leadClass}>{lead}</span>
          <span className="text-[#101c3a]">This!</span>
        </h3>
        <p className="mt-3 text-base leading-[1.45] type-meta text-[#4a5063] md:text-[clamp(12px,0.95vw,16px)]">
          {Array.isArray(body)
            ? body.map((line, i) => (
                <span key={i} className="md:whitespace-nowrap">
                  {i > 0 && <br className="hidden md:inline" />}
                  {i > 0 && " "}
                  {line}
                </span>
              ))
            : body}
        </p>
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
          Recipes, restaurant swaps, and simple tracking for real life. Join our beta and help shape
          what comes next.
        </p>
      </div>
      <div className="mt-8 grid gap-3 md:mt-14 md:grid-cols-3">
        <FeatureCard
          lead="Cook"
          leadClass="text-[#e8590c]"
          body="From meal-preps to family dinners, find low calorie, high protein recipes that work for your real life."
        >
          <AppImage src={`${IMG}/card-cook.webp`} alt="" className="mx-auto block w-full max-w-[28rem]" />
        </FeatureCard>
        <FeatureCard
          lead="Hack"
          leadClass="text-[#1d4ba3]"
          body="Restaurant hacks that allow you to eat healthier at the places you already love!"
        >
          <AppImage src={`${IMG}/card-hack.webp`} alt="" className="mx-auto block w-full max-w-[28rem]" />
        </FeatureCard>
        <FeatureCard
          lead="Track"
          leadClass="text-[#14a39e]"
          body="ForkThis! allows you to customize your profile around your goals and move at your own pace by tracking meals, movement, and the habits that matter most to you!"
        >
          <AppImage
            src={`${IMG}/card-track.webp`}
            alt="Food, weight, activity and goal tracking cards"
            className="mx-auto block w-full max-w-[28rem]"
          />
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

const BETA_CTA = "mt-6 h-12 px-6 text-sm md:h-12 md:justify-between md:gap-8";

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
          image={`${IMG}/chili.webp`}
          imageClass="ml-3 w-[21rem] max-w-none md:ml-0 md:w-[98%]"
          cardOffset="ml-3 mr-3 md:-mt-[1.5vw] md:ml-[5%] md:mr-0"
          cardClass="border-brand-navy shadow-[-8px_8px_0_var(--color-brand-navy)] md:shadow-[-18px_17px_0_var(--color-brand-navy)]"
        >
          <h3 className="text-3xl type-body leading-[1.05] tracking-[-0.04em] text-text-primary md:text-[2.15rem]">
            Elevate your favorite foods <br className="hidden md:inline" />
            with a healthy twist
          </h3>
          <p className="mt-3 text-base type-meta text-text-secondary md:whitespace-nowrap md:text-[clamp(11px,0.93vw,16px)]">
            Unlike other meal plans, ForkThis! gives you hundreds of flavorful recipes{" "}
            <br className="hidden md:inline" />
            and endless options, so you never get bored.
          </p>
          <Link
            to="/recipes"
            data-track="browse_recipes"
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
          wordClass="text-accent md:left-[2.65vw] md:text-[#fbd0b8]"
          image={`${IMG}/hacks-box.webp`}
          imageClass="ml-3 w-[20rem] max-w-none md:ml-[17%] md:w-[87.6%]"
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
            data-track="order_this"
            className={cn(
              CTA,
              "mt-5 h-[52px] w-full bg-[#ff6200] pr-5 text-[11px] font-normal text-white hover:opacity-90 md:mt-5 md:h-16 md:text-base md:font-semibold",
            )}
          >
            Order This! <span aria-hidden>↗</span>
          </Link>
        </BrowseCard>
      </div>

      {/* iPad and mobile only (below lg). */}
      <div className={cn(WRAP, "space-y-16 md:space-y-24 lg:hidden")}>
        {/* Recipes: photo left, copy right on iPad. */}
        <div className="grid items-center gap-6 md:grid-cols-2 md:gap-12">
          <AppImage src={`${IMG}/chili.webp`} alt="" className="mx-auto w-[88%] md:w-full md:max-w-[34rem]" />
          <div>
            <h2 className="text-[56px] leading-[0.9] tracking-[-0.06em] text-brand-navy type-numeral md:text-[clamp(88px,9.5vw,150px)]">
              Recipes
            </h2>
            <h3 className="mt-5 text-xl type-body leading-tight tracking-[-0.02em] text-text-primary md:text-[22px]">
              Explore hundreds of flavorful recipes for every kind of day
            </h3>
            <p className="mt-3 max-w-md text-sm type-meta text-text-secondary">
              From quick meals and family dinners to meal prep, comfort food, and healthier takes on
              the foods you already love.
            </p>
            <a href="#contact" data-track="try_recipes_beta" className={cn(CTA, BETA_CTA, "bg-brand-navy text-white hover:opacity-90")}>
              Try recipes in beta <span aria-hidden>↗</span>
            </a>
          </div>
        </div>
        {/* Hacks: copy left, photo right on iPad; photo first on mobile. */}
        <div className="grid items-center gap-6 md:grid-cols-2 md:gap-12">
          <AppImage src={`${IMG}/hacks-m.webp`} alt="" className="-mx-5 w-[calc(100%+2.5rem)] max-w-none md:hidden" />
          <div className="md:order-1">
            <h2 className="text-[56px] leading-[0.9] tracking-[-0.06em] text-accent type-numeral md:text-[clamp(88px,9.5vw,150px)]">
              Hacks
            </h2>
            <h3 className="mt-5 text-xl type-body leading-tight tracking-[-0.02em] text-text-primary">
              Same cravings. A better fit.
            </h3>
            <p className="mt-3 max-w-md text-sm type-meta text-text-secondary">
              ForkThis! has hundreds of fast-food and restaurant hacks with low calorie,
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
              Try hacks in beta <span aria-hidden>↗</span>
            </a>
          </div>
          <AppImage src={`${IMG}/hacks-box.webp`} alt="" className="hidden w-full md:order-2 md:block" />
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
  "We created ForkTHIS! to make healthy living simpler, more realistic, and sustainable for everyone. By combining the best features of nutrition, fitness, and wellness resources into one easy-to-use platform, we’re taking the guesswork out of building a healthier lifestyle.",
  "ForkTHIS! was born from two unique perspectives: someone who has personally experienced significant weight loss and the challenges of maintaining long-term lifestyle changes, and a plastic surgeon who supports patients before, during, and after their weight-loss journeys.",
  "Together, we recognized a gap. While countless resources exist for tracking calories, managing diets, and monitoring fitness, few provide the guidance and flexibility needed to support every stage of a person’s health journey. We wanted to change that by creating a platform that meets people where they are, regardless of their experience, starting point, or goals.",
  "Whether you’re looking to eat better, move more, build healthier habits, lose weight, maintain your progress, or prepare for and recover from bariatric or body-contouring surgery, ForkTHIS! brings the tools you need together in one place.",
  "From small everyday changes to major life transformations, our mission is to make healthy living easier to understand, personalize, and maintain—at every stage of life.",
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
          <Eyebrow n="04" label="The team" />
          <h2 className={cn(H2, "md:text-[clamp(44px,4.4vw,64px)] md:leading-[1.1]")}>
            Built by a doctor and someone who has lived it.
          </h2>
          <AppImage
            src={`${IMG}/mission-ramen-full.webp`}
            alt=""
            className="mx-auto mt-6 w-[78%] md:hidden"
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
            <Eyebrow n="05" label="Beta testers" lineFirst />
            <h2 className={cn(H2, "md:text-[clamp(44px,4.4vw,68px)]")}>
              Help us make
              <br />
              ForkThis! better.
            </h2>
            <p
              className={cn(
                SUB,
                "mt-5 max-w-[21rem] md:max-w-none md:whitespace-nowrap md:text-[clamp(12px,1vw,17px)]",
              )}
            >
              Be one of our beta testers. Try ForkThis! in your daily routine and tell us what works{" "}
              <br className="hidden md:inline" />
              and what could be better.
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
