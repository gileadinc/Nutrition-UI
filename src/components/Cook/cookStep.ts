/** Seconds the step names, or null when it names no duration. */
export function durationOf(step: string): number | null {
  const text = step.toLowerCase()

  // "1 hour 20 minutes", "1 hr", "90 seconds", "20-25 minutes" (take the
  // lower bound — a timer that rings early can be extended; one that rings
  // late has already burnt the thing).
  const hours = /(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)\b/.exec(text)
  const minutes = /(\d+)(?:\s*[-–]\s*\d+)?\s*(?:minutes?|mins?|m)\b/.exec(text)
  const seconds = /(\d+)\s*(?:seconds?|secs?|s)\b/.exec(text)

  let total = 0
  if (hours) total += Math.round(Number(hours[1]) * 3600)
  if (minutes) total += Number(minutes[1]) * 60
  if (seconds && !minutes && !hours) total += Number(seconds[1])

  if (total <= 0) return null
  // Eight hours is an overnight instruction, not something to stand at the
  // counter for; the step still says it, the timer just does not offer to run.
  return total > 4 * 3600 ? null : total
}

/**
 * Which of the recipe's ingredients this step actually names.
 *
 * Matching is on the ingredient's most specific word — "Salmon fillet" matches
 * a step mentioning salmon — because steps say "the salmon", not the shopping
 * line. Returns an empty list rather than guessing when nothing matches.
 */
export function ingredientsIn(step: string, ingredients: string[]): string[] {
  const text = step.toLowerCase()
  return ingredients.filter((ingredient) => {
    const words = ingredient
      .toLowerCase()
      .replace(/[^a-z\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 3)
    return words.some((w) => text.includes(w))
  })
}

/** `95` → `01:35`. */
export const clock = (seconds: number): string => {
  const m = String(Math.floor(seconds / 60)).padStart(2, '0')
  const s = String(Math.max(0, seconds) % 60).padStart(2, '0')
  return `${m}:${s}`
}
