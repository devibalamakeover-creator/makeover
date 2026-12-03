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
