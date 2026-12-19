-- 010 : date limite relative dans les modèles ("logo à fournir sous 7 jours")
-- Un modèle ne connaît pas encore la date de création de l'espace : il stocke un délai en jours,
-- et la vraie date (tasks.due_date) est calculée au moment où l'espace est créé.
-- Vide = pas de date limite.

alter table public.template_tasks
  add column if not exists due_in_days int
  check (due_in_days between 0 and 365);
