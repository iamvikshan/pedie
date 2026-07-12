DO $$ BEGIN
    CREATE TYPE public.user_role AS ENUM ('customer', 'admin', 'editor', 'support');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE public.offer_status AS ENUM ('draft', 'active', 'reserved', 'sold', 'returned', 'archived');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE public.offer_type AS ENUM ('standard', 'preorder', 'consignment');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE public.condition_grade AS ENUM ('new', 'premium', 'excellent', 'good', 'acceptable', 'for_parts');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE public.order_status AS ENUM (
        'draft',
        'abandoned',
        'payment_due',
        'processing',
        'fulfilled',
        'cancelled',
        'refunded'
    );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE public.payment_method AS ENUM ('mpesa', 'paypal');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;
