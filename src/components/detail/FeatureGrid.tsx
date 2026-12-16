import type { LucideIcon } from "lucide-react";

/** Icon and text side by side, read down the column like a spec sheet. */
export function FeatureGrid({
  items,
  columns = 1,
}: {
  items: { icon: LucideIcon; label: string }[];
  columns?: 1 | 2;
}) {
  return (
    <ul className={`grid gap-x-8 gap-y-3 ${columns === 2 ? "sm:grid-cols-2" : ""}`}>
      {items.map(({ icon: Icon, label }) => (
        <li key={label} className="flex items-start gap-3">
          <Icon aria-hidden="true" size={20} className="mt-0.5 shrink-0 text-graphite" />
          {label}
        </li>
      ))}
    </ul>
  );
}
