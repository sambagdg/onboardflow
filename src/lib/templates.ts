import type { createServerClient } from "@/lib/supabase/server";

export interface TemplateOption {
  id: string;
  name: string;
  taskCount: number;
}

/* Modèles de l'agence connectée (les RLS filtrent), pour le choix à la création d'un espace */
export async function getTemplateOptions(
  supabase: Awaited<ReturnType<typeof createServerClient>>,
): Promise<TemplateOption[]> {
  const { data } = await supabase
    .from("templates")
    .select("id, name, template_tasks(count)")
    .order("name");

  return (data ?? []).map((t) => ({
    id: t.id,
    name: t.name,
    // Supabase renvoie l'agrégat sous la forme [{ count: n }]
    taskCount: (t.template_tasks as unknown as { count: number }[])?.[0]?.count ?? 0,
  }));
}
