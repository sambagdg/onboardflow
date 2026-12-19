import Link from "next/link";
import { ArrowLeft, BookmarkPlus, Check, Paperclip } from "lucide-react";
import { createServerClient } from "@/lib/supabase/server";
import { DeleteTemplateButton } from "@/components/dashboard/DeleteTemplateButton";
import { buttonVariants } from "@/components/ui/button";
import { cn, formatDate } from "@/lib/utils";
import type { Template } from "@/types";

export default async function TemplatesPage() {
  const supabase = await createServerClient();

  // Les RLS limitent aux modèles de l'agence connectée
  const { data } = await supabase
    .from("templates")
    .select("*, template_tasks(*)")
    .order("created_at", { ascending: false });

  const templates = (data as Template[]) ?? [];

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-10">
      <div>
        <Link
          href="/dashboard"
          className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "-ml-2 mb-8 gap-1.5 rounded-full")}
        >
          <ArrowLeft className="h-4 w-4" />
          Tous les clients
        </Link>

        <h1 className="text-3xl font-semibold tracking-[-0.03em]">Modèles de checklist</h1>
        <p className="mt-1 text-[15px] text-muted-foreground">
          Réutilisez vos checklists à la création d&apos;un nouvel espace client.
        </p>
      </div>

      {templates.length === 0 ? (
        <div className="flex flex-col items-center gap-5 rounded-2xl border border-dashed px-6 py-16 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border bg-muted/50">
            <BookmarkPlus className="h-6 w-6 text-primary" strokeWidth={1.75} />
          </div>
          <div>
            <p className="mb-1 text-lg font-semibold tracking-tight">Aucun modèle pour l&apos;instant</p>
            <p className="text-balance text-[15px] text-muted-foreground">
              Ouvrez un espace client et cliquez sur l&apos;icône 🔖 pour enregistrer sa checklist comme modèle.
            </p>
          </div>
        </div>
      ) : (
        <ul className="flex flex-col gap-4">
          {templates.map((template) => {
            const tasks = (template.template_tasks ?? []).sort((a, b) => a.position - b.position);
            return (
              <li key={template.id} className="rounded-2xl border">
                <div className="flex items-start justify-between gap-4 px-5 pt-4 pb-3">
                  <div className="min-w-0">
                    <h2 className="truncate font-semibold tracking-tight">{template.name}</h2>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {tasks.length} tâche{tasks.length !== 1 ? "s" : ""} · créé le {formatDate(template.created_at)}
                    </p>
                  </div>
                  <DeleteTemplateButton templateId={template.id} name={template.name} />
                </div>

                <ol className="flex flex-col gap-1.5 border-t px-5 py-3">
                  {tasks.map((t) => (
                    <li key={t.id} className="flex min-w-0 items-center gap-2.5 text-sm">
                      {t.kind === "document" ? (
                        <Paperclip className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-label="Document à joindre" />
                      ) : (
                        <Check className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-label="Action à cocher" />
                      )}
                      <span className="truncate">{t.title}</span>
                      {t.due_in_days != null && (
                        <span
                          title={`À faire sous ${t.due_in_days} jour${t.due_in_days !== 1 ? "s" : ""} après la création de l'espace`}
                          className="ml-auto shrink-0 rounded-full border px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-muted-foreground"
                        >
                          J+{t.due_in_days}
                        </span>
                      )}
                    </li>
                  ))}
                </ol>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
