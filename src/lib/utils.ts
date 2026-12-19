import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function formatDate(dateString: string): string {
  return new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(dateString));
}

/* Date limite "AAAA-MM-JJ" → "25 oct." (sans décalage de fuseau) */
export function formatDueDate(dueDate: string): string {
  return new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${dueDate}T00:00:00Z`));
}

/* En retard si la date est passée (jour de Paris) et la tâche non faite */
export function isOverdue(
  dueDate: string | null | undefined,
  completed: boolean,
): boolean {
  if (!dueDate || completed) return false;
  return dueDate < parisDay();
}

/* Le jour "AAAA-MM-JJ" à Paris pour un instant donné (sv-SE formate justement en AAAA-MM-JJ) */
export function parisDay(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(date);
}

/* "2026-11-28" + 7 → "2026-12-05" (calcul en UTC : pas de piège heure d'été) */
export function addDays(day: string, days: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/* Nombre de jours entre deux jours "AAAA-MM-JJ" (négatif si `to` est avant `from`) */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}
