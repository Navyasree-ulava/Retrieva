import { keywords } from "../text";

const escapeRegExp = (word: string) => word.replace(/[\^$.*+?()[\]{}|]/g, "\$&");

/** Render text with the question's keywords highlighted. */
export default function Highlight({ text, query }: { text: string; query: string }) {
  const words = keywords(query);
  if (words.length === 0) return <>{text}</>;

  const pattern = new RegExp("(" + words.map(escapeRegExp).join("|") + ")", "gi");
  return (
    <>
      {text.split(pattern).map((part, index) =>
        index % 2 === 1 ? (
          <mark key={index} className="rounded bg-sky-400/20 px-0.5 text-sky-100">
            {part}
          </mark>
        ) : (
          part
        ),
      )}
    </>
  );
}
