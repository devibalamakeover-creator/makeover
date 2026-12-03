BEGIN;
CREATE TABLE IF NOT EXISTS public.products (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
 product_name text NOT NULL CHECK(length(trim(product_name))>0),
 image_path text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS description text, ADD COLUMN IF NOT EXISTS is_active boolean DEFAULT true, ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.products TO authenticated;
DROP POLICY IF EXISTS makeover_products_owner ON public.products;
CREATE POLICY makeover_products_owner ON public.products AS RESTRICTIVE FOR ALL TO public USING (auth.uid()=user_id) WITH CHECK (auth.uid()=user_id);
DROP POLICY IF EXISTS makeover_products_access ON public.products;
CREATE POLICY makeover_products_access ON public.products FOR ALL TO authenticated USING(auth.uid()=user_id) WITH CHECK(auth.uid()=user_id);
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types) VALUES('product-images','product-images',false,5242880,ARRAY['image/jpeg','image/png','image/webp']) ON CONFLICT(id) DO UPDATE SET public=false,file_size_limit=5242880,allowed_mime_types=EXCLUDED.allowed_mime_types;
DROP POLICY IF EXISTS makeover_images_guard ON storage.objects;
CREATE POLICY makeover_images_guard ON storage.objects AS RESTRICTIVE FOR ALL TO public USING(bucket_id<>'product-images' OR (storage.foldername(name))[1]=auth.uid()::text) WITH CHECK(bucket_id<>'product-images' OR (storage.foldername(name))[1]=auth.uid()::text);
DROP POLICY IF EXISTS makeover_images_access ON storage.objects;
CREATE POLICY makeover_images_access ON storage.objects FOR ALL TO authenticated USING(bucket_id='product-images' AND (storage.foldername(name))[1]=auth.uid()::text) WITH CHECK(bucket_id='product-images' AND (storage.foldername(name))[1]=auth.uid()::text);
CREATE OR REPLACE FUNCTION public.update_product_timestamp() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$ BEGIN NEW.updated_at=now(); RETURN NEW; END; $$;
DROP TRIGGER IF EXISTS trg_product_updated ON public.products;
CREATE TRIGGER trg_product_updated BEFORE UPDATE ON public.products FOR EACH ROW EXECUTE FUNCTION public.update_product_timestamp();
COMMIT;
