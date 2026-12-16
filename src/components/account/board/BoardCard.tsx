"use client";

import clsx from "clsx";
import { ImageOff, MessageCircle, StickyNote, X } from "lucide-react";
import { useTranslations } from "next-intl";
import Image from "next/image";
import Link from "next/link";
import { useAppLocale } from "@/i18n/locale";
import type { BoardCard as Card } from "@/lib/board/queries";
import { formatMonthlyPrice } from "@/lib/format";
import { listingPath, photoUrl } from "@/lib/listings/urls";

type BoardCardProps = {
  card: Card;
  onRemove?: () => void;
  /** The copy that follows the pointer while dragging. */
  dragging?: boolean;
};

export function BoardCard({ card, onRemove, dragging = false }: BoardCardProps) {
  const t = useTranslations("board");
  const locale = useAppLocale();

  return (
    <article
      className={clsx(
        "relative flex flex-col overflow-hidden rounded-card border border-black/12 bg-white",
        dragging ? "rotate-2 shadow-lg" : "shadow-card",
        dragging ? "cursor-grabbing" : "cursor-grab",
      )}
    >
      <div className={clsx("relative aspect-video bg-black/4", !card.available && "grayscale")}>
        {card.coverPath ? (
          <Image
            src={photoUrl(card.coverPath)}
            alt=""
            fill
            sizes="288px"
            draggable={false}
            className={clsx("object-cover", !card.available && "opacity-60")}
          />
        ) : (
          <div className="flex h-full items-center justify-center text-black/40">
            <ImageOff aria-hidden="true" size={22} />
          </div>
        )}
        {!card.available ? (
          <span className="absolute top-2 left-2 rounded-pill bg-graphite px-2 py-0.5 text-small font-medium text-white">
            {t("unavailable")}
          </span>
        ) : null}
        {card.unread > 0 && card.conversationId ? (
          <Link
            href={`/mesajlar/${card.conversationId}`}
            onPointerDown={(event) => event.stopPropagation()}
            onKeyDown={(event) => event.stopPropagation()}
            className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-pill bg-cyan px-2 py-0.5 text-small font-semibold hover:no-underline"
          >
            <MessageCircle aria-hidden="true" size={13} />
            {t("unread", { count: card.unread })}
          </Link>
        ) : null}
      </div>

      <div className={clsx("flex flex-col gap-0.5 p-2.5", !card.available && "text-black/60")}>
        {card.totalMonthly !== null ? (
          <p className="font-bold tabular-nums">{formatMonthlyPrice(card.totalMonthly, locale)}</p>
        ) : null}
        <Link
          href={listingPath({ public_number: card.publicNumber, slug: card.slug })}
          onPointerDown={(event) => event.stopPropagation()}
          onKeyDown={(event) => event.stopPropagation()}
          className="line-clamp-2 pr-6 text-meta font-semibold"
        >
          {card.title}
        </Link>
        {card.place ? <p className="truncate text-small text-black/60">{card.place}</p> : null}
        {card.note ? (
          <p className="mt-1 flex gap-1 text-small text-black/70 italic">
            <StickyNote aria-hidden="true" size={13} className="mt-0.5 shrink-0" />
            <span className="line-clamp-2">{card.note}</span>
          </p>
        ) : null}
        {card.conversationId && card.unread === 0 ? (
          <Link
            href={`/mesajlar/${card.conversationId}`}
            onPointerDown={(event) => event.stopPropagation()}
            onKeyDown={(event) => event.stopPropagation()}
            className="mt-1 inline-flex items-center gap-1 self-start text-small"
          >
            <MessageCircle aria-hidden="true" size={13} />
            {t("conversation")}
          </Link>
        ) : null}
      </div>

      {onRemove ? (
        <button
          type="button"
          aria-label={t("remove", { title: card.title })}
          onPointerDown={(event) => event.stopPropagation()}
          onKeyDown={(event) => event.stopPropagation()}
          onClick={onRemove}
          className="absolute top-2 right-2 rounded-pill bg-white/90 p-1 shadow-card hover:bg-white"
        >
          <X aria-hidden="true" size={15} />
        </button>
      ) : null}
    </article>
  );
}
