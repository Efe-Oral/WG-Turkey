import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { LegalPage } from "@/components/legal/LegalPage";

const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("legal");
  return { title: `${t("contactTitle")} | EvArkadaşıAra` };
}

export default async function Page() {
  const t = await getTranslations("legal");

  return (
    <LegalPage title={t("contactTitle")}>
      {CONTACT_EMAIL ? (
        <p>
          {t("contactWrite")} <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
        </p>
      ) : (
        <p>{t("contactText")}</p>
      )}
    </LegalPage>
  );
}
