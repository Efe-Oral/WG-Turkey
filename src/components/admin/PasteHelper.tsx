"use client";

import { Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { buildClaudePrompt, parseClaudeAnswer, type PasteResult } from "@/lib/proxy/paste";

const textareaClasses =
  "rounded-input border border-black/20 bg-white p-3 text-body font-normal";

/**
 * Copy the owner's text out to claude.ai, paste the answer back, and the form
 * fills itself. No API call, so no cost beyond the admin's own Claude plan.
 */
export function PasteHelper({ onApply }: { onApply: (result: PasteResult) => boolean }) {
  const t = useTranslations("proxy");
  const [ownerText, setOwnerText] = useState("");
  const [answer, setAnswer] = useState("");
  const [status, setStatus] = useState<{ text: string; error?: boolean }>();

  const copyPrompt = async () => {
    const today = new Date().toISOString().slice(0, 10);
    try {
      await navigator.clipboard.writeText(buildClaudePrompt(ownerText, today));
      setStatus({ text: t("copied") });
    } catch {
      setStatus({ text: t("copyFailed"), error: true });
    }
  };

  const apply = () => {
    const result = parseClaudeAnswer(answer);
    if (!result || result.filled === 0) {
      setStatus({ text: t("answerUnreadable"), error: true });
      return;
    }

    const districtFound = onApply(result);
    setStatus({
      text: [
        t("applied", { count: result.filled }),
        districtFound ? "" : t("districtMissing", { name: result.district ?? "" }),
      ]
        .filter(Boolean)
        .join(" "),
    });
  };

  return (
    <Card className="flex flex-col gap-3 border-2 border-cyan/40 p-4 md:p-6">
      <h2 className="flex items-center gap-2 text-h2 font-semibold">
        <Sparkles aria-hidden="true" size={20} />
        {t("helperTitle")}
      </h2>
      <ol className="list-decimal pl-5 text-meta text-black/70">
        <li>{t("step1")}</li>
        <li>
          {t("step2")}{" "}
          <a href="https://claude.ai/new" target="_blank" rel="noreferrer">
            claude.ai
          </a>
        </li>
        <li>{t("step3")}</li>
      </ol>

      <label className="flex flex-col gap-1 text-meta font-semibold">
        {t("ownerText")}
        <textarea
          rows={6}
          maxLength={20000}
          value={ownerText}
          onChange={(event) => setOwnerText(event.target.value)}
          className={textareaClasses}
        />
      </label>
      <div>
        <Button
          compact
          variant="secondary"
          disabled={ownerText.trim().length < 20}
          onClick={() => void copyPrompt()}
        >
          {t("copyForClaude")}
        </Button>
      </div>

      <label className="flex flex-col gap-1 text-meta font-semibold">
        {t("claudeAnswer")}
        <textarea
          rows={6}
          maxLength={40000}
          value={answer}
          onChange={(event) => setAnswer(event.target.value)}
          className={textareaClasses}
        />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <Button compact disabled={!answer.trim()} onClick={apply}>
          {t("applyToForm")}
        </Button>
        <p role="status" className={status?.error ? "text-meta text-error" : "text-meta"}>
          {status?.text}
        </p>
      </div>
      <p className="text-small text-black/60">{t("photosNote")}</p>
    </Card>
  );
}
