import { EN } from "./i18n-en";
import { ES } from "./i18n-es";
import type { Locale } from "./ui";

export function tFor(locale: Locale): (text: string) => string {
  if (locale === "en") return (text) => EN[text] ?? text;
  if (locale === "es") return (text) => ES[text] ?? text;
  return (text) => text;
}
