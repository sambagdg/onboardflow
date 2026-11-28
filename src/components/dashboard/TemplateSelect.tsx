import Link from "next/link";
import { Label } from "@/components/ui/label";
import type { TemplateOption } from "@/lib/templates";

/* Choix du modèle à la création d'un espace (un <select> natif : accessible et sans JS) */
export function TemplateSelect({ templates }: { templates: TemplateOption[] }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <Label htmlFor="templateId">
          Checklist{" "}
          <span className="font-normal text-muted-foreground">(optionnel)</span>
        </Label>
        <Link
          href="/dashboard/templates"
          className="text-xs text-muted-foreground transition-colors hover:text-primary"
        >
          Gérer les modèles
        </Link>
      </div>
      <select
        id="templateId"
        name="templateId"
        defaultValue=""
        className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
      >
        <option value="">Partir d&apos;une checklist vide</option>
        {templates.map((t) => (
          <option key={t.id} value={t.id}>
            {t.name} · {t.taskCount} tâche{t.taskCount !== 1 ? "s" : ""}
          </option>
        ))}
      </select>
      {templates.length === 0 && (
        <p className="text-xs text-muted-foreground">
          Astuce : sur un espace existant, l&apos;icône 🔖 l&apos;enregistre comme modèle.
        </p>
      )}
    </div>
  );
}
