/** A pasted recipe mapped to the creator's fields. Lines we cannot place are returned, never guessed. */
export interface ParsedRecipe {
  title: string;
  minutes: string;
  servings: string;
  ingredients: string[];
  steps: string[];
  unclear: string[];
}

/** A line that only states a nutrition value, so it is not part of the ingredients or method. */
export const NUTRITION_LINE =
  /^(?:(?:calories|energy|protein|carbs|carbohydrates|fat|fib(?:re|er)|sugar|sodium)\s*[:-]?\s*\d+(?:\.\d+)?\s*(?:g|mg|kcal|cal)?|\d+\s*kcal)\.?$/i;
const INGREDIENTS = /^(ingredients?|you(’|')?ll need|what you need)\s*:?$/i;
const METHOD = /^(method|instructions?|directions?|steps?|preparation)\s*:?$/i;
const SERVINGS = /^(?:serves|servings|makes|yield)\s*:?\s*(\d{1,3})\b.*$/i;
const TIME = /^(?:total time|cook time|time|ready in)\s*:?\s*(.+)$/i;
const BULLET = /^\s*(?:[-*•▪◦]|\d{1,2}[.)](?=\s)|step\s+\d+\s*[:.)-]?)\s*/i;
/** A line entirely wrapped in matching quote marks, straight or curly (pasted titles often are). */
const WRAPPED_QUOTES = /^(?:'(.*)'|"(.*)"|\u2018(.*)\u2019|\u201c(.*)\u201d)$/;
const unquote = (s: string) => {
  const m = WRAPPED_QUOTES.exec(s);
  return m ? (m[1] ?? m[2] ?? m[3] ?? m[4]).trim() : s;
};
const AMOUNT =
  /^(?:\d+(?:[./]\d+)?|[½¼¾⅓⅔]|a pinch|a handful)\s*(?:(?:g|kg|ml|l|oz|tbsp|tsp|tablespoons?|teaspoons?|cups?|grams?|ounces?|pounds?|lbs?|cloves?|slices?|cans?)\b)?/i;

export function parseRecipe(text: string): ParsedRecipe {
  const result: ParsedRecipe = { title: "", minutes: "", servings: "", ingredients: [], steps: [], unclear: [] };
  let section: "none" | "ingredients" | "method" = "none";
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (INGREDIENTS.test(line)) {
      section = "ingredients";
      continue;
    }
    if (METHOD.test(line)) {
      section = "method";
      continue;
    }
    const servings = SERVINGS.exec(line);
    if (servings) {
      result.servings = servings[1];
      continue;
    }
    const time = TIME.exec(line);
    if (time && line.length < 40) {
      result.minutes = /\d+/.exec(time[1])?.[0] ?? "";
      continue;
    }
    const body = line.replace(BULLET, "").trim();
    if (!body) continue;
    if (NUTRITION_LINE.test(body)) result.unclear.push(body);
    else if (section === "ingredients") result.ingredients.push(body);
    else if (section === "method") result.steps.push(body);
    else if (AMOUNT.test(body) && body.length < 80) result.ingredients.push(body);
    else if (!result.title && !result.ingredients.length && !result.steps.length && body.length <= 80 && !/[.!?]$/.test(body))
      result.title = unquote(body);
    else if (/^\s*\d{1,2}[.)]\s/.test(raw) || (/[.!]$/.test(body) && body.length > 30)) result.steps.push(body);
    else result.unclear.push(body);
  }
  return result;
}
