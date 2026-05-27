-- SQL Migration: Add support and editor roles to user_role ENUM
-- Expands the baseline roles to support a 4-tier access control structure.

ALTER TYPE public.user_role ADD VALUE IF NOT EXISTS 'editor';
ALTER TYPE public.user_role ADD VALUE IF NOT EXISTS 'support';
