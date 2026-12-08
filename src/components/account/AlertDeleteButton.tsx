"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/Button";
import { deleteSearchAlert } from "@/lib/alerts/actions";

export function AlertDeleteButton({ id, label }: { id: string; label: string }) {
  const t = useTranslations("alerts");
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex shrink-0 flex-col items-end gap-1">
      <Button
        compact
        variant="secondary"
        disabled={pending}
        aria-label={`${t("delete")}: ${label}`}
        onClick={() =>
          startTransition(async () => {
            const { ok } = await deleteSearchAlert(id);
            setFailed(!ok);
            if (ok) router.refresh();
          })
        }
      >
        {t("delete")}
      </Button>
      {failed ? (
        <p role="alert" className="text-small text-error">
          {t("deleteFailed")}
        </p>
      ) : null}
    </div>
  );
}
