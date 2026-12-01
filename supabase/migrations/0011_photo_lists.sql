-- Photo lists: a menu item holds up to 6 photo URLs in display order, and the home page holds up to
-- 6 hero photos. items.image_url stays for now; the first photo of a list mirrors it until the
-- admin and shop code that reads image_url is moved over.

alter table items
  add column photo_urls text[] not null default '{}'
    check (cardinality(photo_urls) <= 6);

alter table settings
  add column hero_photo_urls text[] not null default '{}'
    check (cardinality(hero_photo_urls) <= 6);

-- Existing real photos become a one-photo list. Placeholders and missing images stay empty.
update items
set photo_urls = array[image_url]
where image_url is not null and image_url not like '%placehold.co%';

-- The customer site reads the hero photos through the public view, so it carries them too.
create or replace view public_settings as
  select
    store_open,
    lead_time_days,
    daily_order_cap,
    pickup_info,
    policy_text,
    policy_version,
    whatsapp_number,
    order_close_date,
    last_fulfilment_date,
    pickup_locations,
    hero_photo_urls
  from settings
  where id = 1;

grant select on table public.public_settings to anon, authenticated, service_role;
