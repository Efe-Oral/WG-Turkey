/**
 * The "WG Turkey" name for international visitors: the German word for a
 * flatshare. It sits across the top-left corner and never takes clicks.
 */
export function CornerRibbon() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute top-0 left-0 z-40 size-24 overflow-hidden 2xl:size-36 print:hidden"
    >
      <span className="absolute top-5 -left-9 block w-36 -rotate-45 border-y-2 border-cyan bg-black py-0.5 text-center text-small font-bold tracking-wide text-cyan shadow-float 2xl:top-9 2xl:-left-14 2xl:w-56 2xl:py-1.5 2xl:text-body">
        WG Turkey
      </span>
    </div>
  );
}
