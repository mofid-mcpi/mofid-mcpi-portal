-- =====================================================================
-- اسکریپت ساخت جدول ذخیره‌سازی سامانه OKR و محصول MCPI در Supabase
-- این کد را در بخش SQL Editor پنل Supabase اجرا (Run) کنید.
-- =====================================================================

create table if not exists public.mcpi_portal_state (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

-- فعال‌سازی امنیت سطح ردیف (RLS)
alter table public.mcpi_portal_state enable row level security;

-- اجازه خواندن و نوشتن برای کلید anon (برای استفاده تیمی در پورتال داخلی)
drop policy if exists "Allow anon read mcpi_portal_state" on public.mcpi_portal_state;
create policy "Allow anon read mcpi_portal_state"
  on public.mcpi_portal_state
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Allow anon insert mcpi_portal_state" on public.mcpi_portal_state;
create policy "Allow anon insert mcpi_portal_state"
  on public.mcpi_portal_state
  for insert
  to anon, authenticated
  with check (true);

drop policy if exists "Allow anon update mcpi_portal_state" on public.mcpi_portal_state;
create policy "Allow anon update mcpi_portal_state"
  on public.mcpi_portal_state
  for update
  to anon, authenticated
  using (true)
  with check (true);
