const STYLES: Record<string, string> = {
  pdf: "bg-rose-500/15 text-rose-300 ring-rose-400/30",
  docx: "bg-sky-500/15 text-sky-300 ring-sky-400/30",
  md: "bg-violet-500/15 text-violet-300 ring-violet-400/30",
  txt: "bg-emerald-500/15 text-emerald-300 ring-emerald-400/30",
};

/** Small colored label for a file's extension. */
export default function FileBadge({ fileName }: { fileName: string }) {
  const extension = fileName.split(".").pop()?.toLowerCase() ?? "";
  const style = STYLES[extension] ?? "bg-slate-500/15 text-slate-300 ring-slate-400/30";
  return (
    <span
      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[10px] font-bold uppercase ring-1 ${style}`}
    >
      {extension.slice(0, 4) || "file"}
    </span>
  );
}
