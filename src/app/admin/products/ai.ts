"use server";

import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { ITEM_KEYS } from "@/data/products";
import { requireAdmin } from "@/lib/admin";
import { getAdminText } from "@/lib/adminLang";
import { photoUrlPrefix } from "@/lib/adminProducts";
import { categories } from "@/lib/categories";

/**
 * "Write from the photo" in the admin (owner request, 2026-11-30): Claude looks at the
 * product's main photo and proposes the name and description in Arabic, French and English,
 * the collection and what is in the box. The owner reviews everything before saving.
 * Needs ANTHROPIC_API_KEY (server only, never sent to the browser).
 */

const Draft = z.object({
  name_ar: z.string(),
  name_fr: z.string(),
  name_en: z.string(),
  description_ar: z.string(),
  description_fr: z.string(),
  description_en: z.string(),
  category: z.enum(categories),
  includes: z.array(z.enum(ITEM_KEYS)),
});

export type ProductDraft = z.infer<typeof Draft>;

const SYSTEM = `You write product texts for Elsanour, a Moroccan online shop of women's fashion jewelry (watches, necklaces, earrings, bracelets, rings, sets, gift packs), sold with cash on delivery and delivered in an elegant gift box.

From the product photo, write:
- name_ar / name_fr / name_en: a short, elegant product name (2-4 words), like "طقم الأوراق اللامعة" / "Parure Feuilles Scintillantes" / "Sparkling Leaves Set". Start with the kind of piece (قلادة / طقم / ساعة ... ; Collier / Parure / Montre ...).
- description_ar / description_fr / description_en: 2 short sentences. First, exactly what is visible: the pieces, their shape and color tone. Then one warm sentence about wearing it or offering it as a gift in its elegant box. Modern Standard Arabic for Arabic, natural French, natural English. No emojis, no hashtags.
- category: the collection. A matching set of several pieces is "sets"; a box with a watch and jewelry is "packs"; a single piece uses its own collection.
- includes: the pieces visible in the photo, plus "giftBox".

Rules: this is fashion jewelry, not precious metal - say "gold-tone" / "بلون ذهبي" / "couleur dorée", never gold, silver, diamonds, real stones, sizes or materials you cannot see. Never name or hint at a brand, even if the design looks like a famous one.`;

export async function describeProductFromPhoto(
  photoUrl: string,
): Promise<{ draft: ProductDraft } | { error: string }> {
  await requireAdmin();
  const { t } = await getAdminText();
  if (!process.env.ANTHROPIC_API_KEY) return { error: t.ai.noKey };
  if (typeof photoUrl !== "string" || !photoUrl.startsWith(photoUrlPrefix())) return { error: t.ai.needPhoto };

  const client = new Anthropic();
  try {
    const response = await client.beta.messages.parse({
      model: "claude-opus-5-5",
      max_tokens: 16000,
      // Simple writing task: low effort keeps it quick and cheap.
      output_config: { effort: "low", format: betaZodOutputFormat(Draft) },
      // If the model declines a request, the API retries it on another model by itself.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: SYSTEM,
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "url", url: photoUrl } },
            { type: "text", text: "Write the texts for this product." },
          ],
        },
      ],
    });
    if (response.stop_reason === "refusal" || !response.parsed_output) {
      console.error("[admin ai] no draft:", response.stop_reason);
      return { error: t.ai.failed };
    }
    return { draft: response.parsed_output };
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) return { error: t.ai.noKey };
    if (error instanceof Anthropic.RateLimitError) return { error: t.ai.busy };
    console.error("[admin ai] request failed:", error instanceof Anthropic.APIError ? error.status : error);
    return { error: t.ai.failed };
  }
}
