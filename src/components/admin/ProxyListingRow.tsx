"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { listingPath } from "@/lib/listings/urls";
import { resendOwnerNotice } from "@/lib/proxy/actions";
import type { ProxyListingItem } from "@/lib/proxy/queries";

export function ProxyListingRow({
  item,
  highlight,
}: {
  item: ProxyListingItem;
  highlight: boolean;
}) {
  const t = useTranslations("proxy");
  const [status, setStatus] = useState<string>();
  const [pending, startTransition] = useTransition();

  const copyNotice = async () => {
    if (!item.notice) return;
    try {
      await navigator.clipboard.writeText(item.notice);
      setStatus(t("noticeCopied"));
    } catch {
      setStatus(t("copyFailed"));
    }
  };

  const resend = () =>
    startTransition(async () => {
      const { ok } = await resendOwnerNotice(item.listingId);
      setStatus(ok ? t("emailSent") : t("emailNotSent"));
    });

  const live = item.status === "active";

  return (
    <Card className={`flex flex-col gap-2 p-4 ${highlight ? "border-2 border-cyan" : ""}`}>
      {highlight ? <p className="font-semibold">{t("publishedBanner")}</p> : null}
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-semibold">
          {live ? (
            <Link href={listingPath({ public_number: item.publicNumber, slug: item.slug })}>{item.title || t("untitled")}</Link>
          ) : (
            item.title || t("untitled")
          )}{" "}
          <span className="text-meta font-normal text-graphite">#{item.publicNumber}</span>
        </p>
        <span className="rounded-pill bg-black/4 px-3 py-1 text-small">
          {t(`status.${item.status as "active"}`)}
        </span>
      </div>
      <p className="text-meta">
        {item.ownerName ?? "?"} · {item.ownerEmail ?? "?"} ·{" "}
        {item.ownerActive ? t("ownerActive") : t("ownerNotYet")}
      </p>
      <p className="text-meta text-graphite">
        {t("consentSummary", {
          channel: t(`channel.${item.channel}`),
          date: new Date(item.consentOn).toLocaleDateString("tr-TR"),
        })}
        {item.note ? ` · ${item.note}` : ""}
        {item.notifiedAt ? ` · ${t("notified")}` : ""}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Link
          href={`/admin/sahibi-adina/${item.publicNumber}`}
          className="inline-flex h-10 items-center rounded-pill bg-white px-6 font-medium border border-black/20 hover:bg-black/4 hover:no-underline"
        >
          {live ? t("edit") : t("continue")}
        </Link>
        {item.notice ? (
          <>
            <Button compact variant="secondary" onClick={() => void copyNotice()}>
              {t("copyNotice")}
            </Button>
            <Button compact variant="ghost" disabled={pending} onClick={resend}>
              {t("resendEmail")}
            </Button>
          </>
        ) : null}
        <p role="status" className="text-meta">
          {status}
        </p>
      </div>
    </Card>
  );
}
