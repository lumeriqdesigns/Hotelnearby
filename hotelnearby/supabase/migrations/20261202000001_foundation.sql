-- Hotelnearby / 001 / Foundation
-- Extensions, enums and shared helpers. Run migrations in filename order.

create extension if not exists pg_trgm with schema extensions;

create type public.user_role           as enum ('provider', 'admin');
create type public.account_status      as enum ('active', 'suspended');
create type public.listing_status      as enum ('draft', 'pending', 'approved', 'rejected');
create type public.listing_type        as enum ('hotel', 'guesthouse', 'lodge', 'resort', 'apartment');
create type public.enquiry_status      as enum ('new', 'contacted', 'closed', 'spam');
create type public.subscription_status as enum ('trialing', 'active', 'past_due', 'cancelled', 'expired');
create type public.payment_status      as enum ('pending', 'success', 'failed');
create type public.post_type           as enum ('blog', 'journal');
create type public.post_status         as enum ('draft', 'published', 'archived');

-- Keeps updated_at fresh on any table that has the column.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
