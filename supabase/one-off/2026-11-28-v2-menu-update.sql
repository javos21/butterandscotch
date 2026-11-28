-- One-off: move the production menu from the V1 Christmas menu to the V2 menu.
--
-- Why this exists: supabase/production-seed.sql uses "on conflict do nothing", so a database that
-- was seeded with V1 keeps the V1 sections, names, limits and flavours. This script sets the V2
-- values explicitly. It matches the items by their CURRENT name in production, and it is safe to
-- run more than once (every statement sets absolute values).
--
-- Not changed here (owner decisions):
--   * the production item named "Cupcakes" (flavours include "New Flavor") is left untouched;
--   * prices, photos, descriptions and the item ids are not changed;
--   * settings (WhatsApp, pickup info, policy) are not changed.
--
-- Run only AFTER: a backup has been taken, and migrations 0001-0009 are applied (the menu columns
-- used here exist from V1, so this also runs before 0006-0009; the owner decides the order).
-- The whole script runs in one transaction. If any expected item is missing or duplicated, it
-- stops with an error and changes nothing.

begin;

-- 1. Every item we expect must exist exactly once. Stop before changing anything if not.
do $$
declare
  expected text[] := array[
    'Red Velvet Cupcakes', 'Mini Cookie Bag', 'Cookie Jar', 'Sorrel Cranberry Shortbread',
    'Hummingbird Cake', 'Orange Almond Cake', 'Honey Pistachio Cake', 'Glazed Lemon Loaf',
    'Chocolate Cranberry Loaf'
  ];
  n int;
  nm text;
begin
  foreach nm in array expected loop
    select count(*) into n from items where name = nm;
    if n <> 1 then
      raise exception 'Expected exactly one item named "%", found %. Nothing was changed.', nm, n;
    end if;
  end loop;
end $$;

-- 2. Sections: V2 names and order. Ids match the seed (c1 = cookies, c2 = cakes/cupcakes/loaves).
update sections set name = 'Cookies & Shortbread', sort = 1
  where id = '00000000-0000-0000-0000-0000000000c1';
update sections set name = 'Cakes, Cupcakes & Loaves', sort = 2
  where id = '00000000-0000-0000-0000-0000000000c2';

-- 3. Cookies & Shortbread (section c1).
update items set
  section_id = '00000000-0000-0000-0000-0000000000c1',
  flavours = '{"Dark Chocolate & Toffee","Coconut Butterscotch","Red Velvet","Mix of all 3 flavours"}',
  max_qty = 10, seasonal = false, active = true, sort = 1
  where name = 'Cookie Jar';

update items set
  section_id = '00000000-0000-0000-0000-0000000000c1',
  flavours = '{"Dark Chocolate & Toffee","Coconut Butterscotch","Red Velvet","Mix of all 3 flavours"}',
  max_qty = 10, seasonal = false, active = true, sort = 2
  where name = 'Mini Cookie Bag';

update items set
  section_id = '00000000-0000-0000-0000-0000000000c1',
  allergen_note = 'Egg Free', flavours = '{}', max_qty = 10, seasonal = false, active = true, sort = 3
  where name = 'Sorrel Cranberry Shortbread';

-- 4. Cakes, Cupcakes & Loaves (section c2).
update items set
  section_id = '00000000-0000-0000-0000-0000000000c2',
  flavours = '{"Christmas Themed Icing","Standard"}', max_qty = 10, seasonal = false, active = true, sort = 4
  where name = 'Red Velvet Cupcakes';

update items set
  section_id = '00000000-0000-0000-0000-0000000000c2',
  allergen_note = 'Contains nuts', flavours = '{}', max_qty = 5, seasonal = true, active = true, sort = 1
  where name = 'Hummingbird Cake';

update items set
  section_id = '00000000-0000-0000-0000-0000000000c2',
  allergen_note = 'Contains nuts', flavours = '{}', max_qty = 5, seasonal = false, active = true, sort = 3
  where name = 'Orange Almond Cake';

update items set
  section_id = '00000000-0000-0000-0000-0000000000c2',
  allergen_note = 'Contains nuts', flavours = '{}', max_qty = 5, seasonal = false, active = true, sort = 2
  where name = 'Honey Pistachio Cake';

update items set
  section_id = '00000000-0000-0000-0000-0000000000c2',
  allergen_note = null, flavours = '{}', max_qty = 10, seasonal = false, active = true, sort = 6
  where name = 'Glazed Lemon Loaf';

update items set
  section_id = '00000000-0000-0000-0000-0000000000c2',
  allergen_note = null, flavours = '{}', max_qty = 10, seasonal = false, active = true, sort = 7
  where name = 'Chocolate Cranberry Loaf';

-- 5. Sanity check before committing: the nine items are in the right section with the V2 limits.
do $$
declare
  bad int;
begin
  select count(*) into bad from items
  where (name in ('Cookie Jar', 'Mini Cookie Bag', 'Sorrel Cranberry Shortbread')
           and section_id <> '00000000-0000-0000-0000-0000000000c1')
     or (name in ('Red Velvet Cupcakes', 'Hummingbird Cake', 'Orange Almond Cake', 'Honey Pistachio Cake',
                  'Glazed Lemon Loaf', 'Chocolate Cranberry Loaf')
           and section_id <> '00000000-0000-0000-0000-0000000000c2')
     or (name in ('Cookie Jar', 'Mini Cookie Bag', 'Red Velvet Cupcakes', 'Glazed Lemon Loaf', 'Chocolate Cranberry Loaf')
           and max_qty <> 10)
     or (name = 'Hummingbird Cake' and not seasonal);
  if bad <> 0 then
    raise exception '% item(s) do not match the V2 menu. Rolling back.', bad;
  end if;
end $$;

commit;
