import type { ReactNode } from "react";

function jumpToSource(number: number) {
  document
    .getElementById(`source-${number}`)
    ?.scrollIntoView?.({ behavior: "smooth", block: "center" });
}

/** Inline formatting: **bold** and [Source N] citation chips. */
function inline(text: string, keyPrefix: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|\[Source \d+\])/g).map((part, index) => {
    const key = `${keyPrefix}-${index}`;
    const cite = /^\[Source (\d+)\]$/.exec(part);
    if (cite) {
      const number = Number(cite[1]);
      return (
        <button
          key={key}
          type="button"
          aria-label={`Source ${number}`}
          title={`Jump to source ${number}`}
          onClick={() => jumpToSource(number)}
          className="mx-0.5 inline-flex h-5 min-w-5 -translate-y-px items-center justify-center rounded-md bg-sky-400/15 px-1.5 text-xs font-semibold text-sky-300 ring-1 ring-sky-400/30 transition hover:bg-sky-400/30"
        >
          {number}
        </button>
      );
    }
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={key} className="font-semibold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return part;
  });
}

type Block =
  | { type: "p"; text: string }
  | { type: "ul" | "ol"; items: string[] };

function parse(text: string): Block[] {
  const blocks: Block[] = [];
  for (const line of text.split("\n")) {
    const bullet = /^\s*[-*•]\s+(.*)$/.exec(line);
    const numbered = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    const item = bullet ?? numbered;
    if (item) {
      const type = bullet ? "ul" : "ol";
      const last = blocks[blocks.length - 1];
      if (last && last.type === type) last.items.push(item[1]);
      else blocks.push({ type, items: [item[1]] });
    } else if (line.trim()) {
      const last = blocks[blocks.length - 1];
      if (last && last.type === "p") last.text += ` ${line.trim()}`;
      else blocks.push({ type: "p", text: line.trim() });
    } else if (blocks.length) {
      // A blank line ends the current paragraph.
      blocks.push({ type: "p", text: "" });
    }
  }
  return blocks.filter((block) => block.type !== "p" || block.text);
}

/** Render an answer with paragraphs, bullet lists, bold text and citation chips. */
export default function RichText({ text }: { text: string }) {
  return (
    <div className="space-y-3 text-[15px] leading-relaxed text-slate-100">
      {parse(text).map((block, index) => {
        if (block.type === "p") return <p key={index}>{inline(block.text, `p${index}`)}</p>;
        const List = block.type === "ul" ? "ul" : "ol";
        return (
          <List
            key={index}
            className={`space-y-1.5 pl-5 ${block.type === "ul" ? "list-disc" : "list-decimal"} marker:text-sky-400`}
          >
            {block.items.map((item, itemIndex) => (
              <li key={itemIndex} className="pl-1">
                {inline(item, `l${index}-${itemIndex}`)}
              </li>
            ))}
          </List>
        );
      })}
    </div>
  );
}
