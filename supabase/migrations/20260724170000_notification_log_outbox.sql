-- notification_log: durable outbox for transactional email.
--
-- Every transactional send is recorded here before dispatch and updated with
-- the outcome, so nothing is silently lost: a failed/queued send leaves a row
-- the customer's resend button (and future async drainer) can act on. The
-- unique dedupe_key gives idempotency — a double webhook can't send twice.
--
-- Service-role only: the email dispatcher and resend action run under the
-- admin client. RLS is enabled with no public policies, so anon/authenticated
-- have no access.

DO $$ BEGIN
  CREATE TYPE "public"."notification_kind" AS ENUM (
    'payment_confirmation',
    'welcome',
    'shipping_update',
    'delivery_confirmation',
    'order_cancelled',
    'refund_confirmation'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "public"."notification_status" AS ENUM (
    'pending',
    'sent',
    'failed'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "public"."notification_log" (
  "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
  "dedupe_key" "text" NOT NULL,
  "kind" "public"."notification_kind" NOT NULL,
  "order_id" "uuid",
  "recipient" "text" NOT NULL,
  "status" "public"."notification_status" DEFAULT 'pending'::"public"."notification_status" NOT NULL,
  "attempts" integer DEFAULT 0 NOT NULL,
  "provider_message_id" "text",
  "last_error" "text",
  "last_attempt_at" timestamp with time zone,
  "sent_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
  CONSTRAINT "notification_log_attempts_check" CHECK (("attempts" >= 0))
);

ALTER TABLE "public"."notification_log" OWNER TO "postgres";

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'notification_log_pkey' AND conrelid = 'public.notification_log'::regclass) THEN
    ALTER TABLE ONLY "public"."notification_log"
      ADD CONSTRAINT "notification_log_pkey" PRIMARY KEY ("id");
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'notification_log_dedupe_key_key' AND conrelid = 'public.notification_log'::regclass) THEN
    ALTER TABLE ONLY "public"."notification_log"
      ADD CONSTRAINT "notification_log_dedupe_key_key" UNIQUE ("dedupe_key");
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'notification_log_order_id_fkey' AND conrelid = 'public.notification_log'::regclass) THEN
    ALTER TABLE ONLY "public"."notification_log"
      ADD CONSTRAINT "notification_log_order_id_fkey" FOREIGN KEY ("order_id")
      REFERENCES "public"."orders"("id") ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "idx_notification_log_order_id"
  ON "public"."notification_log" USING "btree" ("order_id");

ALTER TABLE "public"."notification_log" ENABLE ROW LEVEL SECURITY;

GRANT ALL ON TABLE "public"."notification_log" TO "service_role";
