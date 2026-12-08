"use client";

import { Bell } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState, useTransition } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { createSearchAlert } from "@/lib/alerts/actions";

type SaveSearchCardProps = {
  /** The results page address, filters included. */
  href: string;
  /** The page heading, shown in the email and the account list. */
  label: string;
};

type State = "idle" | "saved" | "limit" | "failed";

export function SaveSearchCard({ href, label }: SaveSearchCardProps) {
  const t = useTranslations("alerts");
  const { requireAuth } = useAuth();
  const [state, setState] = useState<State>("idle");
  const [pending, startTransition] = useTransition();

  const save = () =>
    requireAuth(() =>
      startTransition(async () => {
        try {
          const result = await createSearchAlert({ href, label });
          setState(result.ok ? "saved" : result.error === "limit" ? "limit" : "failed");
        } catch {
          setState("failed");
        }
      }),
    );

  return (
    <Card className="flex flex-col gap-2 p-3 text-meta">
      <h2 className="flex items-center gap-2 text-body font-semibold">
        <Bell aria-hidden="true" size={16} />
        {t("title")}
      </h2>
      {state === "saved" ? (
        <p role="status">
          {t("saved")}{" "}
          <Link href="/hesabim/alarmlar">{t("manage")}</Link>
        </p>
      ) : (
        <>
          <p className="text-black/60">{t("text")}</p>
          <Button compact variant="secondary" disabled={pending} onClick={save}>
            {t("save")}
          </Button>
          {state === "limit" || state === "failed" ? (
            <p role="alert" className="text-error">
              {t(state)}
            </p>
          ) : null}
        </>
      )}
    </Card>
  );
}
