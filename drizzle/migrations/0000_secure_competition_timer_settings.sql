DROP POLICY IF EXISTS "Anyone authenticated can view settings" ON public.competition_settings;

CREATE POLICY "Admins can view competition settings"
ON public.competition_settings
FOR SELECT
TO authenticated
USING ((SELECT public.is_admin()));

CREATE OR REPLACE FUNCTION public.get_competition_timer_status()
RETURNS TABLE (end_time timestamp with time zone, is_active boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $function$
  SELECT settings.end_time, settings.is_active
  FROM public.competition_settings AS settings
  ORDER BY settings.created_at DESC
  LIMIT 1
$function$;

REVOKE ALL ON FUNCTION public.get_competition_timer_status() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_competition_timer_status() TO authenticated, service_role;