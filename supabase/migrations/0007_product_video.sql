-- Phase 8: one short video per product (owner request, 2026-11-30).
-- The video (MP4, H.264, no sound) and its cover photo (same name, .jpg) live in the
-- "products" bucket, next to the photos. Empty = no video.
alter table public.products add column if not exists video text;

-- The bucket now also accepts MP4 videos (max 50 MB per file, the Supabase free-plan limit).
update storage.buckets
set file_size_limit = 52428800,
    allowed_mime_types = array['image/webp', 'image/jpeg', 'image/png', 'video/mp4']
where id = 'products';
