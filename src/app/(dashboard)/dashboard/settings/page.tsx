import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { createServerClient } from "@/lib/supabase/server";
import { SettingsForm } from "@/components/dashboard/SettingsForm";
import { buttonVariants } from "@/components/ui/button";
import { DEFAULT_BRAND_COLOR } from "@/lib/brand";
import { cn } from "@/lib/utils";
import type { AgencySettings } from "@/types";

export default async function SettingsPage() {
  const supabase = await createServerClient();

  // Les RLS ne renvoient que la ligne de l'agence connectée (aucune ligne tant qu'elle n'a rien enregistré)
  const { data } = await supabase
    .from("agency_settings")
    .select("agency_name, brand_color, logo_path")
    .maybeSingle();

  const settings = data as Pick<AgencySettings, "agency_name" | "brand_color" | "logo_path"> | null;

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-10">
      <div>
        <Link
          href="/dashboard"
          className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "-ml-2 mb-8 gap-1.5 rounded-full")}
        >
          <ArrowLeft className="h-4 w-4" />
          Tous les clients
        </Link>

        <h1 className="text-3xl font-semibold tracking-[-0.03em]">Réglages</h1>
        <p className="mt-1 text-[15px] text-muted-foreground">
          Personnalisez la page que voient vos clients : votre logo, votre nom, vos couleurs.
        </p>
      </div>

      <SettingsForm
        initialName={settings?.agency_name ?? ""}
        initialColor={settings?.brand_color ?? DEFAULT_BRAND_COLOR}
        initialLogoPath={settings?.logo_path ?? null}
      />
    </div>
  );
}
