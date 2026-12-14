-- S1.5 sample data for the dev project (Plan §6 "Seed data"). Idempotent: safe to re-run.
-- Not for production — real data is entered by staff (S13.2) or via seed.production.sql (S12.3).
-- Values mirror the Figma exports in docs/figma/. Filter values are slugs; labels come from en.json.

-- Shop settings (placeholders until the owner confirms, Plan §17)
insert into public.shop_settings (shop_name, phone, whatsapp_number, email, address, courier_fee_hint)
values ('Unique Printers', '+94770000000', '+94770000000', 'orders@uniqueprinters.lk',
        'Avissawella, Western Province, Sri Lanka', 'Usually Rs. 300 to 500')
on conflict (singleton) do nothing;

-- Bank account for transfers: a dummy until the owner gives the real one (Plan §17 #3).
-- Staff-only table; customers see it on /order/[code]/payment through the server.
insert into public.bank_details (bank_name, branch, account_name, account_number)
values ('Sample Bank PLC', 'Avissawella', 'Unique Printers', '000000000000')
on conflict (singleton) do nothing;

-- Opening hours: 08:30–18:30, Friday closed (Plan §17 #2). 0 = Sunday.
insert into public.opening_hours (weekday, opens, closes, is_closed)
select d,
       case when d = 5 then null else '08:30'::time end,
       case when d = 5 then null else '18:30'::time end,
       d = 5
from generate_series(0, 6) as d
on conflict (weekday) do nothing;

-- Delivery areas
insert into public.delivery_areas (name, cod_allowed, local_delivery, fee_cents, sort) values
  ('Avissawella town', true, true, 0, 1),
  ('Near Avissawella (Seethawaka area)', true, true, 15000, 2),
  ('Outside Avissawella (courier)', false, false, 0, 3)
on conflict (name) do nothing;

-- Services (Services – Landing – Light.png)
insert into public.services (slug, name, name_i18n, summary, summary_i18n, config, sort) values
  ('invitations', 'Invitation printing', '{"en": "Invitation printing"}',
   'Wedding, birthday & event cards', '{"en": "Wedding, birthday & event cards"}',
   '{"from_cents": 6000, "price_unit": "card", "popular": true, "occasions": ["wedding", "birthday", "baby-shower", "religious", "engagement", "other"], "sizes": ["a5", "a6", "a4", "dl", "custom"], "papers": ["art-card", "matte", "textured", "recycled"], "finishes": ["gloss", "gold-foil", "embossed", "matte-laminated"], "languages": ["sinhala", "tamil", "english", "multi-language"]}', 1),
  ('certificates', 'Certificate printing', '{"en": "Certificate printing"}',
   'School, university & company', '{"en": "School, university & company"}',
   '{"from_cents": 11000, "price_unit": "certificate", "occasions": ["school", "university", "sports", "corporate"], "sizes": ["a4", "a3", "letter"], "papers": ["parchment", "art-card", "glossy"], "finishes": ["embossed", "gold-foil"], "accepts_names_list": true, "price_tables": [{"key": "per_certificate", "rows": [{"label": "1 – 9 certificates", "cents": 15000}, {"label": "10 – 49 certificates", "cents": 13000}, {"label": "50 or more", "cents": 11000}]}]}', 2),
  ('photocopy-laminating', 'Photocopy & laminating', '{"en": "Photocopy & laminating"}',
   'Walk in or upload', '{"en": "Walk in or upload"}',
   '{"from_cents": 800, "price_unit": "page", "sizes": ["a4", "a3"], "colour_modes": ["bw", "colour"], "price_tables": [{"key": "photocopying", "rows": [{"label": "A4 black & white", "cents": 800, "unit": "page"}, {"label": "A4 colour", "cents": 4000, "unit": "page"}, {"label": "A3 black & white", "cents": 2000, "unit": "page"}, {"label": "A3 colour", "cents": 8000, "unit": "page"}]}, {"key": "laminating", "rows": [{"label": "ID card", "cents": 4000}, {"label": "A4", "cents": 9000}, {"label": "A3", "cents": 16000}]}]}', 3),
  ('other-printing', 'Other printing', '{"en": "Other printing"}',
   'Posters, flyers, banners, business cards', '{"en": "Posters, flyers, banners, business cards"}',
   '{"types": ["poster", "flyer", "brochure", "business-card", "banner", "letterhead", "photo-print", "notes"]}', 4),
  ('mobile-reload', 'Mobile reload', '{"en": "Mobile reload"}',
   'All networks · pay at the shop or by bank transfer', '{"en": "All networks · pay at the shop or by bank transfer"}',
   '{"providers": ["dialog", "mobitel", "hutch", "airtel"], "preset_amounts_cents": [10000, 20000, 50000, 100000]}', 5)
on conflict (slug) do nothing;

-- Category tree (Shop – Light.png chips)
insert into public.categories (slug, name, name_i18n, kind, sort) values
  ('school-books', 'School books', '{"en":"School books"}', 'school_book', 1),
  ('story-books', 'Story books', '{"en":"Story books"}', 'story_book', 2),
  ('past-papers', 'Past papers', '{"en":"Past papers"}', 'past_paper', 3),
  ('stationery', 'Stationery', '{"en":"Stationery"}', 'stationery', 4)
on conflict (slug) do nothing;

insert into public.categories (slug, name, name_i18n, kind, parent_id, sort)
select v.slug, v.name, jsonb_build_object('en', v.name), v.kind::public.product_kind, p.id, v.sort
from (values
  ('grade-5-scholarship', 'Grade 5 Scholarship', 'past_paper', 'past-papers', 1),
  ('gce-ol', 'G.C.E. O/L', 'past_paper', 'past-papers', 2),
  ('exercise-books', 'Exercise books', 'stationery', 'stationery', 1),
  ('pens-and-pencils', 'Pens & pencils', 'stationery', 'stationery', 2)
) as v (slug, name, kind, parent_slug, sort)
join public.categories p on p.slug = v.parent_slug
on conflict (slug) do nothing;

-- Products: includes out-of-stock (stock 0), low-stock (stock <= low_stock_at),
-- unlimited (null stock, printed on demand) and one unpublished draft.
insert into public.products
  (slug, name, name_i18n, category_id, kind, description, price_cents, compare_at_cents,
   stock_qty, low_stock_at, is_published, grade, medium, subject, year)
select v.slug, v.name, jsonb_build_object('en', v.name), c.id, v.kind::public.product_kind, v.description,
       v.price, v.compare_at, v.stock, v.low_at, v.published, v.grade, v.medium, v.subject, v.year
from (values
  ('a4-exercise-book-80-pages', 'A4 Exercise Book 80 pages', 'exercise-books', 'stationery',
   'Single-ruled A4 exercise book, 80 pages.', 18000, 22500, 120, 10, true, null, null, null, null::smallint),
  ('blue-ballpoint-pens-pack-of-10', 'Blue Ballpoint Pens (pack of 10)', 'pens-and-pencils', 'stationery',
   'Smooth 0.7 mm blue ballpoint pens.', 25000, null, 6, 10, true, null, null, null, null),
  ('colour-pencils-12', 'Colour Pencils (12 colours)', 'pens-and-pencils', 'stationery',
   'Pack of 12 colour pencils.', 30000, null, 0, 5, true, null, null, null, null),
  ('geometry-box', 'Geometry Box', 'stationery', 'stationery',
   'Compass, divider, protractor, set squares, ruler and eraser.', 52000, 65000, 25, 5, true, null, null, null, null),
  ('a4-printing-paper-ream', 'A4 Printing Paper (500 sheets)', 'stationery', 'stationery',
   '80 gsm A4 copy paper, one ream.', 165000, null, 40, 5, true, null, null, null, null),
  ('sinhala-folk-tales-story-book', 'Sinhala Folk Tales – story book', 'story-books', 'story_book',
   'Illustrated collection of Sri Lankan folk tales.', 45000, null, 15, 3, true, null, 'sinhala', null, null),
  ('grade-6-sinhala-workbook', 'Grade 6 Sinhala Workbook', 'school-books', 'school_book',
   'Practice workbook following the Grade 6 syllabus.', 38000, null, 30, 5, true, 'grade-6', 'sinhala', 'sinhala', null),
  ('grade-8-science-guide', 'Grade 8 Science Guide', 'school-books', 'school_book',
   'Revision guide with model questions.', 72000, null, 3, 5, true, 'grade-8', 'sinhala', 'science', null),
  ('grade-5-past-papers-2024', 'Grade 5 Scholarship Papers 2024 (printed)', 'grade-5-scholarship', 'past_paper',
   'Printed copy of the 2024 Grade 5 Scholarship papers.', 60000, null, null, null, true,
   'grade-5', 'sinhala', 'scholarship', 2024),
  ('grade-10-maths-past-papers-2023', 'Grade 10 Past Papers – Mathematics 2023 (printed)', 'past-papers', 'past_paper',
   'Printed term-test papers for Grade 10 Mathematics.', 65000, null, 0, 5, true,
   'grade-10', 'sinhala', 'mathematics', 2023),
  ('ol-mathematics-past-papers-2023-english', 'O/L Mathematics Past Papers 2023 – English medium (printed)', 'gce-ol', 'past_paper',
   'Printed G.C.E. O/L Mathematics papers, English medium.', 55000, null, null, null, true,
   'grade-11', 'english', 'mathematics', 2023),
  ('draft-scientific-calculator', 'Scientific Calculator (draft)', 'stationery', 'stationery',
   'Unpublished draft product for testing.', 450000, null, 10, 2, false, null, null, null, null)
) as v (slug, name, category_slug, kind, description, price, compare_at, stock, low_at, published, grade, medium, subject, year)
join public.categories c on c.slug = v.category_slug
on conflict (slug) do nothing;

-- Gallery designs (Gallery – Filters sheet – Light.png values). trend_score follows the
-- S5.1 formula: 1000 * pinned + 5 * quotes + views.
insert into public.gallery_designs
  (slug, title, title_i18n, service_slug, sizes, papers, finishes, languages, colours, occasions,
   pinned, view_count, quote_count, trend_score, is_published)
select v.slug, v.title, jsonb_build_object('en', v.title), v.service, v.sizes, v.papers, v.finishes,
       v.languages, v.colours, v.occasions, v.pinned, v.views, v.quotes,
       1000 * v.pinned::int + 5 * v.quotes + v.views, true
from (values
  ('floral-gold-foil', 'Floral gold foil', 'invitations', '{a5}'::text[], '{art-card}'::text[], '{gold-foil}'::text[],
   '{sinhala,english}'::text[], '{gold,ivory}'::text[], '{wedding}'::text[], true, 420, 38),
  ('minimal-ivory', 'Minimal ivory', 'invitations', '{a6}', '{textured}', '{embossed}',
   '{english}', '{ivory}', '{wedding}', false, 310, 22),
  ('rose-engagement', 'Rose engagement', 'invitations', '{a5,dl}', '{matte}', '{gloss}',
   '{tamil,english}', '{pink,ivory}', '{wedding}', false, 150, 9),
  ('balloon-birthday', 'Balloon birthday', 'invitations', '{a6}', '{art-card}', '{gloss}',
   '{english}', '{blue,red}', '{birthday}', false, 205, 12),
  ('pastel-baby-shower', 'Pastel baby shower', 'invitations', '{a5}', '{recycled}', '{matte-laminated}',
   '{sinhala}', '{pink,blue}', '{baby-shower}', false, 98, 5),
  ('dana-ceremony', 'Dana ceremony', 'invitations', '{a5}', '{textured}', '{embossed}',
   '{sinhala}', '{ivory,gold}', '{religious}', false, 76, 4),
  ('school-prize-giving', 'School prize giving', 'certificates', '{a4}', '{art-card}', '{gold-foil}',
   '{sinhala,english}', '{gold,blue}', '{certificates}', false, 180, 15),
  ('corporate-training', 'Corporate training', 'certificates', '{a4}', '{textured}', '{embossed}',
   '{english}', '{black,gold}', '{certificates}', false, 64, 3),
  ('sale-poster', 'Big sale poster', 'other-printing', '{a4,custom}', '{art-card}', '{gloss}',
   '{multi-language}', '{red,black}', '{posters-flyers}', false, 120, 7),
  ('classic-business-card', 'Classic business card', 'other-printing', '{custom}', '{matte}', '{matte-laminated}',
   '{english}', '{black,ivory}', '{other}', false, 88, 6)
) as v (slug, title, service, sizes, papers, finishes, languages, colours, occasions, pinned, views, quotes)
on conflict (slug) do nothing;

-- Trending (S5.1): sample counters become today's design events, then the score is computed
-- the same way the hourly pg_cron job does.
insert into public.design_events (design_id, kind, day, count)
select id, k.kind, (now() at time zone 'Asia/Colombo')::date,
       case k.kind when 'view' then view_count else quote_count end
from public.gallery_designs
cross join (values ('view'::public.design_event_kind), ('quote'::public.design_event_kind)) as k (kind)
where case k.kind when 'view' then view_count else quote_count end > 0
on conflict (design_id, kind, day) do nothing;

select public.refresh_trending();

-- Offers. Each offer and its targets go in one statement so the deferred
-- "at least one inclusion target" check passes even outside a transaction.
with o as (
  insert into public.offers (id, title, kind, value, starts_at, ends_at, show_banner, banner_text, auto_apply)
  values ('00000000-0000-4000-8000-000000000001', 'Wedding invitation sale', 'percent', 20,
          now() - interval '1 day', now() + interval '30 days', true, 'Wedding invitation sale', true)
  on conflict (id) do nothing
  returning id
)
insert into public.offer_targets (offer_id, target_type, target_ref)
select id, 'service'::public.offer_target_type, 'invitations' from o;

with o as (
  insert into public.offers (id, title, kind, value, starts_at, ends_at, max_discount_cents, auto_apply)
  values ('00000000-0000-4000-8000-000000000002', 'Back to school 10% off', 'percent', 10,
          now() - interval '1 day', now() + interval '60 days', 50000, false)
  on conflict (id) do nothing
  returning id
), t as (
  insert into public.offer_targets (offer_id, target_type, target_ref, is_exclusion)
  select id, 'all_products'::public.offer_target_type, null, false from o
  union all
  select id, 'product_kind'::public.offer_target_type, 'past_paper', true from o
)
insert into public.coupons (code, offer_id, max_uses, per_phone_limit)
select 'SCHOOL10', id, 200, 1 from o
on conflict (code) do nothing;
