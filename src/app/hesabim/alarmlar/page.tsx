import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { AlertDeleteButton } from "@/components/account/AlertDeleteButton";
import { Card } from "@/components/ui/Card";
import { getAppLocale } from "@/i18n/server";
import { formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export default async function AlertsPage() {
  const [t, locale, supabase] = await Promise.all([
    getTranslations("alerts"),
    getAppLocale(),
    createClient(),
  ]);

  // Row Level Security returns only the viewer's own alerts.
  const { data: alerts } = await supabase
    .from("search_alerts")
    .select("id, href, label, created_at")
    .order("created_at", { ascending: false });

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-h1 font-semibold">{t("pageTitle")}</h1>
      <p>{t("pageIntro")}</p>
      {(alerts ?? []).length === 0 ? <p>{t("empty")}</p> : null}
      <ul className="flex flex-col gap-3">
        {(alerts ?? []).map((alert) => (
          <li key={alert.id}>
            <Card className="flex items-start justify-between gap-3 p-4">
              <div className="min-w-0">
                <Link href={alert.href} className="font-semibold">
                  {alert.label}
                </Link>
                <p className="mt-1 text-meta text-black/60">
                  {t("created", { date: formatDate(alert.created_at, locale) })}
                </p>
              </div>
              <AlertDeleteButton id={alert.id} label={alert.label} />
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}
