-- Run this script in Supabase Dashboard > SQL Editor.
-- This starter schema is intended for a single parlour owner.
create extension if not exists pgcrypto;

create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  created_at timestamptz not null default now()
);

create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  price numeric(10,2) not null default 0 check (price >= 0),
  duration_minutes integer default 30,
  created_at timestamptz not null default now()
);

create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  service_id uuid not null references public.services(id),
  appointment_date date not null,
  appointment_time time not null,
  status text not null default 'Booked'
    check (status in ('Booked','Completed','Cancelled')),
  notes text,
  created_at timestamptz not null default now()
);

-- For a quick private prototype only. Before using real customer data,
-- enable Supabase Auth and replace these policies with owner/user_id-based RLS.
alter table public.customers enable row level security;
alter table public.services enable row level security;
alter table public.appointments enable row level security;

-- Authenticated users can access records in this starter setup.
create policy "Authenticated users manage customers" on public.customers
for all to authenticated using (true) with check (true);
create policy "Authenticated users manage services" on public.services
for all to authenticated using (true) with check (true);
create policy "Authenticated users manage appointments" on public.appointments
for all to authenticated using (true) with check (true);
