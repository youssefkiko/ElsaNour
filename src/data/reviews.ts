/**
 * Customer reviews shown in the moving strip on the home page (components/home/Reviews.tsx).
 *
 * ONLY REAL REVIEWS from real customers (WhatsApp, Instagram or phone messages the owner
 * received), copied word for word, with the customer's first name and city only (no surname,
 * no phone number). Never invent or "improve" a review: fake reviews break the customers'
 * trust and are forbidden by consumer law.
 *
 * The strip stays hidden until there are at least 3 reviews.
 */
export type Review = {
  /** First name only, e.g. "سلمى". */
  name: string;
  /** City, only when the customer said it (optional). */
  city?: string;
  /** The customer's own words. */
  text: string;
  /** What she ordered (optional), e.g. "طقم القلب اللامع". */
  product?: string;
  /** Stars out of 5, only when the customer gave a rating herself (optional). */
  rating?: number;
  /** Where the message came from, e.g. "Instagram". */
  source?: string;
  /**
   * Screenshot of the conversation in public/reviews/ (owner choice: shown instead of the text).
   * Cropped to the messages only: no profile photo, account name, phone number or address.
   */
  image?: string;
};

// Owner request 2026-11-30: every photo removed from the site (the review screenshots too).
// Add real reviews again here when the owner sends them.
export const REVIEWS: Review[] = [];
