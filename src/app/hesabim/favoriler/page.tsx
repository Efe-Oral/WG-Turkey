import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { FavoritesBoard } from "@/components/account/board/FavoritesBoard";
import { getBoard } from "@/lib/board/queries";

/** "Favorilerim": a board where saved listings are sorted into columns. */
export default async function FavoritesPage() {
  const [t, board] = await Promise.all([getTranslations("favoritesPage"), getBoard()]);
  const empty = !board || (board.cards.length === 0 && board.columns.length === 0);

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <h1 className="text-h1 font-semibold">{t("title")}</h1>
      {empty ? (
        <div className="flex flex-col items-center gap-4 py-8 text-center">
          <p>{t("empty")}</p>
          <Link
            href="/ilanlar"
            className="inline-flex h-11 items-center rounded-pill bg-cyan px-6 font-bold hover:no-underline hover:brightness-[.94]"
          >
            {t("browse")}
          </Link>
        </div>
      ) : (
        <FavoritesBoard columns={board.columns} cards={board.cards} />
      )}
    </div>
  );
}
