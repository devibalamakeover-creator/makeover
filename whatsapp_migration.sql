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
