-- ============================================================================
-- Vektor OS — Supabase PostgreSQL Schema
-- Paste and run this entire script in the Supabase SQL Editor.
-- Safe to re-run (idempotent table, index, grant, and RLS policy creation).
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Clients Table
-- ----------------------------------------------------------------------------
create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) > 0),
  organization text not null check (char_length(trim(organization)) > 0),
  contact_label text not null check (char_length(trim(contact_label)) > 0),
  segment text not null default 'growth'
    check (segment in ('starter', 'growth', 'enterprise')),
  status text not null default 'active'
    check (status in ('active', 'paused')),
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 2. Work Items Table (Projects, Orders, Batches, Maintenance, Sprints)
-- ----------------------------------------------------------------------------
create table if not exists public.work_items (
  id uuid primary key default gen_random_uuid(),
  code text unique not null check (char_length(trim(code)) > 0),
  title text not null check (char_length(trim(title)) > 0),
  category text not null default 'Project' check (char_length(trim(category)) > 0),
  status text not null default 'backlog'
    check (status in ('backlog', 'in_progress', 'review', 'completed', 'cancelled')),
  priority text not null default 'medium'
    check (priority in ('low', 'medium', 'high')),
  amount integer not null default 0 check (amount >= 0),
  due_at timestamptz not null,
  client_id uuid references public.clients(id) on delete set null,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 3. Checklist Items Table (Line Items / Tasks under a Work Item)
-- ----------------------------------------------------------------------------
create table if not exists public.checklist_items (
  id uuid primary key default gen_random_uuid(),
  work_item_id uuid not null references public.work_items(id) on delete cascade,
  title text not null check (char_length(trim(title)) > 0),
  qty integer not null default 1 check (qty > 0),
  unit_price integer not null default 0 check (unit_price >= 0),
  is_done boolean not null default false,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 4. Performance Indexes (Foreign Keys & Common Filter/Sort Predicates)
-- ----------------------------------------------------------------------------
create index if not exists idx_clients_status
  on public.clients(status);

create index if not exists idx_work_items_client_id
  on public.work_items(client_id);

create index if not exists idx_work_items_status
  on public.work_items(status);

create index if not exists idx_work_items_due_at
  on public.work_items(due_at);

create index if not exists idx_checklist_items_work_item_id
  on public.checklist_items(work_item_id);

-- ----------------------------------------------------------------------------
-- 5. Data API Grants & Row-Level Security (Public Demo Workspace Mode)
-- Enables anonymous testing in incognito / mobile without sign-in walls.
-- ----------------------------------------------------------------------------
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table public.clients to anon, authenticated;
grant select, insert, update, delete on table public.work_items to anon, authenticated;
grant select, insert, update, delete on table public.checklist_items to anon, authenticated;

alter table public.clients enable row level security;
alter table public.work_items enable row level security;
alter table public.checklist_items enable row level security;

-- Clients RLS Policies
drop policy if exists "clients_public_select" on public.clients;
create policy "clients_public_select"
  on public.clients for select
  to anon, authenticated
  using (true);

drop policy if exists "clients_public_insert" on public.clients;
create policy "clients_public_insert"
  on public.clients for insert
  to anon, authenticated
  with check (true);

drop policy if exists "clients_public_update" on public.clients;
create policy "clients_public_update"
  on public.clients for update
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "clients_public_delete" on public.clients;
create policy "clients_public_delete"
  on public.clients for delete
  to anon, authenticated
  using (true);

-- Work Items RLS Policies
drop policy if exists "work_items_public_select" on public.work_items;
create policy "work_items_public_select"
  on public.work_items for select
  to anon, authenticated
  using (true);

drop policy if exists "work_items_public_insert" on public.work_items;
create policy "work_items_public_insert"
  on public.work_items for insert
  to anon, authenticated
  with check (true);

drop policy if exists "work_items_public_update" on public.work_items;
create policy "work_items_public_update"
  on public.work_items for update
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "work_items_public_delete" on public.work_items;
create policy "work_items_public_delete"
  on public.work_items for delete
  to anon, authenticated
  using (true);

-- Checklist Items RLS Policies
drop policy if exists "checklist_items_public_select" on public.checklist_items;
create policy "checklist_items_public_select"
  on public.checklist_items for select
  to anon, authenticated
  using (true);

drop policy if exists "checklist_items_public_insert" on public.checklist_items;
create policy "checklist_items_public_insert"
  on public.checklist_items for insert
  to anon, authenticated
  with check (true);

drop policy if exists "checklist_items_public_update" on public.checklist_items;
create policy "checklist_items_public_update"
  on public.checklist_items for update
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "checklist_items_public_delete" on public.checklist_items;
create policy "checklist_items_public_delete"
  on public.checklist_items for delete
  to anon, authenticated
  using (true);
