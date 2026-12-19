DROP POLICY IF EXISTS "Adventures page is publicly readable" ON public.adventures_page_blocks;

REVOKE ALL ON public.adventures_page_blocks FROM anon;
REVOKE SELECT ON public.adventures_page_blocks FROM authenticated;

GRANT SELECT (id, singleton, hero, philosophy, cta, terrains, styles, signatures)
  ON public.adventures_page_blocks TO anon, authenticated;

CREATE POLICY "Visitors read the live adventures page content"
  ON public.adventures_page_blocks
  FOR SELECT
  TO anon, authenticated
  USING (singleton IS TRUE);