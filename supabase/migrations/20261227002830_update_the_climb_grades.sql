-- The Climb: updated user-provided colour / V / Fontainebleau reference.
-- VB = -1, V0- = -0.5, V0+ = 0.5 for numerical analytics.
-- The Fontainebleau grades are recorded as reference comments for now;
-- the application currently uses only the V-grade estimate columns.
begin;

insert into public.gym_grades (
  gym_id, label, sort_order, default_low_v, default_high_v
)
select g.id, v.label, v.sort_order, v.low_v, v.high_v
from public.gyms g
cross join (values
  ('White',   1, -1.0, -1.0), -- VB;      3
  ('Yellow',  2, -0.5, -0.5), -- V0-;     4A+–4B
  ('Orange',  3,  0.0,  0.0), -- V0;      4B–4B+
  ('Green',   4,  0.5,  0.5), -- V0+;     4B+–4C
  ('Blue',    5,  1.0,  2.0), -- V1–V2;   5A–5C
  ('Red',     6,  3.0,  4.0), -- V3–V4;   5C+–6B+
  ('Pink',    7,  5.0,  5.0), -- V5;      6C–6C+
  ('Purple',  8,  6.0,  6.0), -- V6;      6C+–7A
  ('Grey',    9,  7.0,  7.0), -- V7;      7A+–7B
  ('Brown',  10,  8.0,  8.0), -- V8;      7B–7B+
  ('Black',  11,  9.0, 10.0)  -- V9–V10;  7C–7C+
) as v(label, sort_order, low_v, high_v)
where lower(btrim(g.name)) = 'the climb'
on conflict (gym_id, (lower(btrim(label)))) do update
set label = excluded.label,
    sort_order = excluded.sort_order,
    default_low_v = excluded.default_low_v,
    default_high_v = excluded.default_high_v;

-- Link previously unmapped colours without modifying original_grade,
-- route identity, sends, tags, or any individual grade overrides.
update public.routes r
set gym_grade_id = gg.id
from public.gym_grades gg
join public.gyms g on g.id = gg.gym_id
where r.gym_id = gg.gym_id
  and lower(btrim(g.name)) = 'the climb'
  and r.gym_grade_id is null
  and lower(btrim(r.original_grade)) = lower(btrim(gg.label));

commit;
