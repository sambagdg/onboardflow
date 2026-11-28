-- 009 : modèles de checklist réutilisables par l'agence

-- Un modèle = un nom + une liste de tâches types ("Onboarding site vitrine")
create table if not exists public.templates (
  id          uuid primary key default gen_random_uuid(),
  agency_id   uuid not null references auth.users(id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 100),
  created_at  timestamptz not null default now()
);

create index if not exists templates_agency_id_idx on public.templates(agency_id);

-- Les tâches d'un modèle : mêmes champs que tasks, sans l'état (completed, validation)
create table if not exists public.template_tasks (
  id           uuid primary key default gen_random_uuid(),
  template_id  uuid not null references public.templates(id) on delete cascade,
  title        text not null,
  description  text,
  kind         text not null default 'action' check (kind in ('action', 'document')),
  position     int not null default 0
);

create index if not exists template_tasks_template_id_idx on public.template_tasks(template_id);

-- Sécurité : chaque agence ne voit et ne modifie que ses propres modèles.
-- Aucune policy publique : le client n'a jamais besoin de lire un modèle.
alter table public.templates enable row level security;
alter table public.template_tasks enable row level security;

drop policy if exists "agence_manage_templates" on public.templates;
create policy "agence_manage_templates" on public.templates
  for all
  using (auth.uid() = agency_id)
  with check (auth.uid() = agency_id);

drop policy if exists "agence_manage_template_tasks" on public.template_tasks;
create policy "agence_manage_template_tasks" on public.template_tasks
  for all
  using (
    exists (
      select 1 from public.templates
      where templates.id = template_tasks.template_id
        and templates.agency_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.templates
      where templates.id = template_tasks.template_id
        and templates.agency_id = auth.uid()
    )
  );
