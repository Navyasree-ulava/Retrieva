import { SearchIcon, SparkleIcon, UploadIcon } from "./Icons";

const STEPS = [
  {
    icon: UploadIcon,
    title: "1. Upload",
    text: "Add a PDF, Word, Markdown or text file. It is split into chunks and indexed twice: by meaning and by keywords.",
  },
  {
    icon: SearchIcon,
    title: "2. Retrieve",
    text: "Dense and sparse search each rank the chunks, then Reciprocal Rank Fusion merges the two rankings.",
  },
  {
    icon: SparkleIcon,
    title: "3. Verify",
    text: "Answers cite their sources. Click a citation to jump to the exact passage, or see when there isn't enough evidence.",
  },
];

export default function EmptyState() {
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      {STEPS.map(({ icon: Icon, title, text }) => (
        <div key={title} className="card p-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-400/10 text-sky-300">
            <Icon className="h-5 w-5" />
          </div>
          <h3 className="mt-3 font-semibold">{title}</h3>
          <p className="mt-1 text-sm leading-relaxed text-slate-400">{text}</p>
        </div>
      ))}
    </div>
  );
}
