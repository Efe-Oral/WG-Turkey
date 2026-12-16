import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ListingForm } from "@/components/form/ListingForm";
import { getViewer } from "@/lib/auth/viewer";
import { getCampuses } from "@/lib/campuses";
import { getProvinces } from "@/lib/geo";
import { getProxyEditableListing } from "@/lib/listings/form-data";
import { parseListingParam } from "@/lib/listings/urls";
import { getProxyOwner } from "@/lib/proxy/queries";

type PageProps = { params: Promise<{ ilan: string }> };

/** The normal listing form, filled in by an admin for a consenting owner. */
export default async function ProxyListingEditPage({ params }: PageProps) {
  const [{ ilan }, viewer, t] = await Promise.all([
    params,
    getViewer(),
    getTranslations("proxy"),
  ]);

  const publicNumber = parseListingParam(ilan);
  const listing = publicNumber ? await getProxyEditableListing(publicNumber) : null;
  if (!viewer || !listing) notFound();

  const [owner, provinces, campuses] = await Promise.all([
    getProxyOwner(listing.id),
    getProvinces(),
    getCampuses(),
  ]);
  if (!owner) notFound();

  return (
    <div className="flex flex-col gap-2">
      <p className="text-meta">
        <Link href="/admin/sahibi-adina">← {t("back")}</Link>
      </p>
      <p role="note" className="rounded-card bg-black/4 p-3 text-meta">
        {t("actingFor", { name: owner.name ?? "?", email: owner.email ?? "?" })}{" "}
        {t("consentSummary", {
          channel: t(`channel.${owner.channel}`),
          date: new Date(owner.consentOn).toLocaleDateString("tr-TR"),
        })}
      </p>
      <ListingForm
        // Uploads go to the admin's own storage folder (storage policy), and
        // the server moves each photo into the owner's folder.
        ownerId={viewer.id}
        cities={provinces.map(({ id, name, slug }) => ({ id, name, slug }))}
        initialValues={listing.values}
        initialPhotos={listing.photos}
        listingId={listing.id}
        isLive={listing.status !== "draft"}
        showPhoneOption={false}
        campuses={campuses.map(({ id, name, province_id }) => ({ id, name, province_id }))}
        onBehalf={{ doneHref: "/admin/sahibi-adina" }}
      />
    </div>
  );
}
