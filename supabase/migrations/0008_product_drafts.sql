-- Phase 8: drafts (owner request, 2026-11-30). A product can be saved with only its photos or
-- video, before it has a price; such a draft can never be shown on the site.
alter table public.products alter column price drop not null;
alter table public.products drop constraint if exists products_price_before_showing;
alter table public.products
  add constraint products_price_before_showing check (price is not null or not is_active);
