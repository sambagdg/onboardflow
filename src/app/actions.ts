"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createServerClient } from "@/lib/supabase/server";
import { addDays, daysBetween, parisDay, slugify } from "@/lib/utils";
import { createAdminClient } from "@/lib/supabase/admin";
import { LOGO_BUCKET, LOGO_MAX_BYTES, isHexColor } from "@/lib/brand";

export async function login(formData: FormData) {
  const email = formData.get("email") as string;
  const password = formData.get("password") as string;

  const supabase = await createServerClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    redirect(`/login?error=${encodeURIComponent(error.message)}`);
  }

  redirect("/dashboard");
}

export async function register(formData: FormData) {
  const email = formData.get("email") as string;
  const password = formData.get("password") as string;

  const supabase = await createServerClient();
  const { data, error } = await supabase.auth.signUp({ email, password });

  if (error) {
    redirect(`/register?error=${encodeURIComponent(error.message)}`);
  }

  // Email confirmation required — no session yet
  if (!data.session) {
    redirect("/register?confirm=1");
  }

  redirect("/dashboard");
}

export async function logout() {
  const supabase = await createServerClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function createProject(formData: FormData) {
  const clientName = (formData.get("clientName") as string)?.trim();
  const description = (formData.get("description") as string)?.trim();

  if (!clientName) return;

  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const slug = `${slugify(clientName)}-${Date.now()}`;

  const { data, error } = await supabase
    .from("projects")
    .insert({ agency_id: user.id, client_name: clientName, description, slug })
    .select()
    .single();

  if (error) {
    redirect(`/dashboard/new?error=${encodeURIComponent(error.message)}`);
  }

  // Modèle choisi : on copie ses tâches dans le nouvel espace
  const templateId = formData.get("templateId");
  if (typeof templateId === "string" && templateId) {
    // Filtre agency_id en plus des RLS : impossible d'utiliser le modèle d'une autre agence
    const { data: template } = await supabase
      .from("templates")
      .select("id, template_tasks(title, description, kind, position, due_in_days)")
      .eq("id", templateId)
      .eq("agency_id", user.id)
      .maybeSingle();

    const templateTasks = (template?.template_tasks ?? []).sort((a, b) => a.position - b.position);

    if (templateTasks.length > 0) {
      // Délai relatif → vraie date : aujourd'hui (jour de Paris) + N jours
      const today = parisDay();
      const { error: tasksError } = await supabase.from("tasks").insert(
        templateTasks.map((t, i) => ({
          project_id: data.id,
          title: t.title,
          description: t.description,
          kind: t.kind,
          position: i,
          due_date: t.due_in_days != null ? addDays(today, t.due_in_days) : null,
        })),
      );

      // Pas d'espace à moitié créé : on annule le projet si les tâches échouent
      if (tasksError) {
        await supabase.from("projects").delete().eq("id", data.id);
        redirect(`/dashboard/new?error=${encodeURIComponent("Impossible d'appliquer le modèle")}`);
      }
    }
  }

  revalidatePath("/dashboard");
  redirect(`/dashboard/${data.id}`);
}

/* Nom et couleur de l'agence, affichés sur la page de ses clients */
export async function updateSettings(formData: FormData): Promise<{ error?: string }> {
  const agencyName = String(formData.get("agencyName") ?? "").trim();
  const brandColor = String(formData.get("brandColor") ?? "").trim();

  if (agencyName.length > 80) return { error: "Le nom ne doit pas dépasser 80 caractères" };
  // Même règle que le check SQL : seule une vraie couleur peut atteindre le CSS de la page client
  if (brandColor && !isHexColor(brandColor)) {
    return { error: "Couleur invalide (format attendu : #2563eb)" };
  }

  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  // Une seule ligne par agence (clé primaire) : on la crée ou on la met à jour
  const { error } = await supabase.from("agency_settings").upsert(
    {
      agency_id: user.id,
      agency_name: agencyName || null,
      brand_color: brandColor ? brandColor.toLowerCase() : null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "agency_id" },
  );

  if (error) return { error: "Impossible d'enregistrer les réglages" };

  revalidatePath("/dashboard/settings");
  return {};
}

// Le type déclaré par le navigateur se falsifie : on lit les premiers octets du fichier
function sniffImage(bytes: Uint8Array): { mime: string; ext: string } | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.slice(from, to));
  if (bytes[0] === 0x89 && ascii(1, 4) === "PNG") return { mime: "image/png", ext: "png" };
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { mime: "image/jpeg", ext: "jpg" };
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return { mime: "image/webp", ext: "webp" };
  return null;
}

export async function uploadLogo(formData: FormData): Promise<{ error?: string; path?: string }> {
  const file = formData.get("logo");
  if (!(file instanceof File) || file.size === 0) return { error: "Aucun fichier reçu" };
  if (file.size > LOGO_MAX_BYTES) return { error: "Logo trop lourd (500 Ko maximum)" };

  const bytes = new Uint8Array(await file.arrayBuffer());
  const image = sniffImage(bytes);
  if (!image) return { error: "Format non pris en charge (PNG, JPEG ou WebP)" };

  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: current } = await supabase
    .from("agency_settings")
    .select("logo_path")
    .eq("agency_id", user.id)
    .maybeSingle();

  // Nom unique à chaque envoi : le nouveau logo n'est jamais masqué par un ancien en cache
  const path = `${user.id}/logo-${Date.now()}.${image.ext}`;
  const { error: uploadError } = await supabase.storage
    .from(LOGO_BUCKET)
    .upload(path, bytes, { contentType: image.mime });

  if (uploadError) return { error: "Impossible d'envoyer le logo" };

  const { error } = await supabase
    .from("agency_settings")
    .upsert({ agency_id: user.id, logo_path: path, updated_at: new Date().toISOString() }, { onConflict: "agency_id" });

  if (error) {
    // Compensation : pas de fichier orphelin si la ligne n'a pas pu être enregistrée
    await supabase.storage.from(LOGO_BUCKET).remove([path]);
    return { error: "Impossible d'enregistrer le logo" };
  }

  // L'ancien logo ne sert plus (un échec ici ne gêne pas l'agence : simple fichier en trop)
  if (current?.logo_path) await supabase.storage.from(LOGO_BUCKET).remove([current.logo_path]);

  revalidatePath("/dashboard/settings");
  return { path };
}

export async function removeLogo(): Promise<{ error?: string }> {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: current } = await supabase
    .from("agency_settings")
    .select("logo_path")
    .eq("agency_id", user.id)
    .maybeSingle();

  if (!current?.logo_path) return {};

  const { error } = await supabase
    .from("agency_settings")
    .update({ logo_path: null, updated_at: new Date().toISOString() })
    .eq("agency_id", user.id);

  if (error) return { error: "Impossible de retirer le logo" };

  await supabase.storage.from(LOGO_BUCKET).remove([current.logo_path]);

  revalidatePath("/dashboard/settings");
  return {};
}

export async function deleteTemplate(templateId: string) {
  if (typeof templateId !== "string" || !templateId) return;

  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  // Les tâches du modèle partent avec lui (on delete cascade). Les espaces déjà créés ne bougent pas.
  await supabase.from("templates").delete().eq("id", templateId).eq("agency_id", user.id);

  revalidatePath("/dashboard/templates");
  revalidatePath("/dashboard");
}

export async function updateProject(formData: FormData) {
  const id = formData.get("id") as string;
  const clientName = (formData.get("clientName") as string)?.trim();
  const description = (formData.get("description") as string)?.trim();

  if (!id || !clientName) return;

  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  // Liste blanche : seuls ces 2 champs sont modifiables (pas de mass assignment)
  await supabase
    .from("projects")
    .update({ client_name: clientName, description: description || null })
    .eq("id", id)
    .eq("agency_id", user.id);

  revalidatePath("/dashboard");
  revalidatePath(`/dashboard/${id}`);
}

/* Copie les tâches d'un projet dans un nouveau modèle réutilisable */
export async function saveAsTemplate(formData: FormData): Promise<{ error?: string }> {
  const projectId = formData.get("projectId");
  const name = String(formData.get("name") ?? "").trim().slice(0, 100);

  if (typeof projectId !== "string" || !projectId) return { error: "Projet invalide" };
  if (!name) return { error: "Donnez un nom au modèle" };

  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  // On ne copie que des champs « structure » : jamais l'état du client (coché, validé, refus)
  const { data: project } = await supabase
    .from("projects")
    .select("id, created_at, tasks(title, description, kind, position, created_at, due_date)")
    .eq("id", projectId)
    .eq("agency_id", user.id)
    .maybeSingle();

  if (!project) return { error: "Projet introuvable" };

  const tasks = (project.tasks ?? []).sort(
    (a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at),
  );
  if (tasks.length === 0) return { error: "Ce projet n'a aucune tâche à enregistrer" };

  // Le jour (à Paris) où l'espace a été créé : point de départ des délais
  const projectDay = parisDay(new Date(project.created_at));

  const { data: template, error } = await supabase
    .from("templates")
    .insert({ agency_id: user.id, name })
    .select("id")
    .single();

  if (error || !template) return { error: "Impossible de créer le modèle" };

  const { error: tasksError } = await supabase.from("template_tasks").insert(
    tasks.map((t, i) => ({
      template_id: template.id,
      title: t.title,
      description: t.description,
      kind: t.kind,
      position: i,
      // Date fixe → délai depuis la création de l'espace (borné comme le check SQL : 0 à 365)
      due_in_days: t.due_date
        ? Math.min(365, Math.max(0, daysBetween(projectDay, t.due_date)))
        : null,
    })),
  );

  // Pas de modèle vide : si les tâches échouent, on supprime le modèle créé juste avant
  if (tasksError) {
    await supabase.from("templates").delete().eq("id", template.id);
    return { error: "Impossible d'enregistrer les tâches du modèle" };
  }

  return {};
}

/* Page client (sans compte) : le jeton du lien est la seule preuve d'accès */
export async function toggleTaskByToken(
  token: string,
  taskId: string,
  completed: boolean,
) {
  const supabase = createAdminClient();

  const { data: project } = await supabase
    .from("projects")
    .select("id")
    .eq("share_token", token)
    .single();

  if (!project) throw new Error("Lien invalide");

  // Le client admin ignore les RLS : on limite nous-mêmes aux tâches de ce projet
  const { data: task } = await supabase
    .from("tasks")
    .select("kind, approved_at")
    .eq("id", taskId)
    .eq("project_id", project.id)
    .maybeSingle();

  if (!task) throw new Error("Tâche introuvable");
  // Une tâche "document" se valide uniquement en joignant un fichier
  if (task.kind === "document") throw new Error("Cette tâche se valide en joignant un fichier");
  // Une fois validée par l'agence, la tâche est verrouillée pour le client
  if (task.approved_at) throw new Error("Cette tâche a déjà été validée par votre agence");

  // Renvoyer la tâche efface l'ancien message de refus : l'agence voit un nouvel envoi
  const { error } = await supabase
    .from("tasks")
    .update(completed ? { completed: true, review_note: null } : { completed: false })
    .eq("id", taskId)
    .eq("project_id", project.id)
    .is("approved_at", null); // si l'agence valide entre-temps, on ne touche à rien

  if (error) throw new Error(error.message);

  revalidatePath(`/dashboard/${project.id}`);
  revalidatePath("/dashboard");
}

export async function addTask(formData: FormData) {
  const projectId = formData.get("projectId") as string;
  const title = (formData.get("title") as string)?.trim();
  const description = (formData.get("description") as string)?.trim();
  const dueDate = formData.get("dueDate") as string;
  const kind = formData.get("kind") === "document" ? "document" : "action";

  if (!projectId || !title) return;

  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  // Dernière position + 1 (le nombre de tâches crée des doublons après une suppression)
  const { data: last } = await supabase
    .from("tasks")
    .select("position")
    .eq("project_id", projectId)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();

  await supabase.from("tasks").insert({
    project_id: projectId,
    title,
    description: description || null,
    due_date: dueDate || null,
    kind,
    position: (last?.position ?? -1) + 1,
  });

  revalidatePath(`/dashboard/${projectId}`);
}

export async function updateTask(formData: FormData) {
  const taskId = formData.get("taskId") as string;
  const projectId = formData.get("projectId") as string;
  const title = (formData.get("title") as string)?.trim();
  const description = (formData.get("description") as string)?.trim();
  const dueDate = formData.get("dueDate") as string;
  const kind = formData.get("kind") === "document" ? "document" : "action";

  if (!taskId || !projectId || !title) return;

  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  // Liste blanche des champs ; la RLS "agence_manage_tasks" garantit que
  // la tâche appartient à un projet de cette agence
  await supabase
    .from("tasks")
    .update({ title, description: description || null, due_date: dueDate || null, kind })
    .eq("id", taskId)
    .eq("project_id", projectId);

  revalidatePath(`/dashboard/${projectId}`);
}

/* ── Revue par l'agence : Envoyé → Validé, ou retour en À faire avec un message ── */

export async function approveTask(taskId: string, projectId: string) {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  // Seule une tâche envoyée par le client (completed) peut être validée ;
  // la RLS "agence_manage_tasks" garantit qu'elle appartient à cette agence
  await supabase
    .from("tasks")
    .update({ approved_at: new Date().toISOString(), review_note: null })
    .eq("id", taskId)
    .eq("project_id", projectId)
    .eq("completed", true);

  revalidatePath(`/dashboard/${projectId}`);
  revalidatePath("/dashboard");
}

export async function unapproveTask(taskId: string, projectId: string) {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  await supabase
    .from("tasks")
    .update({ approved_at: null })
    .eq("id", taskId)
    .eq("project_id", projectId);

  revalidatePath(`/dashboard/${projectId}`);
  revalidatePath("/dashboard");
}

export async function rejectTask(formData: FormData) {
  const taskId = formData.get("taskId") as string;
  const projectId = formData.get("projectId") as string;
  const note = ((formData.get("note") as string) ?? "").trim().slice(0, 500);

  if (!taskId || !projectId) return;

  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  // Une seule requête : la tâche ne peut pas rester à la fois "validée" et "à refaire"
  await supabase
    .from("tasks")
    .update({ completed: false, approved_at: null, review_note: note || null })
    .eq("id", taskId)
    .eq("project_id", projectId);

  revalidatePath(`/dashboard/${projectId}`);
  revalidatePath("/dashboard");
}

export async function moveTask(projectId: string, taskId: string, direction: "up" | "down") {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  // Même ordre que l'affichage : position, puis date de création en cas d'égalité
  const { data: tasks } = await supabase
    .from("tasks")
    .select("id")
    .eq("project_id", projectId)
    .order("position")
    .order("created_at");

  if (!tasks) return;

  const ids = tasks.map((t) => t.id);
  const from = ids.indexOf(taskId);
  const to = direction === "up" ? from - 1 : from + 1;
  if (from === -1 || to < 0 || to >= ids.length) return;

  [ids[from], ids[to]] = [ids[to], ids[from]];

  // Renumérote toutes les tâches en une seule transaction (migration 006)
  await supabase.rpc("reorder_tasks", { p_project_id: projectId, p_task_ids: ids });

  revalidatePath(`/dashboard/${projectId}`);
}

export async function deleteTask(taskId: string, projectId: string) {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  await supabase.from("tasks").delete().eq("id", taskId);

  revalidatePath(`/dashboard/${projectId}`);
}

export async function deleteProject(id: string) {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  await supabase
    .from("projects")
    .delete()
    .eq("id", id)
    .eq("agency_id", user.id);

  revalidatePath("/dashboard");
  redirect("/dashboard");
}
