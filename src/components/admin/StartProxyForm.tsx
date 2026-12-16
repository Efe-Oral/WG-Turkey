"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/Button";
import { TextInput } from "@/components/ui/TextInput";
import { startProxyListing } from "@/lib/proxy/actions";

const CHANNELS = ["whatsapp", "instagram", "facebook", "email", "phone", "in_person", "other"] as const;

const fieldClasses = "h-11 rounded-input border border-black/20 bg-white px-3 text-body font-normal";

export function StartProxyForm() {
  const t = useTranslations("proxy");
  const router = useRouter();
  const today = new Date().toISOString().slice(0, 10);

  const [email, setEmail] = useState("");
  const [firstName, setFirstName] = useState("");
  const [channel, setChannel] = useState<(typeof CHANNELS)[number]>("whatsapp");
  const [consentOn, setConsentOn] = useState(today);
  const [note, setNote] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const submit = () =>
    startTransition(async () => {
      setError(undefined);
      const result = await startProxyListing({ email, firstName, channel, consentOn, note });
      if (result.ok) {
        router.push(`/admin/sahibi-adina/${result.publicNumber}`);
      } else {
        setError(t(`errors.${result.error}`));
      }
    });

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      className="flex flex-col gap-4"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <TextInput
          label={`${t("ownerEmail")} *`}
          type="email"
          required
          autoComplete="off"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <TextInput
          label={`${t("ownerFirstName")} *`}
          required
          maxLength={50}
          autoComplete="off"
          value={firstName}
          onChange={(event) => setFirstName(event.target.value)}
        />
        <label className="flex flex-col gap-1 text-meta font-semibold">
          {t("consentChannel")} *
          <select
            value={channel}
            onChange={(event) => setChannel(event.target.value as (typeof CHANNELS)[number])}
            className={fieldClasses}
          >
            {CHANNELS.map((item) => (
              <option key={item} value={item}>
                {t(`channel.${item}`)}
              </option>
            ))}
          </select>
        </label>
        <TextInput
          label={`${t("consentOn")} *`}
          type="date"
          required
          max={today}
          value={consentOn}
          onChange={(event) => setConsentOn(event.target.value)}
        />
      </div>
      <label className="flex flex-col gap-1 text-meta font-semibold">
        {t("consentNote")}
        <textarea
          rows={2}
          maxLength={500}
          value={note}
          placeholder={t("consentNotePlaceholder")}
          onChange={(event) => setNote(event.target.value)}
          className="rounded-input border border-black/20 bg-white p-3 text-body font-normal"
        />
      </label>
      <label className="flex items-start gap-2 text-meta">
        <input
          type="checkbox"
          required
          checked={confirmed}
          onChange={(event) => setConfirmed(event.target.checked)}
          className="mt-1"
        />
        {t("consentConfirm")}
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending || !confirmed}>
          {t("start")}
        </Button>
        <p role="status" className="text-meta text-error">
          {error}
        </p>
      </div>
    </form>
  );
}
