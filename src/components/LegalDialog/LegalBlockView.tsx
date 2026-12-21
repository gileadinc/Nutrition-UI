import type { LegalBlock } from "./legal";

/** One block of a legal document. Shared by the in-app dialog and the public pages (no client-only code). */
export const PROSE = "text-[15px] leading-6 font-light text-text-primary";

/**
 * `page` puts the document's headings one level up (h2/h3) because a standalone page already has
 * the document title as its h1; the dialog keeps h3/h4 under its own title.
 */
export function LegalBlockView({ block, page = false }: { block: LegalBlock; page?: boolean }) {
  const H = page ? "h2" : "h3";
  const Sub = page ? "h3" : "h4";
  switch (block.kind) {
    case "h":
      return (
        <H className="mt-6 text-base leading-6 type-section-title text-text-primary">
          {block.text}
        </H>
      );
    case "sub":
      return (
        <Sub className="mt-4 text-[15px] leading-6 type-section-title text-text-primary">
          {block.text}
        </Sub>
      );
    case "ul":
      return (
        <ul className={`mt-2 list-disc pl-5 ${PROSE}`}>
          {block.items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      );
    case "table":
      return (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr>
                {block.head.map((cell) => (
                  <th
                    key={cell}
                    className="border border-border-divider bg-navy-soft px-2.5 py-2 text-left align-top text-[15px] leading-6 type-section-title text-text-primary"
                  >
                    {cell}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row) => (
                <tr key={row[0]}>
                  {row.map((cell, i) => (
                    <td
                      key={i}
                      className={`border border-border-divider px-2.5 py-2 text-left align-top ${PROSE}`}
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    default:
      return (
        <p className={`mt-2 ${PROSE} ${block.strong ? "type-section-title" : ""}`}>{block.text}</p>
      );
  }
}
