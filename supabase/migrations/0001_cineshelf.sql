-- CineShelf: bibliotecas compartilhadas.
-- Execute inteiro no SQL Editor do Supabase (pode ser executado só uma vez).
-- Avaliações, favoritos e "assistido" NÃO existem aqui de propósito: ficam no aparelho de cada pessoa.

create schema if not exists private;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40)
);

create table public.libraries (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.library_members (
  library_id uuid not null references public.libraries (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null check (role in ('owner', 'editor', 'viewer')),
  joined_at timestamptz not null default now(),
  primary key (library_id, user_id)
);
create index library_members_by_user on public.library_members (user_id);

create table public.library_items (
  library_id uuid not null references public.libraries (id) on delete cascade,
  title_key text not null check (title_key ~ '^(movie|tv):[0-9]+$'),
  title jsonb not null check (title ->> 'key' = title_key and pg_column_size(title) < 32768),
  reel_url text check (char_length(reel_url) < 2048),
  added_by uuid references public.profiles (id) on delete set null,
  added_by_name text,
  added_at timestamptz not null default now(),
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (library_id, title_key)
);
create index library_items_by_update on public.library_items (library_id, updated_at);

create table public.library_invites (
  code text primary key,
  library_id uuid not null references public.libraries (id) on delete cascade,
  role text not null check (role in ('editor', 'viewer')),
  expires_at timestamptz not null default now() + interval '7 days',
  uses_left int not null default 5 check (uses_left >= 0)
);

-- Papel do usuário atual. SECURITY DEFINER evita recursão nas políticas de RLS.
create function private.role_in(lib uuid) returns text
language sql stable security definer set search_path = '' as $$
  select role from public.library_members where library_id = lib and user_id = auth.uid()
$$;

create function private.shares_library_with(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.library_members a
    join public.library_members b using (library_id)
    where a.user_id = auth.uid() and b.user_id = other
  )
$$;

-- O servidor define autoria e horário; o cliente não consegue falsificá-los.
create function private.stamp_item() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' or (old.deleted and not new.deleted) then
    new.added_by := auth.uid();
    new.added_by_name := (select display_name from public.profiles where id = auth.uid());
  else
    new.added_by := old.added_by;
    new.added_by_name := old.added_by_name;
    new.added_at := old.added_at;
  end if;
  new.updated_at := clock_timestamp();
  return new;
end $$;

create trigger stamp_item before insert or update on public.library_items
for each row execute function private.stamp_item();

alter table public.profiles enable row level security;
alter table public.libraries enable row level security;
alter table public.library_members enable row level security;
alter table public.library_items enable row level security;
alter table public.library_invites enable row level security;

create policy "ver perfis próximos" on public.profiles for select to authenticated
  using (id = auth.uid() or private.shares_library_with(id));
create policy "criar o próprio perfil" on public.profiles for insert to authenticated
  with check (id = auth.uid());
create policy "editar o próprio perfil" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy "membros veem a biblioteca" on public.libraries for select to authenticated
  using (private.role_in(id) is not null);
create policy "dono renomeia" on public.libraries for update to authenticated
  using (private.role_in(id) = 'owner') with check (private.role_in(id) = 'owner');
create policy "dono exclui" on public.libraries for delete to authenticated
  using (private.role_in(id) = 'owner');

create policy "membros veem membros" on public.library_members for select to authenticated
  using (private.role_in(library_id) is not null);
create policy "dono altera papéis" on public.library_members for update to authenticated
  using (private.role_in(library_id) = 'owner' and role <> 'owner')
  with check (private.role_in(library_id) = 'owner' and role <> 'owner');
create policy "sair ou ser removido" on public.library_members for delete to authenticated
  using (role <> 'owner' and (user_id = auth.uid() or private.role_in(library_id) = 'owner'));

create policy "membros veem itens" on public.library_items for select to authenticated
  using (private.role_in(library_id) is not null);
create policy "editores adicionam" on public.library_items for insert to authenticated
  with check (private.role_in(library_id) in ('owner', 'editor'));
create policy "editores alteram" on public.library_items for update to authenticated
  using (private.role_in(library_id) in ('owner', 'editor'))
  with check (private.role_in(library_id) in ('owner', 'editor'));

-- library_invites não tem políticas: só as funções abaixo tocam nela.

create function public.create_library(library_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare lib uuid;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  insert into public.libraries (name, owner_id) values (trim(library_name), auth.uid()) returning id into lib;
  insert into public.library_members (library_id, user_id, role) values (lib, auth.uid(), 'owner');
  return lib;
end $$;

create function public.create_invite(lib uuid, invite_role text default 'editor') returns text
language plpgsql security definer set search_path = '' as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- 32 símbolos, sem 0/O e 1/I
  bytes bytea := decode(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 'hex');
  code text := '';
begin
  if private.role_in(lib) is distinct from 'owner' then raise exception 'NOT_ALLOWED'; end if;
  delete from public.library_invites where expires_at < now() or uses_left = 0;
  -- Bytes 0-5 e 16-19 são totalmente aleatórios em um UUID v4.
  for i in 0..9 loop
    code := code || substr(alphabet, get_byte(bytes, case when i < 6 then i else i + 10 end) % 32 + 1, 1);
  end loop;
  insert into public.library_invites (code, library_id, role) values (code, lib, invite_role);
  return code;
end $$;

create function public.accept_invite(invite_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare inv public.library_invites;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  select * into inv from public.library_invites
   where code = upper(regexp_replace(invite_code, '[^A-Za-z0-9]', '', 'g')) for update;
  if inv.code is null or inv.expires_at < now() then raise exception 'INVITE_INVALID'; end if;
  if exists (select 1 from public.library_members where library_id = inv.library_id and user_id = auth.uid()) then
    return inv.library_id;
  end if;
  if inv.uses_left < 1 then raise exception 'INVITE_INVALID'; end if;
  insert into public.library_members (library_id, user_id, role) values (inv.library_id, auth.uid(), inv.role);
  update public.library_invites set uses_left = uses_left - 1 where code = inv.code;
  return inv.library_id;
end $$;

-- Permissões explícitas: nada para visitantes anônimos sem sessão.
revoke all on all tables in schema public from anon;
revoke execute on function public.create_library(text), public.create_invite(uuid, text), public.accept_invite(text) from public, anon;
grant usage on schema public, private to authenticated;
grant execute on function private.role_in(uuid), private.shares_library_with(uuid) to authenticated;
grant execute on function public.create_library(text), public.create_invite(uuid, text), public.accept_invite(text) to authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, delete on public.libraries to authenticated;
grant update (name) on public.libraries to authenticated;
grant select, delete on public.library_members to authenticated;
grant update (role) on public.library_members to authenticated;
grant select, insert, update on public.library_items to authenticated;

-- Avisos em tempo real quando alguém altera a biblioteca.
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.library_items;
  end if;
end $$;
