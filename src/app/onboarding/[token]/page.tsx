import type { CSSProperties } from "react";
import { notFound } from "next/navigation";
import { brandPalette, isHexColor, logoUrl } from "@/lib/brand";
import { cn } from "@/lib/utils";
import { Lock } from "lucide-react";
import { createAdminClient } from "@/lib/supabase/admin";
import { ChecklistClient } from "@/components/onboarding/ChecklistClient";
import { FileUpload } from "@/components/onboarding/FileUpload";
import { Reveal } from "@/components/landing/reveal";
import { withSignedUrls } from "@/lib/storage";
import type { Project } from "@/types";

export default async function OnboardingPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  // Le jeton du lien est la seule preuve d'accès (pas de compte côté client)
  const supabase = createAdminClient();
  const { data } = await supabase
    .from("projects")
    .select("id, agency_id, client_name, description, tasks(*), submissions(*)")
    .eq("share_token", token)
    .single();

  if (!data) notFound();

  const project = data as Project;

  // Réglages de l'agence propriétaire du projet (client admin : on filtre nous-mêmes par agency_id)
  const { data: settings } = await supabase
    .from("agency_settings")
    .select("agency_name, brand_color, logo_path")
    .eq("agency_id", project.agency_id)
    .maybeSingle();

  const agencyName = settings?.agency_name || "OnboardFlow";
  // Revalidée ici aussi : seule une vraie couleur "#RRGGBB" atteint le CSS (défense en profondeur)
  const palette =
    settings?.brand_color && isHexColor(settings.brand_color) ? brandPalette(settings.brand_color) : null;
  const brandStyle = palette
    ? ({
        "--brand-light": palette.light,
        "--brand-light-fg": palette.lightFg,
        "--brand-dark": palette.dark,
        "--brand-dark-fg": palette.darkFg,
      } as CSSProperties)
    : undefined;
  const tasks = (project.tasks ?? []).sort((a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at));
  const submissions = await withSignedUrls(project.submissions ?? []);
  const taskFiles = submissions.filter((s) => s.task_id);
  const generalFiles = submissions.filter((s) => !s.task_id);

  // La progression et le message de fin vivent dans ChecklistClient (une seule source de vérité,
  // mise à jour à chaque coche) : la page ne les calcule plus côté serveur.
  return (
    <div className={cn("flex min-h-screen flex-col bg-background", palette && "brand-scope")} style={brandStyle}>
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/90 backdrop-blur-xl backdrop-saturate-150 supports-backdrop-filter:bg-background/70">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between gap-4 px-4 sm:px-6">
          <span className="flex min-w-0 items-center gap-2.5">
            {settings?.logo_path && (
              // eslint-disable-next-line @next/next/no-img-element -- petite image publique, pas besoin d'optimisation
              <img
                src={logoUrl(settings.logo_path)}
                alt={settings.agency_name ? "" : "Logo de l'agence"}
                className="h-8 w-auto max-w-32 shrink-0 object-contain"
              />
            )}
            {/* Logo sans nom : le logo suffit, on n'affiche pas « OnboardFlow » à côté */}
            {(settings?.agency_name || !settings?.logo_path) && (
              <span className="truncate text-[17px] font-semibold tracking-tight">{agencyName}</span>
            )}
          </span>
          <span className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
            <Lock className="h-3.5 w-3.5" />
            Espace privé
          </span>
        </div>
      </header>

      <Reveal className="mx-auto w-full max-w-2xl flex-1 px-4 py-12 sm:px-6 sm:py-16">
        <div data-reveal className="mb-12">
          <p className="mb-3 text-sm font-medium text-primary">Espace d&apos;onboarding</p>
          <h1 className="text-balance text-4xl font-semibold leading-[1.08] tracking-[-0.035em] sm:text-5xl">
            {project.client_name}
          </h1>
          {project.description && (
            <p className="mt-4 text-lg leading-relaxed text-muted-foreground">{project.description}</p>
          )}
        </div>

        <section data-reveal className="mb-14">
          <h2 className="mb-4 text-lg font-semibold tracking-tight">Votre checklist</h2>
          <ChecklistClient initialTasks={tasks} initialSubmissions={taskFiles} token={token} />
        </section>

        <section data-reveal>
          <h2 className="mb-1 text-lg font-semibold tracking-tight">Autres documents</h2>
          <p className="mb-4 text-sm text-muted-foreground">
            Un fichier qui ne correspond à aucune tâche ? Déposez-le ici.
          </p>
          <FileUpload token={token} initialSubmissions={generalFiles} />
        </section>
      </Reveal>

      {/* L'agence est mise en avant ; l'outil reste discret en bas de page */}
      {settings?.agency_name && (
        <footer className="py-8 text-center text-xs text-muted-foreground">Propulsé par OnboardFlow</footer>
      )}
    </div>
  );
}
