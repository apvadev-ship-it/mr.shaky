-- Product stock/availability is managed only by the trusted server API.
-- The customer-facing app sees status through a narrow projection endpoint.
CREATE TABLE public.product_availability (
  product_id text PRIMARY KEY CHECK (product_id ~ '^[a-z0-9-]{1,50}$'),
  available boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

ALTER TABLE public.product_availability ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.product_availability FROM anon, authenticated;
CREATE POLICY product_availability_server_only
  ON public.product_availability FOR ALL TO anon, authenticated
  USING (false) WITH CHECK (false);

-- Make intentional deny-by-default access visible to policy audit tools too.
CREATE POLICY staff_server_only
  ON public.staff FOR ALL TO anon
  USING (false) WITH CHECK (false);
CREATE POLICY idempotency_server_only
  ON public.payment_idempotency_keys FOR ALL TO anon, authenticated
  USING (false) WITH CHECK (false);
CREATE POLICY webhook_events_server_only
  ON public.webhook_events_processed FOR ALL TO anon, authenticated
  USING (false) WITH CHECK (false);
CREATE POLICY newsletter_server_only
  ON public.newsletter_subscribers FOR ALL TO anon, authenticated
  USING (false) WITH CHECK (false);
CREATE POLICY push_subscriptions_server_only
  ON public.order_push_subscriptions FOR ALL TO anon, authenticated
  USING (false) WITH CHECK (false);

-- Replace the SECURITY DEFINER staff helper with a non-privileged helper.
-- Staff can read only their own membership row; the helper therefore returns
-- true only for its caller and cannot run with project_admin privileges.
GRANT SELECT ON public.staff TO authenticated;
CREATE POLICY staff_can_read_self
  ON public.staff FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.staff s WHERE s.user_id = (SELECT auth.uid())
  );
$$;

REVOKE ALL ON FUNCTION public.is_staff() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_staff() TO authenticated;
