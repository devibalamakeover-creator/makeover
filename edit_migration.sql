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
