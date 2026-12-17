-- TEST COPY ONLY (cursor/launchpad-payload-test-yard, 17 Dec 2026).
-- Applied to the TEST project gullnudronyguhkwppta only. Not for production
-- without Cath's direct yes.
--
-- Parent Hub messages inbox. When an Explorer starts Dog walking in
-- Launchpad, each linked parent gets one in-app message, once per child.
-- No email is ever sent from this table.
-- The message shows the child's name (profiles.username, which the Parent Hub
-- already shows) and the business only.

create table if not exists public.parent_messages (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references auth.users (id) on delete cascade,
  child_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('launchpad_venture_picked')),
  venture_id text,
  body text not null check (char_length(body) between 1 and 300),
  created_at timestamptz not null default now(),
  read_at timestamptz
);

-- Once per child: one message per parent, child, kind and venture.
create unique index if not exists parent_messages_once
  on public.parent_messages (parent_id, child_id, kind, coalesce(venture_id, ''));
create index if not exists parent_messages_parent_unread
  on public.parent_messages (parent_id) where read_at is null;

alter table public.parent_messages enable row level security;

revoke all on public.parent_messages from anon, authenticated;
grant select on public.parent_messages to authenticated;
grant update (read_at) on public.parent_messages to authenticated;

-- Only the linked parent reads, and marks read, their own messages.
drop policy if exists parent_messages_select_own on public.parent_messages;
create policy parent_messages_select_own on public.parent_messages
  for select to authenticated
  using (
    parent_id = (select auth.uid())
    and exists (
      select 1 from public.parent_child pc
      where pc.parent_id = parent_messages.parent_id and pc.child_id = parent_messages.child_id
    )
  );

drop policy if exists parent_messages_mark_read_own on public.parent_messages;
create policy parent_messages_mark_read_own on public.parent_messages
  for update to authenticated
  using (
    parent_id = (select auth.uid())
    and exists (
      select 1 from public.parent_child pc
      where pc.parent_id = parent_messages.parent_id and pc.child_id = parent_messages.child_id
    )
  )
  with check (parent_id = (select auth.uid()));

-- Server-side insert: runs in the database when a learner's venture row is
-- first created, so the browser cannot skip it or write its own message.
create or replace function public.launchpad_notify_parent_venture_pick()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  child_name text;
  child_cohort text;
begin
  if new.venture_id is distinct from 'dog-walking' then
    return new;
  end if;
  select btrim(p.username::text), p.curriculum_cohort
    into child_name, child_cohort
    from public.profiles p
    where p.id = new.user_id and p.account_role = 'child';
  if child_cohort is distinct from 'explorer' then
    return new;
  end if;
  insert into public.parent_messages (parent_id, child_id, kind, venture_id, body)
  select pc.parent_id, new.user_id, 'launchpad_venture_picked', new.venture_id,
         coalesce(nullif(child_name, ''), 'Your child') || ' picked Dog walking in Launchpad.'
    from public.parent_child pc
    where pc.child_id = new.user_id
  on conflict do nothing;
  return new;
end;
$$;

revoke all on function public.launchpad_notify_parent_venture_pick() from public, anon, authenticated;

drop trigger if exists launchpad_learner_ventures_notify_parent on public.launchpad_learner_ventures;
create trigger launchpad_learner_ventures_notify_parent
  after insert on public.launchpad_learner_ventures
  for each row execute function public.launchpad_notify_parent_venture_pick();
