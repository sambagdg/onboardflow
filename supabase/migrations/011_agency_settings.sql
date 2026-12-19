-- 011 : réglages de l'agence (nom et couleur affichés au client, logo plus tard)
-- Une ligne par agence : la clé primaire EST l'id du compte, donc impossible d'en avoir deux.

create table if not exists public.agency_settings (
  agency_id    uuid primary key references auth.users(id) on delete cascade,
  agency_name  text check (char_length(agency_name) between 1 and 80),
  -- Format strict "#RRGGBB" : la couleur sera injectée dans le CSS de la page client,
  -- la base refuse donc tout ce qui n'est pas une couleur (pas d'injection de CSS possible)
  brand_color  text check (brand_color ~ '^#[0-9a-fA-F]{6}$'),
  logo_path    text,
  updated_at   timestamptz not null default now()
);

-- Chaque agence ne lit et ne modifie que ses propres réglages.
-- Pas de policy publique : la page client les lit côté serveur (client admin), via le projet.
alter table public.agency_settings enable row level security;

drop policy if exists "agence_manage_settings" on public.agency_settings;
create policy "agence_manage_settings" on public.agency_settings
  for all
  using (auth.uid() = agency_id)
  with check (auth.uid() = agency_id);
