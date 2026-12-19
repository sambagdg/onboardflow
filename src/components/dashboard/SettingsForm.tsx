"use client";

import { useRef, useState, useTransition } from "react";
import { Check, ImagePlus, Lock, Paperclip, Trash2 } from "lucide-react";
import { removeLogo, updateSettings, uploadLogo } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  DEFAULT_BRAND_COLOR,
  LOGO_ACCEPT,
  LOGO_MAX_BYTES,
  brandPalette,
  isHexColor,
  logoUrl,
} from "@/lib/brand";

export function SettingsForm({
  initialName,
  initialColor,
  initialLogoPath,
}: {
  initialName: string;
  initialColor: string;
  initialLogoPath: string | null;
}) {
  const [name, setName] = useState(initialName);
  const [color, setColor] = useState(initialColor);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();
  const [logoPath, setLogoPath] = useState(initialLogoPath);

  // Tant que la saisie n'est pas une couleur complète, l'aperçu garde la couleur par défaut
  const pickerColor = isHexColor(color) ? color : DEFAULT_BRAND_COLOR;
  // L'aperçu montre la couleur réellement affichée au client (ajustée si elle manque de contraste)
  const { light: previewColor, lightFg: previewText } = brandPalette(pickerColor);
  const adjusted = previewColor !== pickerColor.toLowerCase();

  function handleSubmit(formData: FormData) {
    setError(null);
    setSaved(false);
    startTransition(async () => {
      const result = await updateSettings(formData);
      if (result.error) setError(result.error);
      else setSaved(true);
    });
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_1fr]">
      <div className="flex flex-col gap-5 rounded-2xl border p-6">
        <LogoField logoPath={logoPath} onChange={setLogoPath} />
        <form action={handleSubmit} className="flex flex-col gap-5">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="agencyName">Nom de l&apos;agence</Label>
            <Input
              id="agencyName"
              name="agencyName"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex : Studio Nova"
              maxLength={80}
            />
            <p className="text-xs text-muted-foreground">Affiché en haut de la page de vos clients.</p>
          </div>
  
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="brandColor">Couleur de marque</Label>
            <div className="flex items-center gap-2">
              {/* Sélecteur natif + saisie hexadécimale : les deux pilotent la même valeur */}
              <input
                type="color"
                value={pickerColor}
                onChange={(e) => setColor(e.target.value)}
                aria-label="Choisir la couleur"
                className="h-9 w-12 shrink-0 cursor-pointer rounded-md border border-input bg-transparent p-1"
              />
              <Input
                id="brandColor"
                name="brandColor"
                value={color}
                onChange={(e) => setColor(e.target.value.trim())}
                placeholder={DEFAULT_BRAND_COLOR}
                maxLength={7}
                spellCheck={false}
                aria-invalid={color !== "" && !isHexColor(color)}
                className="w-32 font-mono"
              />
              <button
                type="button"
                onClick={() => setColor(DEFAULT_BRAND_COLOR)}
                className="text-xs text-muted-foreground transition-colors hover:text-primary"
              >
                Par défaut
              </button>
            </div>
            {color !== "" && !isHexColor(color) && (
              <p className="text-xs text-destructive">Format attendu : # suivi de 6 caractères (ex : #2563eb).</p>
            )}
            {isHexColor(color) && adjusted && (
              <p className="text-xs text-muted-foreground">
                Couleur trop claire pour du texte sur fond blanc : vos clients verront une teinte un peu plus
                foncée ({previewColor}) pour rester lisible.
              </p>
            )}
          </div>
  
          {error && <p className="text-sm text-destructive">{error}</p>}
  
          <div className="flex items-center justify-end gap-3 pt-1">
            {saved && (
              <p role="status" className="flex items-center gap-1.5 text-sm text-emerald-700 dark:text-emerald-400">
                <Check className="h-4 w-4" />
                Enregistré
              </p>
            )}
            <Button type="submit" disabled={pending || (color !== "" && !isHexColor(color))}>
              {pending ? "Enregistrement…" : "Enregistrer"}
            </Button>
          </div>
        </form>
      </div>

      {/* Aperçu : une miniature de la page client, mise à jour à chaque frappe */}
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium text-muted-foreground">Aperçu côté client</p>
        <div aria-hidden className="overflow-hidden rounded-2xl border bg-background">
          <div className="flex h-11 items-center justify-between border-b px-4">
            <span className="flex min-w-0 items-center gap-2">
              {logoPath && (
                // eslint-disable-next-line @next/next/no-img-element -- petite image publique, pas besoin d'optimisation
                <img src={logoUrl(logoPath)} alt="" className="h-6 w-auto max-w-24 shrink-0 object-contain" />
              )}
              <span className="truncate text-sm font-semibold tracking-tight">{name.trim() || "Votre agence"}</span>
            </span>
            <span className="flex shrink-0 items-center gap-1 text-[10px] text-muted-foreground">
              <Lock className="h-3 w-3" />
              Espace privé
            </span>
          </div>
          <div className="flex flex-col gap-3 p-4">
            <p className="text-xs font-medium" style={{ color: previewColor }}>
              Espace d&apos;onboarding
            </p>
            <p className="text-lg font-semibold tracking-tight">Acme Corp</p>
            <div className="rounded-xl border p-3">
              <div className="mb-2 flex items-baseline justify-between text-xs text-muted-foreground">
                <span>2 tâches restantes</span>
                <span className="font-semibold text-foreground">60%</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                <div className="h-full w-3/5 rounded-full" style={{ backgroundColor: previewColor }} />
              </div>
            </div>
            <span
              className="inline-flex w-fit items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium"
              style={{ backgroundColor: previewColor, color: previewText }}
            >
              <Paperclip className="h-3.5 w-3.5" />
              Joindre un fichier
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* Logo : envoyé dès qu'il est choisi (indépendant du bouton « Enregistrer » du nom et de la couleur) */
function LogoField({ logoPath, onChange }: { logoPath: string | null; onChange: (path: string | null) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleFile(file: File | undefined) {
    setError(null);
    if (!file) return;
    // Vérifié aussi côté serveur : ici on évite seulement un envoi inutile
    if (file.size > LOGO_MAX_BYTES) {
      setError("Logo trop lourd (500 Ko maximum)");
      return;
    }
    const formData = new FormData();
    formData.append("logo", file);
    startTransition(async () => {
      const result = await uploadLogo(formData);
      if (result.error) setError(result.error);
      else if (result.path) onChange(result.path);
    });
  }

  function handleRemove() {
    setError(null);
    startTransition(async () => {
      const result = await removeLogo();
      if (result.error) setError(result.error);
      else onChange(null);
    });
  }

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor="logo">Logo</Label>
      <div className="flex items-center gap-4">
        <div className="flex h-16 w-28 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted/40 p-2">
          {logoPath ? (
            // eslint-disable-next-line @next/next/no-img-element -- petite image publique, pas besoin d'optimisation
            <img src={logoUrl(logoPath)} alt="Logo actuel" className="max-h-full max-w-full object-contain" />
          ) : (
            <ImagePlus className="h-5 w-5 text-muted-foreground" aria-hidden />
          )}
        </div>
        <div className="flex flex-col items-start gap-1.5">
          <input
            ref={inputRef}
            id="logo"
            type="file"
            accept={LOGO_ACCEPT}
            className="sr-only"
            disabled={pending}
            onChange={(e) => {
              handleFile(e.target.files?.[0]);
              e.target.value = ""; // permet de renvoyer le même fichier après une erreur
            }}
          />
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" disabled={pending} onClick={() => inputRef.current?.click()}>
              {pending ? "Envoi…" : logoPath ? "Changer" : "Ajouter un logo"}
            </Button>
            {logoPath && (
              <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={handleRemove} className="gap-1.5">
                <Trash2 className="h-3.5 w-3.5" />
                Retirer
              </Button>
            )}
          </div>
          <p className="text-xs text-muted-foreground">PNG, JPEG ou WebP, 500 Ko max. Fond transparent conseillé.</p>
        </div>
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
