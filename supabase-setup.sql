-- TY IMPORTATION STORE database setup (Supabase SQL Editor)
-- Run this once in your new Supabase project.
create extension if not exists pgcrypto;

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  price numeric(12,2) not null check (price >= 0),
  varieties text not null default '',
  description text not null default '',
  image_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.products enable row level security;
alter table public.admin_users enable row level security;

-- Customers can see only published goods.
create policy "Anyone can view active products" on public.products
for select using (is_active = true or exists (
  select 1 from public.admin_users a where a.user_id = auth.uid()
));

-- Only a user explicitly added to admin_users can manage products.
create policy "Admins can insert products" on public.products
for insert to authenticated with check (
  exists (select 1 from public.admin_users a where a.user_id = auth.uid())
);
create policy "Admins can update products" on public.products
for update to authenticated using (
  exists (select 1 from public.admin_users a where a.user_id = auth.uid())
) with check (
  exists (select 1 from public.admin_users a where a.user_id = auth.uid())
);
create policy "Admins can delete products" on public.products
for delete to authenticated using (
  exists (select 1 from public.admin_users a where a.user_id = auth.uid())
);

-- A signed-in user can read only their own admin membership row.
create policy "Users can read own admin membership" on public.admin_users
for select to authenticated using (user_id = auth.uid());

-- Create a public bucket for product photos.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy "Public can view product photos" on storage.objects
for select using (bucket_id = 'product-images');

create policy "Admins can upload product photos" on storage.objects
for insert to authenticated with check (
  bucket_id = 'product-images' and exists (
    select 1 from public.admin_users a where a.user_id = auth.uid()
  )
);
create policy "Admins can update product photos" on storage.objects
for update to authenticated using (
  bucket_id = 'product-images' and exists (
    select 1 from public.admin_users a where a.user_id = auth.uid()
  )
) with check (
  bucket_id = 'product-images' and exists (
    select 1 from public.admin_users a where a.user_id = auth.uid()
  )
);
create policy "Admins can delete product photos" on storage.objects
for delete to authenticated using (
  bucket_id = 'product-images' and exists (
    select 1 from public.admin_users a where a.user_id = auth.uid()
  )
);

-- IMPORTANT: after you create your own account on the website, copy its
-- Auth user UUID from Supabase Dashboard > Authentication > Users.
-- Then run this separately, replacing the UUID:
-- insert into public.admin_users (user_id) values ('YOUR-AUTH-USER-UUID');