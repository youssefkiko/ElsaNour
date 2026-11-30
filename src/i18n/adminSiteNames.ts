import ar from "@/i18n/dictionaries/ar.json";
import en from "@/i18n/dictionaries/en.json";
import fr from "@/i18n/dictionaries/fr.json";
import type { AdminLang } from "./adminText";

/** Collection and "what's in the box" names from the shop dictionaries, in the admin language. */
const NAMES = {
  ar: { collections: ar.collections.items, items: ar.product.items },
  fr: { collections: fr.collections.items, items: fr.product.items },
  en: { collections: en.collections.items, items: en.product.items },
};

export const siteNames = (lang: AdminLang) => NAMES[lang];
