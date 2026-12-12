-- ============================================================================
-- SONFORM (손폼) — Production Security Schema & Row Level Security (RLS)
-- ============================================================================
-- Security guarantees:
-- 1. Prices in `products` are NEVER exposed to anonymous users (RLS enforced).
-- 2. User passwords are managed solely by Supabase Auth (bcrypt + JWT).
-- 3. `profiles.role` cannot be escalated by normal users (trigger + RLS).
-- 4. `orders` & `payments` cannot be inserted/modified by client browsers —
--    only server-side Edge Functions with Service Role key can write them,
--    preventing payment amount tampering.
-- 5. All admin views require `public.is_admin()` verified via DB role.
-- ============================================================================

-- Extensions
create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Profiles (linked 1:1 to auth.users)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  email text not null unique,
  phone text not null check (char_length(trim(phone)) between 8 and 25),
  interest text default '',
  role text not null default 'member' check (role in ('member', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Prevent non-admin users from escalating their own role via UPDATE
create or replace function public.prevent_role_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Allow changes from SQL editor / service_role (auth.uid() is null)
  if auth.uid() is not null and new.role is distinct from old.role then
    raise exception 'Permission denied: cannot modify role';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_prevent_role_escalation on public.profiles;
create trigger trg_prevent_role_escalation
before update on public.profiles
for each row execute function public.prevent_role_escalation();

-- Automatically create profile row on Supabase Auth signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, name, email, phone, interest, role)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'name'), ''), split_part(new.email, '@', 1)),
    lower(new.email),
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'phone'), ''), '000-0000-0000'),
    coalesce(new.raw_user_meta_data ->> 'interest', ''),
    'member' -- ALWAYS force 'member' on signup
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- Secure Admin Check Helper (search_path locked to prevent hijacking)
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

-- ----------------------------------------------------------------------------
-- 2. Products & Member-Only Pricing Catalog
-- ----------------------------------------------------------------------------
create table if not exists public.products (
  code text primary key,
  category text not null check (category in ('package', 'single')),
  name text not null,
  price_krw integer not null check (price_krw >= 0),
  display_price text not null,
  unit_label text default '',
  description text not null,
  payable_online boolean not null default true,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  updated_at timestamptz not null default now()
);

-- Seed SONFORM official catalog (prices live ONLY in DB)
insert into public.products (code, category, name, price_krw, display_price, unit_label, description, payable_online, sort_order)
values
  ('pkg1',    'package', '올인원 패키지 1',        3000000, '300만원', '',      '컨설팅 + 영상기획 + 영상제작 10건',                                      true,  1),
  ('pkg2',    'package', '올인원 패키지 2',        9000000, '900만원', '',      '컨설팅 + 영상기획 + 영상제작 30건 + 채널 운영대행 + 조회수 보장 (우선권)', true,  2),
  ('plan',    'single',  '영상 기획',                    0, '무료',    '',      '브랜드 맞춤형 숏폼 첫 기획 무료 제공',                                     false, 3),
  ('edit',    'single',  '숏폼 1건 편집',            50000, '5만원',   '/ 1건', '원본 제공 및 타임라인별 편집 가이드 작성 필요',                             true,  4),
  ('prod',    'single',  '숏폼 1건 기획 및 제작',   300000, '30만원',  '/ 1건', 'AI 또는 촬영 비용 별도 발생',                                              true,  5),
  ('consult', 'single',  '컨설팅',                 1000000, '100만원', '',      '1:1 채널 진단 및 숏폼 전략 컨설팅',                                        true,  6),
  ('edu',     'single',  '교육',                    200000, '20만원',  '/ 1시간', '1시간 단위 숏폼 실전 밀착 교육',                                         true,  7)
on conflict (code) do update set
  category       = excluded.category,
  name           = excluded.name,
  price_krw      = excluded.price_krw,
  display_price  = excluded.display_price,
  unit_label     = excluded.unit_label,
  description    = excluded.description,
  payable_online = excluded.payable_online,
  sort_order     = excluded.sort_order,
  updated_at     = now();

-- ----------------------------------------------------------------------------
-- 3. Consultation Inquiries
-- ----------------------------------------------------------------------------
create table if not exists public.inquiries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  customer_name text not null check (char_length(trim(customer_name)) between 1 and 80),
  customer_email text not null,
  customer_phone text not null,
  product_code text references public.products (code),
  product_label text not null,
  brand text default '' check (char_length(brand) <= 120),
  message text not null check (char_length(trim(message)) between 1 and 3000),
  status text not null default 'new' check (status in ('new', 'in_progress', 'done')),
  memo text not null default '' check (char_length(memo) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_inquiries_created_at on public.inquiries (created_at desc);
create index if not exists idx_inquiries_status on public.inquiries (status);

-- ----------------------------------------------------------------------------
-- 4. Orders (Server-Only Writes — Prevents Price Tampering)
-- ----------------------------------------------------------------------------
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_id text not null unique,
  user_id uuid not null references auth.users (id) on delete restrict,
  product_code text not null references public.products (code),
  order_name text not null,
  amount_krw integer not null check (amount_krw > 0),
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed', 'canceled')),
  customer_name text not null,
  customer_email text not null,
  customer_phone text not null,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  updated_at timestamptz not null default now()
);

create index if not exists idx_orders_user_id on public.orders (user_id);
create index if not exists idx_orders_created_at on public.orders (created_at desc);

-- ----------------------------------------------------------------------------
-- 5. Payments Audit Log (Server-Only Writes)
-- ----------------------------------------------------------------------------
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id text not null references public.orders (order_id) on delete restrict,
  user_id uuid not null references auth.users (id) on delete restrict,
  payment_key text not null unique,
  method text default '',
  status text not null,
  total_amount integer not null check (total_amount >= 0),
  receipt_url text default '',
  approved_at timestamptz,
  raw_summary jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_payments_created_at on public.payments (created_at desc);

-- ----------------------------------------------------------------------------
-- 6. Row Level Security (RLS) Policies
-- ----------------------------------------------------------------------------
alter table public.profiles  enable row level security;
alter table public.products  enable row level security;
alter table public.inquiries enable row level security;
alter table public.orders    enable row level security;
alter table public.payments  enable row level security;

-- PROFILES
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin" on public.profiles
  for select using (auth.uid() = id or public.is_admin());

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "profiles_delete_admin" on public.profiles;
create policy "profiles_delete_admin" on public.profiles
  for delete using (public.is_admin());

-- PRODUCTS (CRITICAL: Only authenticated users can read prices!)
drop policy if exists "products_select_authenticated_only" on public.products;
create policy "products_select_authenticated_only" on public.products
  for select to authenticated
  using (is_active = true or public.is_admin());

drop policy if exists "products_manage_admin" on public.products;
create policy "products_manage_admin" on public.products
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- INQUIRIES
drop policy if exists "inquiries_insert_own" on public.inquiries;
create policy "inquiries_insert_own" on public.inquiries
  for insert to authenticated
  with check (
    auth.uid() = user_id
    and status = 'new'
    and memo = ''
  );

drop policy if exists "inquiries_select_own_or_admin" on public.inquiries;
create policy "inquiries_select_own_or_admin" on public.inquiries
  for select to authenticated
  using (auth.uid() = user_id or public.is_admin());

drop policy if exists "inquiries_update_admin" on public.inquiries;
create policy "inquiries_update_admin" on public.inquiries
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "inquiries_delete_admin" on public.inquiries;
create policy "inquiries_delete_admin" on public.inquiries
  for delete to authenticated
  using (public.is_admin());

-- ORDERS (NO client insert/update/delete policies — strictly server Edge Function only!)
drop policy if exists "orders_select_own_or_admin" on public.orders;
create policy "orders_select_own_or_admin" on public.orders
  for select to authenticated
  using (auth.uid() = user_id or public.is_admin());

-- PAYMENTS (NO client insert/update/delete policies — strictly server Edge Function only!)
drop policy if exists "payments_select_own_or_admin" on public.payments;
create policy "payments_select_own_or_admin" on public.payments
  for select to authenticated
  using (auth.uid() = user_id or public.is_admin());
