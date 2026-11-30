-- Phase 8: when a phone can't shrink a video, the admin sends it as it is (owner request,
-- 2026-11-30): the bucket also accepts iPhone .mov (video/quicktime) and .webm videos.
-- (Applied by Claude through the Storage API with the secret key; kept here for the record.)
update storage.buckets
set allowed_mime_types = array['image/webp', 'image/jpeg', 'image/png', 'video/mp4', 'video/quicktime', 'video/webm']
where id = 'products';
