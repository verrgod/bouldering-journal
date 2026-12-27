-- Expand gym catalogue for the SG/MY locations listed by GearLoop on 2026-12-27.
-- Directory: https://gearloop.app/gyms/
-- Additive only: do not change any existing gym, grade, personal estimate or route.
-- All conversions are indicative; no rope grades are included.
-- VB = -1; V0- = -0.5; V0+ = 0.5. Open-ended bands use conservative scoring proxies as noted below.
-- Single-site gyms use the locality as their outlet. Existing historical outlets stay in the catalogue.

begin;

insert into public.gyms(name) values
  ('BFF Climb'),
  ('Boulder Movement'),
  ('Boulder Planet'),
  ('Boulder+'),
  ('Climb Central'),
  ('Fit Bloc'),
  ('Climba'),
  ('Ground Up Climbing'),
  ('Kinetics Climbing'),
  ('Lighthouse Climbing'),
  ('Oyeyo Boulder Home'),
  ('BUMP Bouldering'),
  ('Camp5'),
  ('B-Hub Bouldering')
on conflict do nothing;

insert into public.gym_outlets(gym_id, name)
select g.id, o.outlet_name
from (values
  ('BFF Climb', 'Bendemeer'),
  ('BFF Climb', 'Tampines Hub'),
  ('BFF Climb', 'Tampines Yoha'),
  ('Boulder Movement', 'Bugis'),
  ('Boulder Movement', 'Rochor'),
  ('Boulder Movement', 'Tai Seng'),
  ('Boulder Planet', 'Sembawang'),
  ('Boulder Planet', 'Tai Seng'),
  ('Boulder+', 'Aperia'),
  ('Boulder+', 'Chevrons'),
  ('Climb Central', 'Funan'),
  ('Climb Central', 'Novena'),
  ('Climb Central', 'SAFRA Choa Chu Kang'),
  ('Climb Central', 'The Kallang'),
  ('Fit Bloc', 'Depot Heights'),
  ('Fit Bloc', 'Kent Ridge'),
  ('Fit Bloc', 'Telok Ayer'),
  ('Climba', 'Robinson Centre'),
  ('Ground Up Climbing', 'Tessensohn'),
  ('Kinetics Climbing', 'Serangoon Road'),
  ('Lighthouse Climbing', 'Pasir Panjang'),
  ('Oyeyo Boulder Home', 'Mackenzie Road'),
  ('BUMP Bouldering', 'Jaya One'),
  ('BUMP Bouldering', 'Pavilion Bukit Jalil'),
  ('Camp5', '1 Utama'),
  ('Camp5', 'KL Eco City'),
  ('Camp5', 'Jumpa'),
  ('Camp5', 'KL East'),
  ('Camp5', 'Utropolis'),
  ('Camp5', 'Paradigm (Johor Bahru)'),
  ('B-Hub Bouldering', 'Seksyen 51A')
) as o(gym_name, outlet_name)
join public.gyms g on lower(btrim(g.name)) = lower(btrim(o.gym_name))
on conflict do nothing;

-- BFF Climb: https://gearloop.app/gyms/bff-climb-singapore/
-- Existing numeric bands retained.

-- Boulder Movement: https://gearloop.app/gyms/boulder-movement/
-- Existing petal bands retained; colour circuit not inserted as duplicate labels.

-- Boulder Planet: https://gearloop.app/gyms/boulder-planet/
-- Existing calibrated numeric bands retained.
insert into public.gym_grades(gym_id, label, sort_order, default_low_v, default_high_v)
select g.id, v.label, v.sort_order, v.low_v::numeric, v.high_v::numeric
from (values
  ('Wildcard', 13, null, null)
) as v(label, sort_order, low_v, high_v)
join public.gyms g on lower(btrim(g.name)) = lower('Boulder Planet')
on conflict do nothing;

-- Boulder+: https://gearloop.app/gyms/boulder-plus/
-- Existing colour bands retained; wildcard intentionally unmapped.
insert into public.gym_grades(gym_id, label, sort_order, default_low_v, default_high_v)
select g.id, v.label, v.sort_order, v.low_v::numeric, v.high_v::numeric
from (values
  ('Wildcard', 9, null, null)
) as v(label, sort_order, low_v, high_v)
join public.gyms g on lower(btrim(g.name)) = lower('Boulder+')
on conflict do nothing;

-- Climb Central: https://gearloop.app/gyms/climb-central/
-- Existing pie bands retained. Photo of gym board differs on some bands; do not overwrite historical analytics.

-- Fit Bloc: https://gearloop.app/gyms/fit-bloc-singapore/
-- Existing bar labels and ranges retained; level 9 is approximately V8+, stored at its floor as conservative score proxy.
insert into public.gym_grades(gym_id, label, sort_order, default_low_v, default_high_v)
select g.id, v.label, v.sort_order, v.low_v::numeric, v.high_v::numeric
from (values
  ('9 bar', 9, 8, 8)
) as v(label, sort_order, low_v, high_v)
join public.gyms g on lower(btrim(g.name)) = lower('Fit Bloc')
on conflict do nothing;

-- Climba: https://gearloop.app/gyms/climba-singapore/
-- Community estimate; the referenced climber also reports red may reach V7.
insert into public.gym_grades(gym_id, label, sort_order, default_low_v, default_high_v)
select g.id, v.label, v.sort_order, v.low_v::numeric, v.high_v::numeric
from (values
  ('Blue', 1, 1, 2),
  ('Yellow', 2, 3, 4),
  ('Red', 3, 5, 6)
) as v(label, sort_order, low_v, high_v)
join public.gyms g on lower(btrim(g.name)) = lower('Climba')
on conflict do nothing;

-- Ground Up Climbing: https://gearloop.app/gyms/ground-up-climbing-singapore/
-- Native V-scale; standard selectable grades, not a claim every grade is currently set.
insert into public.gym_grades(gym_id, label, sort_order, default_low_v, default_high_v)
select g.id, v.label, v.sort_order, v.low_v::numeric, v.high_v::numeric
from (values
  ('VB', 0, -1, -1),
  ('V0', 1, 0, 0),
  ('V1', 2, 1, 1),
  ('V2', 3, 2, 2),
  ('V3', 4, 3, 3),
  ('V4', 5, 4, 4),
  ('V5', 6, 5, 5),
  ('V6', 7, 6, 6),
  ('V7', 8, 7, 7),
  ('V8', 9, 8, 8),
  ('V9', 10, 9, 9),
  ('V10', 11, 10, 10),
  ('V11', 12, 11, 11),
  ('V12', 13, 12, 12)
) as v(label, sort_order, low_v, high_v)
join public.gyms g on lower(btrim(g.name)) = lower('Ground Up Climbing')
on conflict do nothing;

-- Kinetics Climbing: https://gearloop.app/gyms/kinetics-climbing-singapore/
-- Native V-scale; standard selectable grades, not a claim every grade is currently set.
insert into public.gym_grades(gym_id, label, sort_order, default_low_v, default_high_v)
select g.id, v.label, v.sort_order, v.low_v::numeric, v.high_v::numeric
from (values
  ('VB', 0, -1, -1),
  ('V0', 1, 0, 0),
  ('V1', 2, 1, 1),
  ('V2', 3, 2, 2),
  ('V3', 4, 3, 3),
  ('V4', 5, 4, 4),
  ('V5', 6, 5, 5),
  ('V6', 7, 6, 6),
  ('V7', 8, 7, 7),
  ('V8', 9, 8, 8),
  ('V9', 10, 9, 9),
  ('V10', 11, 10, 10),
  ('V11', 12, 11, 11),
  ('V12', 13, 12, 12)
) as v(label, sort_order, low_v, high_v)
join public.gyms g on lower(btrim(g.name)) = lower('Kinetics Climbing')
on conflict do nothing;

-- Lighthouse Climbing: https://gearloop.app/gyms/lighthouse-climbing-singapore/
-- Community estimates of the numbered mahjong tiles.
insert into public.gym_grades(gym_id, label, sort_order, default_low_v, default_high_v)
select g.id, v.label, v.sort_order, v.low_v::numeric, v.high_v::numeric
from (values
  ('1', 1, 1, 1),
  ('2', 2, 2, 2),
  ('3', 3, 3, 3),
  ('4', 4, 4, 4),
  ('5', 5, 5, 5),
  ('6', 6, 6, 6),
  ('7', 7, 7, 7),
  ('8', 8, 8, 8),
  ('9', 9, 9, 9)
) as v(label, sort_order, low_v, high_v)
join public.gyms g on lower(btrim(g.name)) = lower('Lighthouse Climbing')
on conflict do nothing;

-- Oyeyo Boulder Home: https://gearloop.app/gyms/oyeyo-boulder-home-singapore/
-- Native Font grades; exact subgrades use the general OpenBeta conversion linked by GearLoop at https://gearloop.app/convert-grades/. Includes coarse labels as well as common subgrades, not a claim all are currently set.
insert into public.gym_grades(gym_id, label, sort_order, default_low_v, default_high_v)
select g.id, v.label, v.sort_order, v.low_v::numeric, v.high_v::numeric
from (values
  ('4', 1, -0.5, 0.5),
  ('4A', 2, -0.5, -0.5),
  ('4A+', 3, -0.5, -0.5),
  ('4B', 4, 0, 0),
  ('4B+', 5, 0, 0),
  ('4C', 6, 0.5, 0.5),
  ('4C+', 7, 0.5, 0.5),
  ('5', 8, 1, 3),
  ('5A', 9, 1, 1),
  ('5A+', 10, 1, 1),
  ('5B', 11, 1, 2),
  ('5B+', 12, 2, 2),
  ('5C', 13, 2, 2),
  ('5C+', 14, 3, 3),
  ('6A', 15, 3, 3),
  ('6A+', 16, 3, 4),
  ('6B', 17, 4, 4),
  ('6B+', 18, 4, 4),
  ('6C', 19, 5, 5),
  ('6C+', 20, 5, 6),
  ('7A', 21, 6, 6),
  ('7A+', 22, 7, 7),
  ('7B', 23, 7, 8),
  ('7B+', 24, 8, 8),
  ('7C', 25, 9, 9),
  ('7C+', 26, 10, 10),
  ('8A', 27, 11, 11),
  ('8A+', 28, 12, 12)
) as v(label, sort_order, low_v, high_v)
join public.gyms g on lower(btrim(g.name)) = lower('Oyeyo Boulder Home')
on conflict do nothing;

-- BUMP Bouldering: https://gearloop.app/gyms/bump-bouldering/
-- Unofficial estimate of dot order; no gym-published V conversion. Alien V10+ floor stored as 10/10 (conservative scoring proxy).
insert into public.gym_grades(gym_id, label, sort_order, default_low_v, default_high_v)
select g.id, v.label, v.sort_order, v.low_v::numeric, v.high_v::numeric
from (values
  ('1 dot', 1, -1, -1),
  ('2 dots', 2, 0, 0),
  ('3 dots', 3, 1, 1),
  ('4 dots', 4, 2, 2),
  ('5 dots', 5, 3, 3),
  ('6 dots', 6, 4, 4),
  ('7 dots', 7, 5, 5),
  ('8 dots', 8, 6, 6),
  ('9 dots', 9, 7, 7),
  ('10 dots', 10, 8, 8),
  ('11 dots', 11, 9, 9),
  ('12 dots', 12, 10, 10),
  ('Alien', 13, 10, 10)
) as v(label, sort_order, low_v, high_v)
join public.gyms g on lower(btrim(g.name)) = lower('BUMP Bouldering')
on conflict do nothing;

-- Camp5: https://gearloop.app/gyms/camp5/
-- Gym chart https://www.camp5.com/routesetting/; Black is open-ended beyond V8, score uses the published V6–V8 portion only. Roped grades excluded.
insert into public.gym_grades(gym_id, label, sort_order, default_low_v, default_high_v)
select g.id, v.label, v.sort_order, v.low_v::numeric, v.high_v::numeric
from (values
  ('Pink', 1, -1, 1),
  ('Light Blue', 2, 0, 2),
  ('Yellow', 3, 1, 3),
  ('Orange', 4, 2, 4),
  ('Green', 5, 3, 5),
  ('Purple', 6, 4, 6),
  ('Red', 7, 5, 7),
  ('Black', 8, 6, 8)
) as v(label, sort_order, low_v, high_v)
join public.gyms g on lower(btrim(g.name)) = lower('Camp5')
on conflict do nothing;

-- B-Hub Bouldering: https://gearloop.app/gyms/b-hub-bouldering-petaling-jaya/
-- Gym's own wall chart; official site https://bhubbouldering.com/ calls grades B1 through Beast Tag. Beast Tag V9+ floor stored as 9/9; Wildcard intentionally unrated.
insert into public.gym_grades(gym_id, label, sort_order, default_low_v, default_high_v)
select g.id, v.label, v.sort_order, v.low_v::numeric, v.high_v::numeric
from (values
  ('B1', 1, -1, -1),
  ('B2', 2, 0, 0),
  ('B3', 3, 1, 1),
  ('B4', 4, 2, 3),
  ('B5', 5, 3, 4),
  ('B6', 6, 4, 5),
  ('B7', 7, 5, 6),
  ('B8', 8, 6, 7),
  ('B9', 9, 7, 8),
  ('Beast Tag', 10, 9, 9),
  ('Wildcard', 11, null, null)
) as v(label, sort_order, low_v, high_v)
join public.gyms g on lower(btrim(g.name)) = lower('B-Hub Bouldering')
on conflict do nothing;

commit;
