"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/Button";
import { deleteSearchAlertFromToken } from "@/lib/alerts/actions";

export function UnsubscribeForm({ token }: { token: string }) {
  const t = useTranslations("alerts");
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");
  const [pending, startTransition] = useTransition();

  if (state === "done") return <p role="status">{t("offDone")}</p>;

  return (
    <>
      <p>{t("offQuestion")}</p>
      <Button
        disabled={pending || !token}
        onClick={() =>
          startTransition(async () => {
            const { ok } = await deleteSearchAlertFromToken(token);
            setState(ok ? "done" : "failed");
          })
        }
      >
        {t("offButton")}
      </Button>
      {state === "failed" || !token ? (
        <p role="alert" className="text-error">
          {t("offFailed")}
        </p>
      ) : null}
    </>
  );
}
