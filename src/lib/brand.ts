/* Couleur de marque de l'agence : validation et contraste, partagés par le serveur et le navigateur */

// Le bleu actuel de l'app (--primary), utilisé quand l'agence n'a rien choisi
export const DEFAULT_BRAND_COLOR = "#2563eb";

// Même règle que le check SQL de la migration 011
export function isHexColor(value: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(value);
}

/* Texte noir ou blanc selon la couleur de fond, pour rester lisible (luminance relative WCAG) */
export function textColorOn(hex: string): "#ffffff" | "#0a0a0a" {
  const channel = (i: number) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const luminance = 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
  // Seuil où le blanc et le noir offrent le même contraste
  return luminance > 0.179 ? "#0a0a0a" : "#ffffff";
}
