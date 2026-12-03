-- Run after existing_database_upgrade.sql. Safe to repeat. No historical prices changed.
BEGIN;
ALTER TABLE public.appointments ADD COLUMN IF NOT EXISTS booked_amount numeric(12,2);
CREATE OR REPLACE FUNCTION public.makeover_require_booking_price() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
  SELECT s.price INTO NEW.booked_amount FROM public.services s WHERE s.id=NEW.service_id;
  IF NOT FOUND OR NEW.booked_amount IS NULL OR NEW.booked_amount < 0 OR NEW.booked_amount::text IN ('NaN','Infinity','-Infinity') THEN
    RAISE EXCEPTION 'Valid service price required';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS zz_makeover_require_booking_price ON public.appointments;
CREATE TRIGGER zz_makeover_require_booking_price BEFORE INSERT ON public.appointments
FOR EACH ROW EXECUTE FUNCTION public.makeover_require_booking_price();
-- A NOT VALID constraint preserves legacy NULL rows, but would block unrelated edits
-- to them; use an AFTER INSERT guard instead to ensure no new NULL price can persist.
CREATE OR REPLACE FUNCTION public.makeover_check_insert_price() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
  IF NEW.booked_amount IS NULL THEN RAISE EXCEPTION 'Booking price was not saved'; END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS makeover_check_insert_price ON public.appointments;
CREATE TRIGGER makeover_check_insert_price AFTER INSERT ON public.appointments
FOR EACH ROW EXECUTE FUNCTION public.makeover_check_insert_price();
NOTIFY pgrst, 'reload schema';
COMMIT;
SELECT tgname, tgenabled FROM pg_trigger WHERE tgrelid='public.appointments'::regclass AND NOT tgisinternal ORDER BY tgname;
