-- Support multiple pricing, battery & motor health report options (with optional BaaS) and multi-year inventory on used_vehicles
alter table public.used_vehicles
  add column if not exists battery_options jsonb not null default '[]'::jsonb,
  add column if not exists model_years integer[] not null default '{}';

comment on column public.used_vehicles.battery_options is
  'Array of pricing, battery, motor health report, and optional BaaS configurations for this used vehicle.';
comment on column public.used_vehicles.model_years is
  'Available model years for inventory listings covering multiple years of the same model/battery.';

notify pgrst, 'reload schema';
