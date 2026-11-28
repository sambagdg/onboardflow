"use client";

import { useState, useTransition } from "react";
import { BookmarkPlus, Check } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { saveAsTemplate } from "@/app/actions";
import { cn } from "@/lib/utils";

export function SaveTemplateDialog({
  projectId,
  clientName,
  taskCount,
}: {
  projectId: string;
  clientName: string;
  taskCount: number;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedName, setSavedName] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleOpenChange(next: boolean) {
    setOpen(next);
    // À chaque ouverture, on repart d'un formulaire propre
    if (next) {
      setError(null);
      setSavedName(null);
    }
  }

  function handleSubmit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const result = await saveAsTemplate(formData);
      if (result.error) setError(result.error);
      else setSavedName(String(formData.get("name")).trim());
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        disabled={taskCount === 0}
        title={taskCount === 0 ? "Ajoutez des tâches pour créer un modèle" : "Enregistrer comme modèle"}
        className={cn(
          buttonVariants({ variant: "ghost", size: "icon" }),
          "h-8 w-8 text-muted-foreground",
        )}
        aria-label="Enregistrer comme modèle"
      >
        <BookmarkPlus className="h-3.5 w-3.5" />
      </DialogTrigger>

      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Enregistrer comme modèle</DialogTitle>
          <DialogDescription>
            Les {taskCount} tâche{taskCount !== 1 ? "s" : ""} de cet espace seront réutilisables pour vos
            prochains clients. Seule la structure est copiée, pas l&apos;avancement du client.
          </DialogDescription>
        </DialogHeader>

        {savedName ? (
          <div className="mt-2 flex flex-col gap-4">
            <p role="status" className="flex items-center gap-2 text-sm font-medium text-emerald-700 dark:text-emerald-400">
              <Check className="h-4 w-4 shrink-0" />
              Modèle « {savedName} » enregistré.
            </p>
            <div className="flex justify-end">
              <Button type="button" onClick={() => setOpen(false)}>
                Fermer
              </Button>
            </div>
          </div>
        ) : (
          <form action={handleSubmit} className="mt-2 flex flex-col gap-4">
            <input type="hidden" name="projectId" value={projectId} />

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="template-name">Nom du modèle</Label>
              <Input
                id="template-name"
                name="name"
                defaultValue={`Onboarding ${clientName}`}
                maxLength={100}
                required
                autoFocus
              />
            </div>

            {error && <p className="text-sm text-destructive">{error}</p>}

            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Annuler
              </Button>
              <Button type="submit" disabled={pending}>
                {pending ? "Enregistrement…" : "Enregistrer"}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
