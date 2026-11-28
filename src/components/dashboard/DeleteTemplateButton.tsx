"use client";

import { useTransition } from "react";
import { Trash2 } from "lucide-react";
import { deleteTemplate } from "@/app/actions";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function DeleteTemplateButton({ templateId, name }: { templateId: string; name: string }) {
  const [pending, startTransition] = useTransition();

  function handleDelete() {
    if (!confirm(`Supprimer le modèle « ${name} » ? Les espaces déjà créés avec ne sont pas touchés.`)) return;
    startTransition(() => deleteTemplate(templateId));
  }

  return (
    <button
      type="button"
      onClick={handleDelete}
      disabled={pending}
      aria-label={`Supprimer le modèle ${name}`}
      className={cn(
        buttonVariants({ variant: "ghost", size: "icon" }),
        "h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive disabled:cursor-wait",
      )}
    >
      <Trash2 className="h-3.5 w-3.5" />
    </button>
  );
}
