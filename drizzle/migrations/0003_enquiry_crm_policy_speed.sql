ALTER POLICY "Admins read enquiry notes" ON public.enquiry_notes
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
ALTER POLICY "Admins add enquiry notes" ON public.enquiry_notes
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
ALTER POLICY "Admins read follow-ups" ON public.enquiry_followups
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
ALTER POLICY "Admins add follow-ups" ON public.enquiry_followups
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
ALTER POLICY "Admins update follow-ups" ON public.enquiry_followups
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)))
  WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
ALTER POLICY "Admins read enquiry history" ON public.enquiry_events
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));