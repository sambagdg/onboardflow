/* Couleur de marque de l'agence : validation et contraste, partagés par le serveur et le navigateur */

// Le bleu actuel de l'app (--primary), utilisé quand l'agence n'a rien choisi
export const DEFAULT_BRAND_COLOR = "#2563eb";

// Fonds de page clair et sombre (--background des deux thèmes)
const LIGHT_BG = "#ffffff";
const DARK_BG = "#0a0a0a";

// Contraste minimal WCAG AA pour du texte normal : la couleur sert aussi pour du texte
const MIN_CONTRAST = 4.5;

// Même règle que le check SQL de la migration 011
export function isHexColor(value: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(value);
}

/* Luminance relative (WCAG) : 0 = noir, 1 = blanc */
function luminance(hex: string): number {
  const channel = (i: number) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

/* Rapport de contraste WCAG entre deux couleurs : de 1 (aucun) à 21 (noir sur blanc) */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/* Texte noir ou blanc selon la couleur de fond, pour rester lisible */
export function textColorOn(hex: string): "#ffffff" | "#0a0a0a" {
  // Seuil où le blanc et le noir offrent le même contraste
  return luminance(hex) > 0.179 ? "#0a0a0a" : "#ffffff";
}

/* Mélange `hex` avec `target` (t = 0 : inchangé, t = 1 : target) */
function mix(hex: string, target: string, t: number): string {
  const channel = (i: number) => {
    const from = parseInt(hex.slice(i, i + 2), 16);
    const to = parseInt(target.slice(i, i + 2), 16);
    return Math.round(from + (to - from) * t).toString(16).padStart(2, "0");
  };
  return `#${channel(1)}${channel(3)}${channel(5)}`;
}

/* Assombrit (ou éclaircit) par petits pas jusqu'à être lisible sur le fond donné */
function ensureContrast(hex: string, background: string, toward: string): string {
  let color = hex;
  for (let step = 1; step <= 10 && contrastRatio(color, background) < MIN_CONTRAST; step++) {
    color = mix(hex, toward, step / 10);
  }
  return color;
}

/*
 * Les variantes de la couleur de marque pour chaque thème.
 * Un jaune vif est illisible en texte sur fond blanc : on le fonce juste assez.
 * Un bleu marine disparaît sur fond noir : on l'éclaircit juste assez.
 */
export function brandPalette(hex: string) {
  const light = ensureContrast(hex, LIGHT_BG, "#000000");
  const dark = ensureContrast(hex, DARK_BG, "#ffffff");
  return { light, lightFg: textColorOn(light), dark, darkFg: textColorOn(dark) };
}

/* Logo de l'agence (bucket public "agency-logos", migration 012) */

export const LOGO_BUCKET = "agency-logos";
// 500 Ko : sous la limite de 1 Mo du bucket ET de celle du corps des server actions (1 Mo)
export const LOGO_MAX_BYTES = 500 * 1024;
export const LOGO_ACCEPT = "image/png,image/jpeg,image/webp";

// URL publique construite sans appel réseau ; même format que storage.getPublicUrl()
export function logoUrl(path: string): string {
  const encoded = path.split("/").map(encodeURIComponent).join("/");
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${LOGO_BUCKET}/${encoded}`;
}
