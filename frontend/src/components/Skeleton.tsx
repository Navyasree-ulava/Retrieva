const bar =
  "animate-shimmer rounded-md bg-[linear-gradient(90deg,rgba(255,255,255,0.04),rgba(255,255,255,0.12),rgba(255,255,255,0.04))] bg-[length:200%_100%]";

/** Placeholder shown while an answer or search is loading. */
export default function Skeleton() {
  return (
    <div className="card space-y-3 p-5" aria-busy="true" aria-label="Loading results">
      <div className={`${bar} h-4 w-24`} />
      <div className={`${bar} h-3 w-full`} />
      <div className={`${bar} h-3 w-11/12`} />
      <div className={`${bar} h-3 w-2/3`} />
    </div>
  );
}
