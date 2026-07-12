CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS ltree WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA extensions;
GRANT USAGE ON SCHEMA cron TO postgres;

SELECT cron.schedule(
    'purge-abandoned-draft-orders',
    '0 2 * * *',
    $$
    UPDATE public.orders
    SET status = 'abandoned'::public.order_status,
        updated_at = now()
    WHERE status = 'draft'::public.order_status
      AND updated_at < now() - INTERVAL '7 days';
    $$
);
