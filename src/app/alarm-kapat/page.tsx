import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { FullMessages } from "@/components/layout/FullMessages";
import { UnsubscribeForm } from "./UnsubscribeForm";

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("alerts");
  return { title: t("offTitle"), robots: { index: false } };
}

/**
 * The email's unsubscribe link. It asks for one click instead of acting on
 * load, because mail scanners open links and would switch alerts off.
 */
export default async function UnsubscribePage({ searchParams }: PageProps) {
  const [{ t: token }, t] = await Promise.all([searchParams, getTranslations("alerts")]);

  return (
    <div className="mx-auto flex max-w-xl flex-col items-center gap-4 px-4 py-16 text-center">
      <h1 className="text-h1 font-semibold">{t("offTitle")}</h1>
      <FullMessages>
        <UnsubscribeForm token={typeof token === "string" ? token : ""} />
      </FullMessages>
    </div>
  );
}
