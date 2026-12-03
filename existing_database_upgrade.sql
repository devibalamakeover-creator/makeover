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
-- Run on the existing Business Update database. Existing SMS consent is not reused.
begin;
alter table public.customers add column if not exists whatsapp_consent boolean not null default false;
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
notify pgrst,'reload schema';
commit;
-- Existing trusted single-parlour staff model. Run after business/WhatsApp migrations.
begin;
create table if not exists public.payment_corrections (
 id uuid primary key default gen_random_uuid(), payment_id uuid not null references public.booking_payments(id) on delete restrict,
 old_amount numeric(12,2) not null, new_amount numeric(12,2) not null,
 reason text not null, corrected_by uuid not null references auth.users(id), corrected_at timestamptz not null default now()
);
alter table public.payment_corrections enable row level security;
revoke all on public.payment_corrections from public,anon,authenticated;
grant select on public.payment_corrections to authenticated;
drop policy if exists payment_corrections_read on public.payment_corrections;
create policy payment_corrections_read on public.payment_corrections for select to authenticated using (true);
create or replace function public.correct_makeover_payment(p_id uuid,p_amount numeric,p_reason text) returns void language plpgsql security definer set search_path='' as $$
declare a public.appointments%rowtype; p public.booking_payments%rowtype; other_paid numeric; aid uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if p_amount is null or p_amount::text in ('NaN','Infinity','-Infinity') or p_amount<=0 or p_amount<>round(p_amount,2) or coalesce(trim(p_reason),'')='' then raise exception 'Valid amount and reason required'; end if;
 select appointment_id into aid from public.booking_payments where id=p_id;
 if not found then raise exception 'Payment not found'; end if;
 select * into a from public.appointments where id=aid for update;
 if not found or a.status='Cancelled' or a.booked_amount is null then raise exception 'Booking unavailable'; end if;
 select * into p from public.booking_payments where id=p_id for update;
 if not found then raise exception 'Payment not found'; end if;
 select coalesce(sum(amount),0) into other_paid from public.booking_payments where appointment_id=aid and id<>p_id;
 if other_paid+p_amount>a.booked_amount then raise exception 'Payment exceeds booking amount'; end if;
 if p.amount=p_amount then return; end if;
 insert into public.payment_corrections(payment_id,old_amount,new_amount,reason,corrected_by) values(p_id,p.amount,p_amount,trim(p_reason),auth.uid());
 update public.booking_payments set amount=p_amount where id=p_id;
end $$;
create or replace function public.edit_makeover_booking(p_id uuid,p_customer uuid,p_service uuid,p_date date,p_time time,p_notes text,p_status text) returns void language plpgsql security definer set search_path='' as $$
declare a public.appointments%rowtype; new_price numeric; has_payment boolean;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if p_status is null or p_status not in ('Booked','Completed','Cancelled') or p_date is null or p_time is null then raise exception 'Invalid booking details'; end if;
 select * into a from public.appointments where id=p_id for update;
 if not found or a.status<>'Booked' then raise exception 'Only active bookings can be edited'; end if;
 if not exists(select 1 from public.customers where id=p_customer) then raise exception 'Customer unavailable'; end if;
 select price into new_price from public.services where id=p_service;
 if not found or new_price is null then raise exception 'Service unavailable'; end if;
 select exists(select 1 from public.booking_payments where appointment_id=p_id) into has_payment;
 if has_payment and (p_customer is distinct from a.customer_id or p_service is distinct from a.service_id or p_status='Cancelled') then raise exception 'Paid booking cannot change customer/service or be cancelled without reconciliation'; end if;
 update public.appointments set customer_id=p_customer,service_id=p_service,appointment_date=p_date,appointment_time=p_time,notes=p_notes,status=p_status,
 booked_amount=case when p_service is distinct from a.service_id then new_price else a.booked_amount end
 where id=p_id;
end $$;
revoke all on function public.correct_makeover_payment(uuid,numeric,text) from public,anon;
grant execute on function public.correct_makeover_payment(uuid,numeric,text) to authenticated;
revoke all on function public.edit_makeover_booking(uuid,uuid,uuid,date,time,text,text) from public,anon;
grant execute on function public.edit_makeover_booking(uuid,uuid,uuid,date,time,text,text) to authenticated;
notify pgrst,'reload schema';
commit;
-- Run after business_migration.sql, whatsapp_migration.sql and edit_migration.sql.
-- Single trusted parlour staff model. Back up first. Existing prices are not overwritten.
begin;
create or replace function public.create_makeover_booking(p_customer uuid,p_service uuid,p_date date,p_time time,p_notes text)
returns public.appointments language plpgsql security invoker set search_path='' as $$
declare b public.appointments; v_price numeric;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if p_date is null or p_time is null then raise exception 'Date and time required'; end if;
 select price into v_price from public.services where id=p_service;
 if not found or v_price is null or v_price<0 then raise exception 'Service price unavailable'; end if;
 insert into public.appointments(customer_id,service_id,appointment_date,appointment_time,notes,status,booked_amount)
 values(p_customer,p_service,p_date,p_time,p_notes,'Booked',v_price) returning * into b;
 if b.booked_amount is null then raise exception 'Booking price not saved'; end if;
 return b;
end $$;
revoke all on function public.create_makeover_booking(uuid,uuid,date,time,text) from public,anon;
grant execute on function public.create_makeover_booking(uuid,uuid,date,time,text) to authenticated;
create or replace function public.reconcile_makeover_price(p_id uuid,p_amount numeric)
returns void language plpgsql security definer set search_path='' as $$
declare b public.appointments%rowtype; paid numeric;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 if p_amount is null or p_amount::text in ('NaN','Infinity','-Infinity') or p_amount<0 or p_amount>99999999.99 or p_amount<>round(p_amount,2) then raise exception 'Invalid amount'; end if;
 select * into b from public.appointments where id=p_id for update;
 if not found or b.status='Cancelled' or b.booked_amount is not null then raise exception 'Only unreconciled non-cancelled bookings may be updated'; end if;
 select coalesce(sum(amount),0) into paid from public.booking_payments where appointment_id=p_id;
 if p_amount<paid then raise exception 'Amount cannot be lower than payments received'; end if;
 update public.appointments set booked_amount=p_amount where id=p_id;
end $$;
revoke all on function public.reconcile_makeover_price(uuid,numeric) from public,anon;
grant execute on function public.reconcile_makeover_price(uuid,numeric) to authenticated;
notify pgrst,'reload schema';
commit;
