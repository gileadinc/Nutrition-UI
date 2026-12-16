/** Reads a PDF or image in the browser. PDF text is preferred; scanned pages and images use OCR. */
import { NUTRITION_LINE } from "../creator/parseRecipe";

export type ImportKind = "recipes" | "fast-hacks" | "restaurants";

export interface ImportField {
  field: string;
  value: string;
  /** Below `LOW_CONFIDENCE` the field is flagged for the person to check. */
  confidence: number;
}

export interface ImportCandidate {
  id: string;
  selected: boolean;
  sourcePage: number;
  sourceText: string;
  fields: ImportField[];
}

export const LOW_CONFIDENCE = 0.7;
export const MAX_BYTES = 25 * 1024 * 1024;
export const MAX_PAGES = 20;

export type ReadStage = "reading" | "recognising" | "mapping";

export async function readDocument(
  file: File,
  kind: ImportKind,
  onProgress?: (progress: number, stage: ReadStage) => void,
): Promise<{ candidates: ImportCandidate[]; pages: number }> {
  if (file.size > MAX_BYTES) throw new Error("Please choose a file smaller than 25 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const isPdf = String.fromCharCode(...bytes.slice(0, 5)) === "%PDF-";
  const isImage =
    (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) ||
    (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47);
  if (!isPdf && !isImage) throw new Error("Choose a valid PDF, JPEG or PNG file.");

  const texts: string[] = [];
  type Worker = Awaited<ReturnType<(typeof import("tesseract.js"))["createWorker"]>>;
  let worker: Worker | undefined;
  const recognise = async (input: HTMLCanvasElement | File) => {
    onProgress?.(0, "recognising");
    worker ??= await (await import("tesseract.js")).createWorker("eng");
    return (await worker.recognize(input)).data.text;
  };
  try {
    if (isPdf) {
      const pdfjs = await import("pdfjs-dist");
      pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
      const loading = pdfjs.getDocument({ data: bytes });
      const doc = await loading.promise;
      try {
        if (doc.numPages > MAX_PAGES) throw new Error(`Please upload a PDF with ${MAX_PAGES} pages or fewer.`);
        for (let n = 1; n <= doc.numPages; n++) {
          onProgress?.((n - 1) / doc.numPages, "reading");
          const page = await doc.getPage(n);
          const content = await page.getTextContent();
          let text = content.items
            .map((item) => ("str" in item ? `${item.str}${item.hasEOL ? "\n" : " "}` : ""))
            .join("")
            .trim();
          if (text.length < 20) {
            const viewport = page.getViewport({ scale: 1.5 });
            if (viewport.width * viewport.height > 20_000_000) throw new Error("A page is too large to process. Try a smaller scan.");
            const canvas = document.createElement("canvas");
            canvas.width = Math.ceil(viewport.width);
            canvas.height = Math.ceil(viewport.height);
            await page.render({ canvas, viewport }).promise;
            text = await recognise(canvas);
          }
          texts.push(text);
          onProgress?.(n / doc.numPages, "reading");
        }
      } finally {
        await loading.destroy();
      }
    } else texts.push(await recognise(file));
  } finally {
    await worker?.terminate();
  }

  onProgress?.(1, "mapping");
  return { candidates: candidatesFromPages(texts, kind), pages: texts.length };
}

/** Splits only on explicit recipe headings; uncertain layouts stay together for a person to review. */
export function candidatesFromPages(pages: string[], kind: ImportKind): ImportCandidate[] {
  const candidates: ImportCandidate[] = [];
  for (const [index, page] of pages.entries()) {
    const blocks = kind === "recipes" ? page.split(/(?=^\s*recipe\s*(?:\d+\s*)?[:-]\s*\S)/im) : [page];
    for (const block of blocks) {
      const sourceText = block.trim();
      if (!sourceText) continue;
      const text = sourceText.replace(/^\s*recipe\s*(?:\d+\s*)?[:-]\s*/i, "");
      candidates.push({
        id: `item-${candidates.length + 1}`,
        selected: true,
        sourcePage: index + 1,
        sourceText,
        fields: fieldsFromText(text, kind),
      });
    }
  }
  if (!candidates.length) throw new Error("No readable text found. Try a clearer image or PDF.");
  return candidates;
}

const HEADING = /^(ingredients|directions|instructions|method|steps|nutrition|how to order|order|description)\s*:?\s*$/i;

/** Deliberately conservative: a value is only filled when the document says it. */
export function fieldsFromText(input: string, kind: ImportKind): ImportField[] {
  const lines = input.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) throw new Error("No readable text found. Try a clearer image or PDF.");
  const text = lines.join("\n");
  const section = (heading: RegExp) => {
    const start = lines.findIndex((l) => heading.test(l));
    if (start < 0) return "";
    const found: string[] = [];
    for (const line of lines.slice(start + 1)) {
      if (HEADING.test(line)) break;
      if (NUTRITION_LINE.test(line)) continue;
      found.push(line.replace(/^\s*(?:[•*-]|\d+[.)])\s*/, ""));
    }
    return found.join("\n").trim();
  };
  // Every field is offered, empty ones included, so the person can fill what the file didn't say.
  const field = (name: string, value: string): ImportField => ({ field: name, value, confidence: value ? 0.5 : 0 });
  const title = field(kind === "restaurants" ? "name" : "title", lines[0].slice(0, 150));
  // The API requires a description; take one only if the document has a section or a sentence for it.
  const sentence = lines.slice(1).find((l) => !HEADING.test(l) && /\.$/.test(l) && l.split(" ").length > 3);
  const firstHeading = lines.findIndex((l) => HEADING.test(l));
  const intro = sentence && (firstHeading < 0 || lines.indexOf(sentence) < firstHeading) ? sentence : "";
  const description = field(
    kind === "restaurants" ? "summary" : "description",
    (section(/^description\s*:?$/i) || intro).slice(0, 160),
  );
  if (kind === "restaurants") return [title, description];

  const calories = text.match(/(?:calories|energy)\s*[:-]?\s*(\d{1,4})|\b(\d{1,4})\s*kcal\b/i);
  const macros = [
    field("calories", calories ? (calories[1] ?? calories[2]) : ""),
    ...["protein", "carbs", "fat"].map((name) =>
      field(name, text.match(new RegExp(`\\b${name}\\s*[:\\-]?\\s*(\\d+(?:\\.\\d+)?)\\s*g?\\b`, "i"))?.[1] ?? ""),
    ),
  ];
  return kind === "recipes"
    ? [
        title,
        description,
        field("ingredients", section(/^ingredients\s*:?$/i)),
        field("steps", section(/^(directions|instructions|method|steps)\s*:?$/i)),
        ...macros,
      ]
    : [title, description, field("whatToOrder", section(/^(how to order|order)\s*:?$/i)), ...macros];
}
