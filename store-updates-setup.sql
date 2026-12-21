-- TY IMPORTATION STORE: Store Updates feature
-- Run this once in Supabase SQL Editor.
create table if not exists public.store_posts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  caption text not null default '',
  media_url text not null,
  media_type text not null check (media_type in ('image','video')),
  is_published boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.store_posts enable row level security;
drop policy if exists "Anyone can view published store updates" on public.store_posts;
create policy "Anyone can view published store updates" on public.store_posts
for select using (is_published = true or exists (
  select 1 from public.admin_users a where a.user_id = auth.uid()
));
drop policy if exists "Admins can publish store updates" on public.store_posts;
create policy "Admins can publish store updates" on public.store_posts
for insert to authenticated with check (
  exists (select 1 from public.admin_users a where a.user_id = auth.uid())
);
drop policy if exists "Admins can update store updates" on public.store_posts;
create policy "Admins can update store updates" on public.store_posts
for update to authenticated using (
  exists (select 1 from public.admin_users a where a.user_id = auth.uid())
) with check (
  exists (select 1 from public.admin_users a where a.user_id = auth.uid())
);
drop policy if exists "Admins can delete store updates" on public.store_posts;
create policy "Admins can delete store updates" on public.store_posts
for delete to authenticated using (
  exists (select 1 from public.admin_users a where a.user_id = auth.uid())
);
-- Reuse the existing public product-images bucket for update photos/videos.
update storage.buckets
set file_size_limit = 52428800,
    allowed_mime_types = array['image/jpeg','image/png','image/webp','video/mp4','video/webm','video/quicktime']
where id = 'product-images';
