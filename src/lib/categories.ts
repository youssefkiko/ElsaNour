// Shop categories (collections). The names are in the dictionaries (collections.items).
export const categories = ["necklaces", "earrings", "rings", "bracelets", "watches", "sets", "packs"] as const;
export type Category = (typeof categories)[number];

/**
 * Collections hidden from the shop for now (owner request, 2026-11-30): no menu link, no home row,
 * no page (404). The owner will need them later: take them out of this list to show them again.
 */
export const HIDDEN_COLLECTIONS: readonly Category[] = ["earrings", "bracelets", "rings"];

/**
 * Collections kept in the menu and on the home page even while empty (owner request,
 * 2026-11-30: he will fill them). The others appear once they have a product.
 */
export const ALWAYS_SHOWN_COLLECTIONS: readonly Category[] = ["sets", "necklaces", "watches", "packs"];

/** A collection customers can see. */
export const isShownCollection = (c: Category) => !HIDDEN_COLLECTIONS.includes(c);

export const isCategory = (value: string): value is Category =>
  (categories as readonly string[]).includes(value);

export const categoryHref = (locale: string, category: Category) => `/${locale}/category/${category}`;
