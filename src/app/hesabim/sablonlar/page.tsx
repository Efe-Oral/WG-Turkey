import { getTranslations } from "next-intl/server";
import { TemplateDeleteButton } from "@/components/account/SimpleForms";
import { Card } from "@/components/ui/Card";
import { getTemplates } from "@/lib/messaging/queries";
import { ApplicationMessageForm } from "@/components/account/ApplicationMessageForm";
import { getViewer } from "@/lib/auth/viewer";

export default async function TemplatesPage() {
  const [t, templates, viewer] = await Promise.all([
    getTranslations("templatesPage"),
    getTemplates(),
    getViewer(),
  ]);

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-h1 font-semibold">{t("title")}</h1>
      <Card className="flex flex-col gap-2 p-4">
        <h2 className="text-h2 font-semibold">{t("applicationTitle")}</h2>
        <p className="text-meta text-graphite">{t("applicationIntro")}</p>
        <ApplicationMessageForm initial={viewer?.profile.application_message ?? ""} />
      </Card>
      <h2 className="text-h2 font-semibold">{t("otherTemplates")}</h2>
      {templates.length === 0 ? <p>{t("empty")}</p> : null}
      <ul className="flex flex-col gap-3">
        {templates.map((template) => (
          <li key={template.id}>
            <Card className="flex items-start justify-between gap-3 p-4">
              <div className="min-w-0">
                <p className="truncate font-semibold">{template.name}</p>
                <p className="mt-1 whitespace-pre-line text-meta">{template.body}</p>
              </div>
              <TemplateDeleteButton id={template.id} />
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
}
