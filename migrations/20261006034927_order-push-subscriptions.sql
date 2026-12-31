-- Browser push subscriptions are private server-side data. Only the trusted
-- application server (project_admin) may read or write them.
CREATE TABLE public.order_push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id text NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  endpoint text NOT NULL CHECK (length(endpoint) <= 2048),
  p256dh text NOT NULL,
  auth text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (order_id, endpoint)
);

CREATE INDEX order_push_subscriptions_order_id_idx
  ON public.order_push_subscriptions (order_id);

ALTER TABLE public.order_push_subscriptions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.order_push_subscriptions FROM anon, authenticated;
