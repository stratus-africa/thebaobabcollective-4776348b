ALTER TABLE public.enquiries
  ADD COLUMN priority text NOT NULL DEFAULT 'normal',
  ADD COLUMN archived_at timestamptz,
  ADD COLUMN follow_up_on date,
  ADD CONSTRAINT enquiries_priority_check CHECK (priority IN ('high', 'normal', 'low')),
  -- 'handled' stays valid: it is the historical status and older app versions still write it.
  ADD CONSTRAINT enquiries_status_check CHECK (status IN
    ('new', 'contacted', 'quoted', 'follow_up', 'confirmed', 'lost', 'spam', 'handled'));

COMMENT ON COLUMN public.enquiries.follow_up_on IS 'Due date of the open follow-up; maintained by a trigger on enquiry_followups.';

CREATE INDEX IF NOT EXISTS enquiries_created_at_idx ON public.enquiries (created_at DESC, id);
CREATE INDEX enquiries_follow_up_on_idx ON public.enquiries (follow_up_on) WHERE follow_up_on IS NOT NULL;

DROP POLICY "Anyone can submit an enquiry" ON public.enquiries;
CREATE POLICY "Anyone can submit an enquiry" ON public.enquiries
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    length(btrim(name)) > 0 AND length(btrim(email)) > 0 AND length(btrim(message)) > 0
    AND status = 'new' AND priority = 'normal'
    AND archived_at IS NULL AND follow_up_on IS NULL
    AND handled_at IS NULL AND handled_by IS NULL
  );

-- Internal notes
CREATE TABLE public.enquiry_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enquiry_id uuid NOT NULL REFERENCES public.enquiries(id) ON DELETE CASCADE,
  note text NOT NULL CHECK (length(btrim(note)) BETWEEN 1 AND 4000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX enquiry_notes_enquiry_idx ON public.enquiry_notes (enquiry_id, created_at DESC);
REVOKE ALL ON public.enquiry_notes FROM anon, authenticated;
GRANT SELECT, INSERT ON public.enquiry_notes TO authenticated;
GRANT ALL ON public.enquiry_notes TO service_role;
ALTER TABLE public.enquiry_notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read enquiry notes" ON public.enquiry_notes
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));
CREATE POLICY "Admins add enquiry notes" ON public.enquiry_notes
  FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

-- Follow-ups
CREATE TABLE public.enquiry_followups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enquiry_id uuid NOT NULL REFERENCES public.enquiries(id) ON DELETE CASCADE,
  due_on date NOT NULL,
  outcome text CHECK (length(outcome) <= 2000),
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (completed_at IS NULL OR length(btrim(coalesce(outcome, ''))) > 0)
);
CREATE INDEX enquiry_followups_enquiry_idx ON public.enquiry_followups (enquiry_id, created_at DESC);
CREATE UNIQUE INDEX enquiry_followups_one_open_idx ON public.enquiry_followups (enquiry_id) WHERE completed_at IS NULL;
REVOKE ALL ON public.enquiry_followups FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.enquiry_followups TO authenticated;
GRANT ALL ON public.enquiry_followups TO service_role;
ALTER TABLE public.enquiry_followups ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read follow-ups" ON public.enquiry_followups
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));
CREATE POLICY "Admins add follow-ups" ON public.enquiry_followups
  FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));
CREATE POLICY "Admins update follow-ups" ON public.enquiry_followups
  FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE FUNCTION private.sync_enquiry_follow_up() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  UPDATE public.enquiries SET follow_up_on = (
    SELECT min(f.due_on) FROM public.enquiry_followups f
    WHERE f.enquiry_id = NEW.enquiry_id AND f.completed_at IS NULL
  ) WHERE id = NEW.enquiry_id;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION private.sync_enquiry_follow_up() FROM PUBLIC;
CREATE TRIGGER sync_enquiry_follow_up AFTER INSERT OR UPDATE ON public.enquiry_followups
  FOR EACH ROW EXECUTE FUNCTION private.sync_enquiry_follow_up();

-- Change history, written only by the trigger below
CREATE TABLE public.enquiry_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enquiry_id uuid NOT NULL REFERENCES public.enquiries(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('status', 'priority', 'archive')),
  from_value text NOT NULL,
  to_value text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX enquiry_events_enquiry_idx ON public.enquiry_events (enquiry_id, created_at DESC);
REVOKE ALL ON public.enquiry_events FROM anon, authenticated;
GRANT SELECT ON public.enquiry_events TO authenticated;
GRANT ALL ON public.enquiry_events TO service_role;
ALTER TABLE public.enquiry_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read enquiry history" ON public.enquiry_events
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE FUNCTION private.track_enquiry_changes() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.enquiry_events (enquiry_id, kind, from_value, to_value)
      VALUES (NEW.id, 'status', OLD.status, NEW.status);
    -- handled_at is the moment an enquiry was first answered; later steps keep it.
    IF NEW.status IN ('new', 'spam') THEN
      NEW.handled_at := NULL;
      NEW.handled_by := NULL;
    ELSE
      NEW.handled_at := coalesce(OLD.handled_at, now());
      NEW.handled_by := coalesce(OLD.handled_by, auth.uid());
    END IF;
  END IF;
  IF NEW.priority IS DISTINCT FROM OLD.priority THEN
    INSERT INTO public.enquiry_events (enquiry_id, kind, from_value, to_value)
      VALUES (NEW.id, 'priority', OLD.priority, NEW.priority);
  END IF;
  IF (NEW.archived_at IS NULL) <> (OLD.archived_at IS NULL) THEN
    INSERT INTO public.enquiry_events (enquiry_id, kind, from_value, to_value)
      VALUES (NEW.id, 'archive',
        CASE WHEN OLD.archived_at IS NULL THEN 'active' ELSE 'archived' END,
        CASE WHEN NEW.archived_at IS NULL THEN 'active' ELSE 'archived' END);
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION private.track_enquiry_changes() FROM PUBLIC;
CREATE TRIGGER track_enquiry_changes BEFORE UPDATE OF status, priority, archived_at ON public.enquiries
  FOR EACH ROW EXECUTE FUNCTION private.track_enquiry_changes();

-- Figures for the enquiry list and dashboard; runs with the caller's own access.
CREATE FUNCTION public.enquiry_counts(_today date)
RETURNS TABLE (status text, archived boolean, total bigint, overdue bigint, upcoming bigint)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path TO '' AS $$
  SELECT e.status, e.archived_at IS NOT NULL, count(*),
    count(*) FILTER (WHERE e.follow_up_on < _today),
    count(*) FILTER (WHERE e.follow_up_on >= _today)
  FROM public.enquiries e GROUP BY 1, 2
$$;
REVOKE ALL ON FUNCTION public.enquiry_counts(date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.enquiry_counts(date) TO authenticated, service_role;