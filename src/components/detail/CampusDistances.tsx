import { GraduationCap, Route } from "lucide-react";
import { useTranslations } from "next-intl";
import { useAppLocale } from "@/i18n/locale";
import type { CampusDistance } from "@/lib/campuses";
import { formatKm } from "@/lib/format";

type CampusDistancesProps = {
  /** The owner's own note, such as "ODTÜ: 15 min by metro". */
  commute: string | null;
  campuses: CampusDistance[];
};

export function CampusDistances({ commute, campuses }: CampusDistancesProps) {
  const t = useTranslations("detail");
  const locale = useAppLocale();

  return (
    <div className="flex flex-col gap-3">
      {commute ? (
        <p className="flex items-start gap-2">
          <Route aria-hidden="true" size={18} className="mt-0.5 shrink-0" />
          <span>
            {commute} <span className="text-meta text-black/60">({t("commuteByOwner")})</span>
          </span>
        </p>
      ) : null}
      {campuses.length > 0 ? (
        <ul className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
          {campuses.map((campus) => (
            <li key={campus.slug} className="flex items-center gap-2">
              <GraduationCap aria-hidden="true" size={18} className="shrink-0" />
              <span className="min-w-0 flex-1 truncate">{campus.name}</span>
              <span className="shrink-0 text-meta text-black/60 tabular-nums">
                {campus.walkMin
                  ? t("campusWalk", { km: formatKm(campus.km, locale), minutes: campus.walkMin })
                  : formatKm(campus.km, locale)}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      <p className="text-meta text-black/60">{t("campusNote")}</p>
    </div>
  );
}
