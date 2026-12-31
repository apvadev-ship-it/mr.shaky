ALTER TABLE public.orders ADD COLUMN customer_email text;
ALTER TABLE public.orders ADD COLUMN confirmation_sent_at timestamptz;
CREATE TABLE public.newsletter_subscribers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE CHECK (length(email) <= 254),
  unsubscribe_token text NOT NULL UNIQUE,
  consent_at timestamptz NOT NULL DEFAULT now(),
  unsubscribed_at timestamptz
);
ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.newsletter_subscribers FROM anon, authenticated;
