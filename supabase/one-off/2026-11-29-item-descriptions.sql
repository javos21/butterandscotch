-- One-off: give each Christmas menu item its description from the printed Christmas menu.
--
-- Why this exists: the storefront card now shows the description under each item name. Most items
-- had none (or a placeholder fragment), so the cards had no body copy.
--
-- Safe to run more than once: every statement sets an absolute value, matched by the item's
-- current name. Only the description column changes. Prices, photos, flavours, allergen notes,
-- seasonal flags and limits are not touched.
--
-- Owner to check before running on production:
--   * Mini Cookie Bag and Cookie Jar share the printed "Mixed Mini Cookies" copy. Edit if the jar
--     should say something different.
--   * Red Velvet Cupcakes uses the printed cupcake copy without its flavour line, because the
--     flavours in the app are different.

begin;

update items set description = 'Mini cookies filled with one flavour or a mix of two of our most loved flavours. The ideal grab and go gift for anyone in your life who deserves to feel special this season.'
  where name = 'Mini Cookie Bag';

update items set description = 'Mini cookies filled with one flavour or a mix of two of our most loved flavours. The ideal grab and go gift for anyone in your life who deserves to feel special this season.'
  where name = 'Cookie Jar';

update items set description = '12 sweet shortbread bars topped with tangy cranberry and sorrel compote. A Christmas favourite.'
  where name = 'Sorrel Cranberry Shortbread';

update items set description = 'Take our favourite cupcakes and make them Christmas. Perfect for kids and grown ups alike, at a potluck, a Christmas party or as a gift.'
  where name = 'Red Velvet Cupcakes';

update items set description = 'Our classic Christmas favourite. A double-layer 8-inch cake covered in cream cheese frosting, filled with fruits, nuts and Christmas spices.'
  where name = 'Hummingbird Cake';

update items set description = 'A 9-inch French-style cake with a light and fluffy texture, topped with toasted almonds and a sweet orange glaze.'
  where name = 'Orange Almond Cake';

update items set description = 'A decadent 8-inch double-layered pistachio and apricot cake topped with honey buttercream. A taste combination you never knew you needed.'
  where name = 'Honey Pistachio Cake';

update items set description = 'Sweet and slightly tangy glazed lemon loaf, perfect for any time of day.'
  where name = 'Glazed Lemon Loaf';

update items set description = 'The perfect Christmas version of our traditional sweet bread. Tender and moist, full of three kinds of chocolate and cranberries. Perfect any time of day to feel merry and bright.'
  where name = 'Chocolate Cranberry Loaf';

commit;
