-- Espacio Marea - esquema completo. Pegar y ejecutar entero en el SQL Editor de Supabase.
-- Es re-ejecutable: usa "if not exists" en tablas e indices.

create table if not exists staff (
  id bigint generated always as identity primary key,
  name text not null check (length(trim(name)) > 0),
  hourly_cost numeric(12,2) not null default 0 check (hourly_cost >= 0)
);

create table if not exists plans (
  id bigint generated always as identity primary key,
  name text not null check (length(trim(name)) > 0),
  monthly_price numeric(12,2) not null default 0 check (monthly_price >= 0)
);

create table if not exists students (
  id bigint generated always as identity primary key,
  full_name text not null check (length(trim(full_name)) > 0),
  dni text not null unique check (dni ~ '^[0-9]+$'),
  phone text,
  plan_id bigint references plans(id) on delete set null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists slots (
  id bigint generated always as identity primary key,
  weekday smallint not null check (weekday between 1 and 7), -- 1 = lunes
  start_time time not null,
  end_time time not null,
  staff_id bigint references staff(id) on delete set null,
  capacity int check (capacity is null or capacity > 0), -- null = sin limite
  check (end_time > start_time)
);

create table if not exists enrollments (
  id bigint generated always as identity primary key,
  student_id bigint not null references students(id) on delete cascade,
  slot_id bigint not null references slots(id) on delete cascade,
  period text not null check (period ~ '^[0-9]{4}-[0-9]{2}$'), -- 'YYYY-MM'
  unique (student_id, slot_id, period)
);

-- Cambios puntuales: "ese dia voy a otra franja (del mismo dia) o no voy".
-- No modifica enrollments (la eleccion del mes).
create table if not exists slot_changes (
  id bigint generated always as identity primary key,
  student_id bigint not null references students(id) on delete cascade,
  slot_id bigint not null references slots(id) on delete cascade,      -- franja original
  new_slot_id bigint references slots(id) on delete cascade,           -- null = no viene ese dia
  class_date date not null,                                            -- fecha de la clase original
  created_at timestamptz not null default now(),
  unique (student_id, slot_id, class_date),
  check (new_slot_id is null or new_slot_id <> slot_id)
);

create table if not exists payments (
  id bigint generated always as identity primary key,
  student_id bigint not null references students(id) on delete cascade,
  period text not null check (period ~ '^[0-9]{4}-[0-9]{2}$'), -- 'YYYY-MM'
  amount numeric(12,2) not null check (amount > 0),
  method text not null check (method in ('transferencia','efectivo')),
  note text,
  paid_at date not null default current_date
);

create table if not exists settings (
  key text primary key,
  value text not null
);

-- Indices (Postgres no indexa las claves foraneas solo).
create index if not exists idx_students_plan on students(plan_id);
create index if not exists idx_slots_staff on slots(staff_id);
create index if not exists idx_enrollments_period_slot on enrollments(period, slot_id);
create index if not exists idx_enrollments_slot on enrollments(slot_id);
create index if not exists idx_slot_changes_date on slot_changes(class_date);
create index if not exists idx_slot_changes_slot_date on slot_changes(slot_id, class_date);
create index if not exists idx_slot_changes_new_slot_date on slot_changes(new_slot_id, class_date);
create index if not exists idx_slot_changes_student on slot_changes(student_id);
create index if not exists idx_payments_period on payments(period);
create index if not exists idx_payments_student on payments(student_id);

-- Seguridad: todo el acceso pasa por el servidor con la service role key
-- (que ignora RLS). Con RLS activo y sin politicas, anon/authenticated no leen nada.
alter table staff enable row level security;
alter table plans enable row level security;
alter table students enable row level security;
alter table slots enable row level security;
alter table enrollments enable row level security;
alter table slot_changes enable row level security;
alter table payments enable row level security;
alter table settings enable row level security;

-- Defensa extra: quitar permisos a los roles publicos de la API.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
