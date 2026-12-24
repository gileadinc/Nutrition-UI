"use client";

import { useMemo } from "react";
import {
  AllergenPanel,
  AsideSection,
  CenteredShell,
  CounterScript,
  DetailPage,
  DetailPageSkeleton,
  LimitedCheckNote,
  FooterAction,
  HowItCompares,
  MacroDonut,
  MedicalNote,
  PrimaryButton,
  RelatedHeading,
  RestaurantNote,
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

  return (
    <>
      <DetailPage
        image={h.image}
        badge={h.badge || undefined}
        title={h.title}
        subtitle={h.restaurant || undefined}
        lede={firstSentence(h.description) || undefined}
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
          <>
            <AsideSection title="Where the calories come from">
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
        }
        footer={
          <>
            <FooterAction caption={isSaved ? "In My Profile · Saved" : "Keep it for later"}>
              <SecondaryButton
                label={isSaved ? "Saved" : "Save"}
                onPress={() =>
                  void saved.toggle({
                    itemType: "fast_hack",
                    itemId: h.id,
                    title: h.title,
                    subtitle: h.restaurant,
                  })
                }
              />
            </FooterAction>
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
        {limited && <LimitedCheckNote />}
        <AllergenPanel allergens={h.allergens} userAllergies={profile?.allergies ?? []} />
        {h.orderScript.length > 0 && (
          <CounterScript lines={h.orderScript} restaurant={h.restaurant} />
        )}
        {surgery && (
          <SurgeryNote>
            Follow your care team&apos;s guidance on how much to eat, and log the portion you
            actually have.
          </SurgeryNote>
        )}
        <RestaurantNote />
        {(intro || h.why || h.goalTags.length > 0) && (
          <WhyItWorks
            intro={intro}
            build={h.why ? [h.why] : []}
            benefits={h.goalTags.map(humanGoal)}
          />
        )}
        <MedicalNote />
        {related.length > 0 && (
          <section className="flex flex-col gap-3 border-t border-border-divider pt-5">
            <RelatedHeading>Similar fast hacks</RelatedHeading>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-3">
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
