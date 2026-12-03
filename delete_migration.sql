-- Run after the existing business/edit migrations. Back up first.
BEGIN;
CREATE TABLE IF NOT EXISTS public.makeover_deletion_audit (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), kind text NOT NULL, record_id uuid NOT NULL,
 snapshot jsonb NOT NULL, deleted_by uuid NOT NULL, deleted_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.makeover_deletion_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.makeover_deletion_audit FROM PUBLIC, anon, authenticated;
-- Keep existing single-parlour authenticated staff model. Do not grant anonymous access.
CREATE OR REPLACE FUNCTION public.delete_makeover_record(p_kind text,p_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE snap jsonb; aid uuid;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
 CASE p_kind
 WHEN 'customer' THEN
  SELECT to_jsonb(c) INTO snap FROM public.customers c WHERE id=p_id FOR UPDATE;
  IF EXISTS(SELECT 1 FROM public.appointments WHERE customer_id=p_id) THEN RAISE EXCEPTION 'Customer has bookings. Resolve those bookings first.'; END IF;
  DELETE FROM public.customers WHERE id=p_id;
 WHEN 'service' THEN
  SELECT to_jsonb(s) INTO snap FROM public.services s WHERE id=p_id FOR UPDATE;
  IF EXISTS(SELECT 1 FROM public.appointments WHERE service_id=p_id) THEN RAISE EXCEPTION 'Service has bookings. Resolve those bookings first.'; END IF;
  DELETE FROM public.services WHERE id=p_id;
 WHEN 'booking' THEN
  SELECT to_jsonb(a) INTO snap FROM public.appointments a WHERE id=p_id FOR UPDATE;
  IF EXISTS(SELECT 1 FROM public.booking_payments WHERE appointment_id=p_id) THEN RAISE EXCEPTION 'Booking has payments. Do not delete actual receipts; reconcile them first.'; END IF;
  DELETE FROM public.appointments WHERE id=p_id;
 WHEN 'payment' THEN
  SELECT appointment_id INTO aid FROM public.booking_payments WHERE id=p_id;
  PERFORM 1 FROM public.appointments WHERE id=aid FOR UPDATE;
  SELECT to_jsonb(p) INTO snap FROM public.booking_payments p WHERE id=p_id FOR UPDATE;
  IF snap IS NOT NULL THEN
   snap := snap || jsonb_build_object('corrections',coalesce((SELECT jsonb_agg(to_jsonb(c)) FROM public.payment_corrections c WHERE payment_id=p_id),'[]'::jsonb));
   DELETE FROM public.payment_corrections WHERE payment_id=p_id;
   DELETE FROM public.booking_payments WHERE id=p_id;
  END IF;
 ELSE RAISE EXCEPTION 'Unsupported record type';
 END CASE;
 IF snap IS NULL THEN RAISE EXCEPTION 'Record not found or already deleted'; END IF;
 INSERT INTO public.makeover_deletion_audit(kind,record_id,snapshot,deleted_by) VALUES(p_kind,p_id,snap,auth.uid());
END $$;
REVOKE ALL ON FUNCTION public.delete_makeover_record(text,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.delete_makeover_record(text,uuid) TO authenticated;
-- Force ordinary clients through guarded audited deletion.
REVOKE DELETE ON public.customers,public.services,public.appointments FROM PUBLIC,anon,authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;
