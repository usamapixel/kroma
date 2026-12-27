export default function Loading() {
  return (
    <div className="mx-auto max-w-[1440px] px-4 py-14 sm:px-6 lg:px-10">
      <div className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.22em] text-[#6F6A60]">
        <span className="h-2 w-2 animate-pulse rounded-full bg-[#153EE8]" />
        <span>Loading Archive</span>
      </div>
      <div className="mt-5 h-14 w-2/3 animate-pulse bg-[#E7DFD0]" />
      <div className="mt-10 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div key={idx} className="space-y-3">
            <div className="aspect-[4/5] animate-pulse border border-[#121110]/15 bg-[#E7DFD0]" />
            <div className="h-4 w-3/4 animate-pulse bg-[#E7DFD0]" />
            <div className="h-3 w-1/2 animate-pulse bg-[#E7DFD0]" />
          </div>
        ))}
      </div>
    </div>
  );
}
