ALTER TABLE public.destinations
  ADD COLUMN seo_title text,
  ADD COLUMN seo_description text;

ALTER TABLE public.lodges
  ADD COLUMN seo_title text,
  ADD COLUMN seo_description text,
  ADD COLUMN destination_id uuid REFERENCES public.destinations(id) ON DELETE SET NULL;
CREATE INDEX lodges_destination_id_idx ON public.lodges (destination_id);

-- Scheduled articles go live at their time without anyone pressing Publish.
ALTER POLICY "Public view published articles" ON public.journal_articles
  USING (published OR scheduled_at <= now());