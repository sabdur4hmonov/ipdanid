import type { Locale } from "./core/types";
export const baseLocale = (locale: Locale): "uz" | "ru" | "en" => locale === "uz-Cyrl" ? "uz" : locale;
const letters: Record<string, string> = {
  a:"а", b:"б", d:"д", e:"е", f:"ф", g:"г", h:"ҳ", i:"и", j:"ж", k:"к", l:"л", m:"м", n:"н", o:"о", p:"п", q:"қ", r:"р", s:"с", t:"т", u:"у", v:"в", x:"х", y:"й", z:"з", "o‘":"ў", "g‘":"ғ", sh:"ш", ch:"ч", yo:"ё", yu:"ю", ya:"я", "‘":"ъ",
};
export function uzbekCyrillic(text: string): string {
  return text.replace(/[’ʻʼ']/g,"‘").replace(/o‘|g‘|sh|ch|yo|yu|ya|[a-z‘]/gi, (part) => {
    const value=letters[part.toLowerCase()] ?? part;
    if (part.length > 1 && part === part.toUpperCase()) return value.toUpperCase();
    return part[0] === part[0].toUpperCase() ? value[0].toUpperCase()+value.slice(1) : value;
  });
}
export const scriptText = (text: string, locale: Locale) => locale === "uz-Cyrl" ? uzbekCyrillic(text) : text;
