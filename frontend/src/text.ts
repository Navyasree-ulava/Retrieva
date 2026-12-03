const STOP_WORDS = new Set([
  "the", "and", "for", "with", "what", "which", "that", "this", "are", "how",
  "does", "from", "into", "must", "should", "can", "who", "when", "where",
  "your", "their", "have", "has", "was", "were", "will", "its", "any", "about",
]);

/** Words from the question worth highlighting in a passage. */
export function keywords(query: string): string[] {
  const words = query.toLowerCase().match(/[a-z0-9][a-z0-9_-]{2,}/g) ?? [];
  return [...new Set(words.filter((word) => !STOP_WORDS.has(word)))];
}

/** A short excerpt, centered on the first keyword match when the text is long. */
export function excerpt(text: string, query: string, max = 300): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;

  const lower = clean.toLowerCase();
  const positions = keywords(query)
    .map((word) => lower.indexOf(word))
    .filter((position) => position >= 0);
  const first = positions.length ? Math.min(...positions) : 0;

  let start = Math.max(0, first - 70);
  // Begin on a word boundary so the excerpt does not start mid-word.
  if (start > 0) start = clean.indexOf(" ", start) + 1 || start;
  const end = Math.min(clean.length, start + max);
  return `${start > 0 ? "… " : ""}${clean.slice(start, end).trim()}${end < clean.length ? " …" : ""}`;
}

/** File name without its extension, with underscores shown as spaces. */
export function displayName(fileName: string): string {
  return fileName.replace(/\.[^.]+$/, "").replace(/_/g, " ");
}

/**
 * Display names with the words shared by every file name removed, so documents
 * like "Test Document 01 Policies" and "Test Document 02 Guide" stay distinguishable.
 */
export function shortNames(fileNames: string[]): Map<string, string> {
  const unique = [...new Set(fileNames)];
  const words = unique.map((name) => displayName(name).split(" "));
  let shared = 0;
  if (unique.length > 1) {
    while (
      words.every((list) => list.length > shared + 1 && list[shared] === words[0][shared])
    ) {
      shared += 1;
    }
  }
  return new Map(unique.map((name, index) => [name, words[index].slice(shared).join(" ")]));
}
