import { getTranslations } from "next-intl/server";
import { ProxyListingRow } from "@/components/admin/ProxyListingRow";
import { StartProxyForm } from "@/components/admin/StartProxyForm";
import { Card } from "@/components/ui/Card";
import { getProxyListings } from "@/lib/proxy/queries";

type PageProps = { searchParams: Promise<{ yayinlandi?: string }> };

export default async function ProxyListingsPage({ searchParams }: PageProps) {
  const [t, items, { yayinlandi }] = await Promise.all([
    getTranslations("proxy"),
    getProxyListings(),
    searchParams,
  ]);
  const published = Number(yayinlandi) || null;

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-h1 font-semibold">{t("title")}</h1>
      <p className="max-w-prose text-black/70">{t("intro")}</p>

      <Card className="p-4 md:p-6">
        <h2 className="mb-4 text-h2 font-semibold">{t("newTitle")}</h2>
        <StartProxyForm />
      </Card>

      <h2 className="text-h2 font-semibold">{t("listTitle")}</h2>
      {items.length === 0 ? <p>{t("empty")}</p> : null}
      <ul className="flex flex-col gap-3">
        {items.map((item) => (
          <li key={item.listingId}>
            <ProxyListingRow item={item} highlight={item.publicNumber === published} />
          </li>
        ))}
      </ul>
    </div>
  );
}
