"use client";

import { useMemo, useState } from "react";
import {
  AllergenPanel,
  AskPills,
  AsideSection,
  CenteredShell,
  CounterScript,
  DetailJumpSection,
  DetailPage,
  DetailPageSkeleton,
  LimitedCheckNote,
  FooterAction,
  GUIDANCE_TIP,
  HackCompare,
  HackReasons,
  HowItCompares,
  InfoTips,
  MacroBento,
  MacroDonut,
  MedicalNote,
  PhoneSectionTitle,
  PrimaryButton,
  RelatedHeading,
  RestaurantNote,
  SaveHeartButton,
  SecondaryButton,
  SimilarCard,
  StatePanel,
  SurgeryNote,
  WhyItWorks,
  relatedItems,
  usePortionSheet,
  useRecoveringFromSurgery,
} from "@/components";
import { getErrorMessage } from "@/lib/api";
import { useIsDesktop } from "@/lib/hooks";
import { useParams } from "@/lib/nav";
import { fitFor, fitsToday } from "@/lib/nutrition";
import {
  useDayBudget,
  useFastHack,
  useAllFastHacks,
  useMenuItem,
  useProfile,
  useSaved,
} from "@/lib/store";
import { isLimitedCheck, menuItemToHack, toHackVM } from "./adapt";

export function HackDetailScreen() {
  const { id = "" } = useParams<{ id: string }>();
  const hack = useFastHack(id);
  // Search returns restaurant menu items; fall back to one when the id is not a fast hack.
  const fallbackMenu = useMenuItem(hack.error && !hack.data ? id : null);
  const menu = useMenuItem(
    hack.data && typeof hack.data.menuItemId === "string" ? hack.data.menuItemId : null,
  );
  const list = useAllFastHacks();
  const saved = useSaved();
  const { profile } = useProfile();
  const { budget } = useDayBudget();
  const surgery = useRecoveringFromSurgery();
  const portion = usePortionSheet({ context: "fork" });
  const isDesktop = useIsDesktop();
  const [orderOpen, setOrderOpen] = useState(false);
  const all = useMemo(() => (list.data?.items ?? []).map((h) => toHackVM(h)), [list.data]);

  const loading =
    (hack.isLoading && !hack.data) ||
    (!!hack.error && fallbackMenu.isLoading && !fallbackMenu.data);
  if (loading) return <DetailPageSkeleton />;

  const h = hack.data
    ? toHackVM(hack.data, menu.data)
    : fallbackMenu.data
      ? menuItemToHack(fallbackMenu.data)
      : null;
  if (!h)
    return (
      <CenteredShell>
        <StatePanel
          icon="search"
          title="That hack isn't here"
          body={
            hack.error && !fallbackMenu.error
              ? "It may have been removed from the catalogue, or the link may be out of date."
              : hack.error
                ? getErrorMessage(hack.error)
                : "It may have been removed from the catalogue, or the link may be out of date."
          }
          primary={{ label: "Browse Fast Hacks", to: "/fast-hacks" }}
          secondary={{ label: "Go to Home", to: "/home" }}
        />
      </CenteredShell>
    );

  const related = relatedItems(
    { ...h, category: h.restaurantId },
    all.map((x) => ({ ...x, category: x.restaurantId })),
    (x) => [...x.goalTags, ...x.tags],
  );
  const isSaved = saved.isSaved("fast_hack", h.id);
  // Opening by id carries no dietary check; the filtered list does.
  const limited = isLimitedCheck(h) || all.some((x) => x.id === h.id && isLimitedCheck(x));
  const humanGoal = (t: string) => t.replace(/[_-]+/g, " ").replace(/^./, (c) => c.toUpperCase());
  const firstSentence = (text: string) => {
    const end = text.search(/[.!?](\s|$)/);
    return end === -1 ? text : text.slice(0, end + 1);
  };
  const intro = h.swaps.length > 0 ? h.swaps.join(" · ") : h.outcome || h.description;

  const toggleSaved = () =>
    void saved.toggle({
      itemType: "fast_hack",
      itemId: h.id,
      title: h.title,
      subtitle: h.restaurant,
    });
  const fewer = h.usual ? h.usual.calories - h.calories : 0;
  const reasons = h.why ? [h.why] : [];
  const benefits = h.goalTags.map(humanGoal);
  const hasReasons = reasons.length > 0 || benefits.length > 0;
  const script = h.orderScript.length > 0 && (
    <CounterScript
      lines={h.orderScript}
      restaurant={h.restaurant}
      orderOpen={orderOpen}
      onOrderOpen={setOrderOpen}
    />
  );
  const surgeryNote = surgery && (
    <SurgeryNote>
      Follow your care team&apos;s guidance on how much to eat, and log the portion you actually
      have.
    </SurgeryNote>
  );
  const sections = [
    { id: "order", label: "Order" },
    ...(hasReasons ? [{ id: "why", label: "Why It Works" }] : []),
    ...(h.usual && h.calories > 0 ? [{ id: "compare", label: "Compare" }] : []),
    ...(related.length > 0 ? [{ id: "similar", label: "Similar" }] : []),
  ];

  return (
    <>
      <DetailPage
        image={h.image}
        badge={h.badge || undefined}
        title={h.title}
        subtitle={h.restaurant || undefined}
        lede={firstSentence(h.description) || undefined}
        phoneSections={isDesktop ? undefined : sections}
        phoneSection="HackThis!"
        phoneFacts={[h.restaurant, h.distanceMi !== null ? `${h.distanceMi}mi` : ""]
          .filter(Boolean)
          .join(" · ")}
        phoneActions={
          <SaveHeartButton
            pressed={isSaved}
            onToggle={toggleSaved}
            label={`Save ${h.title}`}
            size={20}
            className="size-10 shrink-0 border border-border-default shadow-none"
          />
        }
        stats={[
          { value: String(h.calories), unit: "kcal", label: "Calories" },
          { value: String(h.protein), unit: "g", label: "Protein" },
          { value: String(h.carbs), unit: "g", label: "Carbs" },
        ]}
        backLabel="Fast Hacks"
        fallbackRoute="/fast-hacks"
        fit={fitFor(h, budget)}
        meta={h.distanceMi !== null ? [{ icon: "location", label: `${h.distanceMi} mi away` }] : []}
        aside={
          isDesktop ? (
            <>
              <AsideSection title="Where the Calories Come From">
                <MacroDonut
                  macros={{ protein: h.protein, carbs: h.carbs, fat: h.fat }}
                  total={h.calories}
                  variant="detail"
                />
              </AsideSection>
              {h.usual && h.calories > 0 && (
                <HowItCompares
                  intro={`Your order against the usual one${h.restaurant ? ` at ${h.restaurant}` : ""}.`}
                  yours={{ name: h.title, calories: h.calories, protein: h.protein }}
                  baseline={h.usual}
                />
              )}
            </>
          ) : (
            <MacroBento
              unit="order"
              calories={h.calories}
              protein={h.protein}
              carbs={h.carbs}
              fat={h.fat}
              note={
                h.usual && fewer > 0 ? (
                  <>
                    <b className="type-button">{fewer}kcal fewer</b> than {h.usual.name}
                  </>
                ) : undefined
              }
            />
          )
        }
        footer={
          <>
            {isDesktop ? (
              <FooterAction caption={isSaved ? "In My Profile · Saved" : "Keep it for later"}>
                <SecondaryButton label={isSaved ? "Saved" : "Save"} onPress={toggleSaved} />
              </FooterAction>
            ) : (
              h.orderScript.length > 0 && (
                <FooterAction caption="Large text to read out">
                  <SecondaryButton label="Show order" onPress={() => setOrderOpen(true)} />
                </FooterAction>
              )
            )}
            <FooterAction caption="Add it to today's log">
              <PrimaryButton
                label="LogThis!"
                onPress={() =>
                  portion.open({
                    id: h.id,
                    title: h.title,
                    subtitle: h.restaurant,
                    calories: h.calories,
                    protein: h.protein,
                    carbs: h.carbs,
                    fat: h.fat,
                    sourceType: hack.data ? "fast_hack" : "menu_item",
                  })
                }
              />
            </FooterAction>
          </>
        }
      >
        {isDesktop ? (
          <>
            {limited && <LimitedCheckNote />}
            <AllergenPanel allergens={h.allergens} userAllergies={profile?.allergies ?? []} conflicts={h.dietaryConflicts} checkWith="the restaurant" />
            {script}
            {surgeryNote}
            <RestaurantNote />
            {(intro || h.why || h.goalTags.length > 0) && (
              <WhyItWorks intro={intro} build={reasons} benefits={benefits} />
            )}
            <MedicalNote />
          </>
        ) : (
          <>
            <DetailJumpSection id="order">
              {limited && <LimitedCheckNote />}
              <AllergenPanel allergens={h.allergens} userAllergies={profile?.allergies ?? []} conflicts={h.dietaryConflicts} checkWith="the restaurant" />
              {script}
              {surgeryNote}
              <RestaurantNote />
            </DetailJumpSection>
            {hasReasons && (
              <DetailJumpSection id="why">
                <HackReasons reasons={reasons} benefits={benefits} />
              </DetailJumpSection>
            )}
            {h.usual && h.calories > 0 && (
              <DetailJumpSection id="compare">
                <HackCompare
                  restaurant={h.restaurant}
                  yours={{ name: h.title, calories: h.calories, protein: h.protein }}
                  usual={h.usual}
                />
              </DetailJumpSection>
            )}
            <InfoTips tips={[GUIDANCE_TIP]} />
            <AskPills subject={h.title} />
          </>
        )}
        {related.length > 0 && (
          <section
            id="similar"
            tabIndex={-1}
            className="flex scroll-mt-[7.25rem] flex-col gap-3 focus:outline-none md:border-t md:border-border-divider md:pt-5"
          >
            {isDesktop ? (
              <RelatedHeading>Similar Fast Hacks</RelatedHeading>
            ) : (
              <PhoneSectionTitle title="Similar Fast Hacks" caption="Closest matches first" />
            )}
            <div
              className={
                isDesktop
                  ? "grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-3"
                  : "rail-scroll -mx-5 flex gap-3 overflow-x-auto px-5 pb-1 [&>*]:w-44 [&>*]:shrink-0"
              }
            >
              {related.map((x) => (
                <SimilarCard
                  key={x.id}
                  image={x.image}
                  title={x.title}
                  subtitle={x.restaurant}
                  calories={x.calories}
                  protein={x.protein}
                  tag={x.badge}
                  fits={fitsToday(fitFor(x, budget))}
                  to={`/hack/${x.id}`}
                />
              ))}
            </div>
          </section>
        )}
      </DetailPage>
      {portion.sheet}
    </>
  );
}
