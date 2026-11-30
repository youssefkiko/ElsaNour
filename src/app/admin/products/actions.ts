"use server";

import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { ITEM_KEYS, videoPoster } from "@/data/products";
import { adminText, type AdminText } from "@/i18n/adminText";
import { requireAdmin } from "@/lib/admin";
import { getAdminText } from "@/lib/adminLang";
import { fill } from "@/lib/site";
import {
  db,
  getProductRow,
  MAX_PHOTOS,
  PHOTO_BUCKET,
  photoUrlPrefix,
  slugify,
  uniqueSlug,
} from "@/lib/adminProducts";
import { categories } from "@/lib/categories";

export type ProductFormState = {
  error?: string;
  fields?: Record<string, string>;
};

const optionalText = (max: number, msg: string) =>
  z
    .string()
    .trim()
    .max(max, msg)
    .transform((v) => (v === "" ? null : v));

const money = (msg: string) =>
  z
    .string()
    .trim()
    .transform((v) => v.replace(",", "."))
    .refine((v) => /^\d{1,6}(\.\d{1,2})?$/.test(v) && Number(v) > 0, msg)
    .transform(Number);

/** Form rules, with the error messages in the admin language. */
const productSchema = (t: AdminText) =>
  z
    .object({
      // Empty name = a draft (owner request): it gets a temporary name and stays hidden.
      name_ar: z
        .string()
        .trim()
        .refine((v) => v === "" || v.length >= 2, t.server.nameAr)
        .refine((v) => v.length <= 80, t.server.nameLong)
        .transform((v) => (v === "" ? null : v)),
      name_fr: optionalText(80, t.server.nameLong),
      name_en: optionalText(80, t.server.nameLong),
      category: z.enum(categories, t.server.category),
      // Empty price = a draft: saved hidden until a price is given.
      price: z.union([z.literal("").transform(() => null), money(t.server.price)]),
      compare_at: z
        .string()
        .trim()
        .transform((v) => v.replace(",", "."))
        .refine(
          (v) => v === "" || (/^\d{1,6}(\.\d{1,2})?$/.test(v) && Number(v) > 0),
          t.server.oldPrice,
        )
        .transform((v) => (v === "" ? null : Number(v))),
      description_ar: optionalText(1000, t.server.descriptionLong),
      description_fr: optionalText(1000, t.server.descriptionLong),
      description_en: optionalText(1000, t.server.descriptionLong),
      includes: z.array(z.enum(ITEM_KEYS)).max(ITEM_KEYS.length),
      images: z
        .array(z.string().url())
        .max(MAX_PHOTOS, fill(t.server.tooManyPhotos, { max: MAX_PHOTOS })),
      video: z.union([z.literal(""), z.string().url()]),
      colors: z
        .array(
          z.object({
            id: z.string().regex(/^c[a-z0-9]{3,12}$/, t.server.colorInvalid),
            name_ar: z
              .string()
              .trim()
              .min(1, t.server.colorName)
              .max(40, t.server.colorNameLong),
            name_fr: optionalText(40, t.server.colorNameLong),
            name_en: optionalText(40, t.server.colorNameLong),
            images: z
              .array(z.string().url())
              .max(
                MAX_PHOTOS,
                fill(t.server.tooManyColorPhotos, { max: MAX_PHOTOS }),
              ),
            in_stock: z.boolean(),
          }),
        )
        .max(12, t.server.tooManyColors),
      in_stock: z.boolean(),
      is_active: z.boolean(),
    })
    .refine((p) => p.compare_at === null || p.price === null || p.compare_at > p.price, {
      path: ["compare_at"],
      message: t.server.oldPriceHigher,
    });

function readForm(formData: FormData) {
  const json = (k: string): unknown => {
    try {
      return JSON.parse(String(formData.get(k) ?? "[]"));
    } catch {
      return [];
    }
  };
  const images = json("images");
  const colors = json("colors");
  const s = (k: string) => String(formData.get(k) ?? "");
  return {
    name_ar: s("name_ar"),
    name_fr: s("name_fr"),
    name_en: s("name_en"),
    category: s("category"),
    price: s("price"),
    compare_at: s("compare_at"),
    description_ar: s("description_ar"),
    description_fr: s("description_fr"),
    description_en: s("description_en"),
    includes: formData.getAll("includes").map(String),
    images,
    video: s("video").trim(),
    colors,
    in_stock: formData.get("in_stock") === "on",
    is_active: formData.get("is_active") === "on",
  };
}

const photoPath = (url: string) =>
  url.startsWith(photoUrlPrefix()) ? url.slice(photoUrlPrefix().length) : null;

/** Creates a product (id = null) or saves the changes of an existing one. */
export async function saveProduct(
  id: string | null,
  _prev: ProductFormState,
  formData: FormData,
): Promise<ProductFormState> {
  await requireAdmin();
  const { t } = await getAdminText();
  const parsed = productSchema(t).safeParse(readForm(formData));
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      fields[key] ??= issue.message;
    }
    return { error: t.server.fixFields, fields };
  }
  const p = parsed.data;

  // Only photos stored in our own bucket are accepted.
  const allPhotos = [...p.images, ...p.colors.flatMap((c) => c.images)];
  if (allPhotos.some((u) => photoPath(u) === null))
    return { error: t.server.badPhoto };
  if (p.video && photoPath(p.video) === null)
    return { error: t.server.badVideo };
  if (new Set(p.colors.map((c) => c.name_ar)).size !== p.colors.length) {
    return {
      error: t.server.fixFields,
      fields: { colors: t.server.colorNamesDiffer },
    };
  }

  // A draft (no name or no price) is saved hidden: it can't be shown before it is complete.
  const draft = p.name_ar === null || p.price === null;
  const values = {
    // The Arabic name field always holds Arabic, whatever the admin language.
    name_ar: p.name_ar ?? adminText("ar").products.untitled,
    name_fr: p.name_fr,
    name_en: p.name_en,
    category: p.category,
    price: p.price,
    compare_at: p.compare_at,
    description_ar: p.description_ar,
    description_fr: p.description_fr,
    description_en: p.description_en,
    includes: p.includes,
    images: p.images,
    video: p.video || null,
    colors: p.colors,
    in_stock: p.in_stock,
    is_active: p.is_active && !draft,
    updated_at: new Date().toISOString(),
  };

  let removedPhotos: string[] = [];
  if (id) {
    const before = await getProductRow(id);
    if (!before) return { error: t.server.productGone };
    const beforePhotos = [
      ...(before.images ?? []),
      ...(before.colors ?? []).flatMap((c) => c.images ?? []),
    ];
    removedPhotos = beforePhotos.filter((u) => !allPhotos.includes(u));
    // A removed video goes with its cover photo.
    if (before.video && before.video !== p.video)
      removedPhotos.push(before.video, videoPoster(before.video));
    // A draft gets its real address once it has a French or English name.
    const slug =
      before.slug.startsWith("draft-") && slugify(p.name_fr, p.name_en).startsWith("p-") === false
        ? await uniqueSlug(slugify(p.name_fr, p.name_en))
        : undefined;
    const { error } = await db()
      .from("products")
      .update(slug ? { ...values, slug } : values)
      .eq("id", id);
    if (error) {
      console.error("[admin] product update failed:", error.message);
      return { error: t.common.saveFailed };
    }
  } else {
    const named = slugify(p.name_fr, p.name_en);
    const slug = named.startsWith("p-") ? `draft-${crypto.randomUUID().slice(0, 8)}` : await uniqueSlug(named);
    const { data: last } = await db()
      .from("products")
      .select("sort_order")
      .eq("category", p.category)
      .order("sort_order", { ascending: false })
      .limit(1)
      .maybeSingle();
    const { error } = await db()
      .from("products")
      .insert({ ...values, slug, sort_order: (last?.sort_order ?? 0) + 1 });
    if (error) {
      console.error("[admin] product insert failed:", error.message);
      return { error: t.common.saveFailed };
    }
  }

  // Photos taken out of the product are deleted from the storage too.
  const paths = removedPhotos.map(photoPath).filter((x): x is string => !!x);
  if (paths.length) await db().storage.from(PHOTO_BUCKET).remove(paths);

  updateTag("products");
  redirect(draft ? "/admin/products?saved=draft" : "/admin/products?saved=1");
}

/**
 * Deletes a product for good, with its photos and video. Past orders keep their own copy of
 * the name and price, so they are not affected.
 */
export async function deleteProduct(id: string) {
  await requireAdmin();
  const { t } = await getAdminText();
  const row = await getProductRow(id);
  if (!row) redirect("/admin/products");
  const { error } = await db().from("products").delete().eq("id", id);
  if (error) {
    console.error("[admin] product delete failed:", error.message);
    return { error: t.del.failed };
  }
  const files = [
    ...(row.images ?? []),
    ...(row.colors ?? []).flatMap((c) => c.images ?? []),
    ...(row.video ? [row.video, videoPoster(row.video)] : []),
  ];
  const paths = files.map(photoPath).filter((x): x is string => !!x);
  if (paths.length) await db().storage.from(PHOTO_BUCKET).remove(paths);
  updateTag("products");
  redirect("/admin/products?deleted=1");
}

/** Quick switches from the list: in stock / shown on the site. */
export async function toggleProduct(
  id: string,
  field: "in_stock" | "is_active",
  value: boolean,
) {
  await requireAdmin();
  if (!["in_stock", "is_active"].includes(field)) return;
  const { error } = await db()
    .from("products")
    .update({ [field]: value, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) console.error("[admin] product toggle failed:", error.message);
  updateTag("products");
  revalidatePath("/admin/products");
}

/** Moves a product one place up or down inside its collection. */
export async function moveProduct(id: string, direction: "up" | "down") {
  await requireAdmin();
  const row = await getProductRow(id);
  if (!row) return;
  const { data, error } = await db()
    .from("products")
    .select("id, sort_order")
    .eq("category", row.category)
    .order("sort_order")
    .order("created_at");
  if (error || !data) return;
  const list = data.map((r) => r.id as string);
  const i = list.indexOf(id);
  const j = direction === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  // Renumber the whole collection 1, 2, 3... (simple and always consistent).
  await Promise.all(
    list.map((pid, idx) =>
      db()
        .from("products")
        .update({ sort_order: idx + 1 })
        .eq("id", pid),
    ),
  );
  updateTag("products");
  revalidatePath("/admin/products");
}

/**
 * One-time upload links for a product video (MP4 made in the owner's browser) and its
 * cover photo (same name, .jpg).
 */
export async function createVideoUpload(ext: "mp4" | "mov" | "webm" = "mp4") {
  if (!["mp4", "mov", "webm"].includes(ext)) ext = "mp4";
  await requireAdmin();
  const { t } = await getAdminText();
  const base = `v/${crypto.randomUUID()}`;
  const [video, poster] = await Promise.all([
    db().storage.from(PHOTO_BUCKET).createSignedUploadUrl(`${base}.${ext}`),
    db().storage.from(PHOTO_BUCKET).createSignedUploadUrl(`${base}.jpg`),
  ]);
  if (video.error || poster.error || !video.data || !poster.data) {
    console.error(
      "[admin] video upload link failed:",
      video.error?.message ?? poster.error?.message,
    );
    return { error: t.server.videoLink } as const;
  }
  return {
    videoUrl: video.data.signedUrl,
    posterUrl: poster.data.signedUrl,
    publicUrl: `${photoUrlPrefix()}${base}.${ext}`,
  } as const;
}

/**
 * A one-time upload link for a new photo. The browser shrinks the photo first, then
 * sends it straight to Supabase Storage with this link (no size limit of our server).
 */
export async function createPhotoUpload(kind: "webp" | "jpeg") {
  await requireAdmin();
  const { t } = await getAdminText();
  const ext = kind === "webp" ? "webp" : "jpg";
  const path = `p/${crypto.randomUUID()}.${ext}`;
  const { data, error } = await db()
    .storage.from(PHOTO_BUCKET)
    .createSignedUploadUrl(path);
  if (error || !data) {
    console.error("[admin] upload link failed:", error?.message);
    return { error: t.server.photoLink } as const;
  }
  return {
    signedUrl: data.signedUrl,
    publicUrl: `${photoUrlPrefix()}${path}`,
  } as const;
}
