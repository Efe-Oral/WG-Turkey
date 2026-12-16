"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/Button";
import { updateApplicationMessage } from "@/lib/account/actions";

const MAX_LENGTH = 3000;

export function ApplicationMessageForm({ initial }: { initial: string }) {
  const t = useTranslations("templatesPage");
  const [text, setText] = useState(initial);
  const [status, setStatus] = useState<"idle" | "saved" | "failed">("idle");
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex flex-col gap-2">
      <label className="flex flex-col gap-1 text-meta font-semibold">
        {t("applicationLabel")}
        <textarea
          rows={8}
          maxLength={MAX_LENGTH}
          value={text}
          placeholder={t("applicationPlaceholder")}
          onChange={(event) => {
            setText(event.target.value);
            setStatus("idle");
          }}
          className="rounded-input border border-black/20 bg-white p-3 text-body font-normal"
        />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          compact
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              const { ok } = await updateApplicationMessage(text);
              setStatus(ok ? "saved" : "failed");
            })
          }
        >
          {t("applicationSave")}
        </Button>
        <p role="status" className={status === "failed" ? "text-meta text-error" : "text-meta"}>
          {status === "saved" ? t("applicationSaved") : status === "failed" ? t("applicationFailed") : ""}
        </p>
      </div>
    </div>
  );
}
