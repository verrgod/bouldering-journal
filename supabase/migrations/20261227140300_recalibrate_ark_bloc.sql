begin;

update public.gym_grades gg
set default_low_v = v.level - 1,
    default_high_v = v.level - 1
from public.gyms g
cross join generate_series(1, 10) as v(level)
where gg.gym_id = g.id
  and lower(g.name) = 'ark bloc'
  and lower(gg.label) = v.level::text || ' bloc';

commit;