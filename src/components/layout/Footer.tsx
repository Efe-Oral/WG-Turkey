import { useTranslations } from "next-intl";
import Link from "next/link";
import { LanguageToggle } from "./LanguageToggle";
import { Logo } from "./Logo";

const POPULAR_CITIES = [
  { name: "Ankara", slug: "ankara" },
  { name: "İstanbul", slug: "istanbul" },
  { name: "İzmir", slug: "izmir" },
  { name: "Eskişehir", slug: "eskisehir" },
  { name: "Bursa", slug: "bursa" },
  { name: "Antalya", slug: "antalya" },
  { name: "Konya", slug: "konya" },
  { name: "Kocaeli", slug: "kocaeli" },
];

const ANKARA_DISTRICTS = [
  { name: "Çankaya", slug: "cankaya" },
  { name: "Keçiören", slug: "kecioren" },
  { name: "Yenimahalle", slug: "yenimahalle" },
  { name: "Etimesgut", slug: "etimesgut" },
  { name: "Mamak", slug: "mamak" },
];

type FooterLink = { label: string; href: string; external?: boolean };

function LinkColumn({ title, links }: { title: string; links: FooterLink[] }) {
  return (
    <div>
      <h2 className="mb-2 text-meta font-bold">{title}</h2>
      <ul>
        {links.map((link) => (
          <li key={link.label}>
            {link.external ? (
              <a
                href={link.href}
                rel="noopener"
                className="inline-block py-1 text-meta font-normal text-graphite hover:text-black"
              >
                {link.label}
              </a>
            ) : (
              <Link
                href={link.href}
                className="inline-block py-1 text-meta font-normal text-graphite hover:text-black"
              >
                {link.label}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** One quiet block: what the site is, where to go, and the legal pages. */
export function Footer() {
  const t = useTranslations("footer");
  const common = useTranslations("common");
  const instagramUrl = process.env.NEXT_PUBLIC_INSTAGRAM_URL;

  const siteLinks: FooterLink[] = [
    { label: t("howItWorks"), href: "/#nasil-calisir" },
    { label: t("safetyTips"), href: "/guvenlik" },
    { label: t("about"), href: "/hakkimizda" },
    { label: t("contactFeedback"), href: "/iletisim" },
  ];
  if (instagramUrl) {
    siteLinks.push({ label: t("instagram"), href: instagramUrl, external: true });
  }

  return (
    <footer className="bg-mist">
      <div className="mx-auto max-w-page px-4 pt-10 pb-6 md:px-6">
        <div className="max-w-sm">
          <Link href="/" className="inline-block" aria-label={common("brand")}>
            <Logo label={common("brand")} />
          </Link>
          <p className="mt-2 text-meta text-graphite">{t("tagline")}</p>
        </div>

        <nav
          aria-label={t("linksNav")}
          className="mt-8 grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-5"
        >
          <LinkColumn
            title={t("popularCities")}
            links={POPULAR_CITIES.map((city) => ({ label: city.name, href: `/${city.slug}` }))}
          />
          <LinkColumn
            title={t("ankaraDistricts")}
            links={ANKARA_DISTRICTS.map((district) => ({
              label: district.name,
              href: `/ankara/${district.slug}`,
            }))}
          />
          <LinkColumn
            title={t("categories")}
            links={[
              { label: t("categoryRoom"), href: "/ankara/oda" },
              { label: t("categoryStudio"), href: "/ankara/studyo" },
              { label: t("categoryFlat"), href: "/ankara/daire" },
            ]}
          />
          <LinkColumn title={common("brand")} links={siteLinks} />
          <LinkColumn
            title={t("legal")}
            links={[
              { label: t("terms"), href: "/kullanim-sartlari" },
              { label: t("kvkk"), href: "/kvkk" },
              { label: t("privacy"), href: "/gizlilik" },
              { label: t("cookies"), href: "/cerez-politikasi" },
            ]}
          />
        </nav>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-black/12 pt-5 text-meta text-graphite">
          {/* The sign lives here: the copy rules keep pictographs out of the message files. */}
          <p>&copy; {t("copyright", { year: new Date().getFullYear() })}</p>
          <LanguageToggle />
        </div>
      </div>
    </footer>
  );
}
