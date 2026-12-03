-- Existing single-parlour schema; run after base tables exist. Back up first.
begin;
-- Preserve existing RLS policies; these grants do not bypass RLS.
grant usage on schema public to authenticated;
grant select,insert,update,delete on public.customers,public.services,public.appointments to authenticated;
alter table public.customers enable row level security;
alter table public.services enable row level security;
alter table public.appointments enable row level security;
alter table public.appointments add column if not exists booked_amount numeric(12,2) check(booked_amount >= 0);
alter table public.appointments add column if not exists completed_at timestamptz;
alter table public.appointments add column if not exists sms_status text not null default 'not_requested';
alter table public.appointments add column if not exists sms_provider_id text;
alter table public.customers add column if not exists sms_consent boolean not null default false;
-- Historical prices are unknown; leave NULL rather than invent historical amounts.
create table if not exists public.booking_payments (
 id uuid primary key default gen_random_uuid(), appointment_id uuid not null references public.appointments(id) on delete restrict,
 amount numeric(12,2) not null check(amount > 0), paid_at timestamptz not null default now(), recorded_by uuid not null references auth.users(id)
);
alter table public.booking_payments enable row level security;
revoke all on public.booking_payments from anon, authenticated;
grant select on public.booking_payments to authenticated;
drop policy if exists booking_payments_read on public.booking_payments;
create policy booking_payments_read on public.booking_payments for select to authenticated using (true);
create or replace function public.makeover_booking_defaults() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='INSERT' then
  select price into new.booked_amount from public.services where id=new.service_id;
  new.sms_status := 'not_requested'; new.sms_provider_id := null;
  if new.booked_amount is null then raise exception 'Service price unavailable'; end if;
 end if;
 if new.status='Completed' and new.completed_at is null then new.completed_at := now(); end if;
 return new;
end $$;
drop trigger if exists makeover_booking_defaults on public.appointments;
create trigger makeover_booking_defaults before insert or update of status on public.appointments for each row execute function public.makeover_booking_defaults();
create or replace function public.record_booking_payment(p_appointment uuid,p_amount numeric) returns uuid language plpgsql security definer set search_path='' as $$
declare a public.appointments%rowtype; paid numeric; result uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if p_amount is null or p_amount <= 0 or p_amount <> round(p_amount,2) or p_amount::text in ('NaN','Infinity','-Infinity') then raise exception 'Enter valid positive amount'; end if;
 select * into a from public.appointments where id=p_appointment for update;
 if not found or a.status='Cancelled' or a.booked_amount is null then raise exception 'Booking unavailable or historical price missing'; end if;
 select coalesce(sum(amount),0) into paid from public.booking_payments where appointment_id=a.id;
 if paid+p_amount>a.booked_amount then raise exception 'Payment exceeds pending balance'; end if;
 insert into public.booking_payments(appointment_id,amount,recorded_by) values(a.id,p_amount,auth.uid()) returning id into result;
 return result;
end $$;
revoke all on function public.record_booking_payment(uuid,numeric) from public,anon;
grant execute on function public.record_booking_payment(uuid,numeric) to authenticated;
-- Protect financial and notification metadata from direct client updates.
revoke update on public.appointments from authenticated, anon, public;
grant update(status,notes,appointment_date,appointment_time) on public.appointments to authenticated;
grant select,update on public.appointments to service_role;
grant select on public.customers,public.services to service_role;
-- Guard cancellation when money was collected; refund workflow not included.
create or replace function public.makeover_guard_booking() returns trigger language plpgsql set search_path='' as $$
begin
 if new.status='Cancelled' and old.status is distinct from new.status and exists(select 1 from public.booking_payments where appointment_id=old.id) then raise exception 'Paid booking cannot be cancelled without refund reconciliation'; end if;
 return new;
end $$;
drop trigger if exists makeover_guard_booking on public.appointments;
create trigger makeover_guard_booking before update of status on public.appointments for each row execute function public.makeover_guard_booking();
alter table public.customers add column if not exists whatsapp_consent boolean not null default false;
notify pgrst,'reload schema';
commit;
