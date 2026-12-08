-- =====================================================================
-- FTC Skills — schema do banco (Supabase / Postgres)
-- Cole este arquivo inteiro no Supabase: SQL Editor → New query → Run.
-- Pode rodar de novo sem problema (é idempotente).
-- =====================================================================

-- ---------- Configurações do torneio (mude aqui se precisar) ----------
create or replace function public.ftc_deadline() returns timestamptz
language sql immutable as $$ select '2027-03-11 23:59:59-03'::timestamptz $$;

create or replace function public.ftc_weekly_limit() returns int
language sql immutable as $$ select 3 $$;

-- ---------- Tabelas ----------
create table if not exists public.teams (
  id           uuid primary key references auth.users(id) on delete cascade,
  team_number  int  not null unique check (team_number between 1 and 999999),
  team_name    text not null check (char_length(team_name) between 2 and 80),
  country      text not null check (country ~ '^[A-Z]{2}$'),   -- ISO 3166 (BR, US, ...)
  state        text check (char_length(state) <= 60),
  city         text check (char_length(city) <= 80),
  instagram    text check (char_length(instagram) <= 60),
  created_at   timestamptz not null default now()
);

create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

do $$ begin
  create type public.submission_status as enum ('pending', 'approved', 'rejected');
exception when duplicate_object then null; end $$;

create table if not exists public.submissions (
  id             bigint generated always as identity primary key,
  team_id        uuid not null references public.teams(id) on delete cascade,
  team_number    int  not null,                 -- número informado no envio (= cadastro)
  team_name      text not null check (char_length(team_name) between 2 and 80),
  video_url      text not null check (char_length(video_url) <= 300),
  youtube_id     text not null check (youtube_id ~ '^[A-Za-z0-9_-]{11}$'),
  claimed_score  int  not null check (claimed_score between 0 and 9999),
  official_score int  check (official_score between 0 and 9999),
  claimed_auto_score  int not null default 0 check (claimed_auto_score between 0 and 9999),  -- pontos do período autônomo
  official_auto_score int check (official_auto_score between 0 and 9999),
  played_on      date not null,
  notes          text check (char_length(notes) <= 1000),
  status         public.submission_status not null default 'pending',
  review_note    text check (char_length(review_note) <= 1000),
  reviewed_by    uuid references auth.users(id),
  reviewed_at    timestamptz,
  created_at     timestamptz not null default now()
);
-- bancos criados antes do campo de autônomo
alter table public.submissions add column if not exists claimed_auto_score int not null default 0 check (claimed_auto_score between 0 and 9999);
alter table public.submissions add column if not exists official_auto_score int check (official_auto_score between 0 and 9999);

-- Dados privados do envio: contato do responsável e aceite das declarações.
-- Ficam numa tabela separada porque os envios aprovados são públicos.
create table if not exists public.submission_private (
  submission_id  bigint primary key references public.submissions(id) on delete cascade,
  contact_name   text not null check (char_length(contact_name) between 2 and 100),
  contact_email  text not null check (contact_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(contact_email) <= 160),
  contact_phone  text not null check (char_length(regexp_replace(contact_phone, '\D', '', 'g')) between 8 and 15),
  -- declarações marcadas no envio (todas obrigatórias)
  declared_score_true      boolean not null check (declared_score_true),
  declared_no_edits        boolean not null check (declared_no_edits),
  declared_robot_number    boolean not null check (declared_robot_number),
  declared_core_values     boolean not null check (declared_core_values),
  authorized_video_use     boolean not null check (authorized_video_use),
  terms_version  text not null default '2026-12',
  accepted_at    timestamptz not null default now()
);

create index if not exists submissions_team_created_idx on public.submissions (team_id, created_at);
create index if not exists submissions_status_idx       on public.submissions (status);

-- ---------- Helpers ----------
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid())
$$;
grant execute on function public.is_admin() to anon, authenticated;

-- Início da semana (segunda 00:00, horário de Brasília)
create or replace function public.ftc_week_start(ts timestamptz default now()) returns timestamptz
language sql stable as $$
  select date_trunc('week', ts at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo'
$$;

-- ---------- Regras aplicadas no envio ----------
create or replace function public.submissions_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if now() > public.ftc_deadline() then
    raise exception 'Prazo encerrado: os envios foram aceitos até 11/03/2027 às 23:59 (Brasília).';
  end if;

  if new.played_on > (now() at time zone 'America/Sao_Paulo')::date then
    raise exception 'A data da partida não pode estar no futuro.';
  end if;

  -- trava por equipe para evitar dois envios simultâneos furarem o limite
  perform pg_advisory_xact_lock(hashtext(new.team_id::text));
  select count(*) into n from public.submissions
   where team_id = new.team_id and created_at >= public.ftc_week_start();
  if n >= public.ftc_weekly_limit() then
    raise exception 'Limite semanal atingido: cada equipe pode enviar até % vídeos por semana (segunda a domingo, horário de Brasília).', public.ftc_weekly_limit();
  end if;

  -- campos que só o admin controla
  new.status         := 'pending';
  new.official_score := null;
  new.official_auto_score := null;
  if new.claimed_auto_score > new.claimed_score then
    raise exception 'A pontuação do autônomo não pode ser maior que a pontuação total.';
  end if;
  new.review_note    := null;
  new.reviewed_by    := null;
  new.reviewed_at    := null;
  new.created_at     := now();
  return new;
end $$;

drop trigger if exists submissions_before_insert on public.submissions;
create trigger submissions_before_insert before insert on public.submissions
for each row execute function public.submissions_before_insert();

-- ---------- Revisão (só admin chega aqui por causa do RLS) ----------
create or replace function public.submissions_before_update() returns trigger
language plpgsql as $$
begin
  -- campos imutáveis
  new.team_id    := old.team_id;
  new.team_number := old.team_number;
  new.team_name  := old.team_name;
  new.video_url  := old.video_url;
  new.youtube_id := old.youtube_id;
  new.created_at := old.created_at;

  if new.status = 'approved' and new.official_score is null then
    new.official_score := new.claimed_score;
  end if;
  if new.status = 'approved' and new.official_auto_score is null then
    new.official_auto_score := new.claimed_auto_score;
  end if;
  if new.status <> 'approved' then
    new.official_score := null;
    new.official_auto_score := null;
  end if;

  if new.status is distinct from old.status
     or new.official_score is distinct from old.official_score
     or new.official_auto_score is distinct from old.official_auto_score
     or new.review_note is distinct from old.review_note then
    new.reviewed_by := auth.uid();
    new.reviewed_at := now();
  end if;
  return new;
end $$;

drop trigger if exists submissions_before_update on public.submissions;
create trigger submissions_before_update before update on public.submissions
for each row execute function public.submissions_before_update();

-- ---------- Acesso da API (o RLS abaixo decide quais linhas cada um vê) ----------
grant usage on schema public to anon, authenticated;
grant select on public.teams, public.submissions to anon, authenticated;
grant insert, update, delete on public.teams to authenticated;
grant update, delete on public.submissions to authenticated;
grant select on public.submission_private, public.admins to authenticated;

-- ---------- Segurança (Row Level Security) ----------
alter table public.teams       enable row level security;
alter table public.admins      enable row level security;
alter table public.submissions enable row level security;
alter table public.submission_private enable row level security;

-- teams: perfil público (aparece no leaderboard); cada conta edita só a sua
drop policy if exists teams_select on public.teams;
create policy teams_select on public.teams for select using (true);

drop policy if exists teams_insert on public.teams;
create policy teams_insert on public.teams for insert to authenticated
  with check (id = auth.uid());

drop policy if exists teams_update on public.teams;
create policy teams_update on public.teams for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

drop policy if exists teams_delete on public.teams;
create policy teams_delete on public.teams for delete to authenticated
  using (public.is_admin());

-- admins: só admins enxergam a lista
drop policy if exists admins_select on public.admins;
create policy admins_select on public.admins for select to authenticated
  using (public.is_admin());

-- submissions: aprovadas são públicas; a equipe vê as suas; admin vê tudo
drop policy if exists submissions_select on public.submissions;
create policy submissions_select on public.submissions for select
  using (status = 'approved' or team_id = auth.uid() or public.is_admin());

-- sem policy de insert: envios entram só pela função submit_video (abaixo)
drop policy if exists submissions_insert on public.submissions;

drop policy if exists submissions_update on public.submissions;
create policy submissions_update on public.submissions for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists submissions_delete on public.submissions;
create policy submissions_delete on public.submissions for delete to authenticated
  using (public.is_admin());

-- submission_private: só a própria equipe e os admins
drop policy if exists submission_private_select on public.submission_private;
create policy submission_private_select on public.submission_private for select to authenticated
  using (public.is_admin() or exists (
    select 1 from public.submissions s where s.id = submission_id and s.team_id = auth.uid()));

-- ---------- Envio (única forma de criar um envio) ----------
-- versão antiga (sem autônomo)
drop function if exists public.submit_video(text, text, text, int, int, date, text, text, text, text, boolean, boolean, boolean, boolean, boolean);
create or replace function public.submit_video(
  p_video_url text, p_youtube_id text,
  p_team_name text, p_team_number int,
  p_claimed_score int, p_claimed_auto_score int, p_played_on date,
  p_contact_name text, p_contact_email text, p_contact_phone text,
  p_notes text,
  p_score_true boolean, p_no_edits boolean, p_robot_number boolean,
  p_core_values boolean, p_video_use boolean
) returns bigint
language plpgsql security definer set search_path = public as $$
declare t public.teams; new_id bigint;
begin
  if auth.uid() is null then raise exception 'Faça login para enviar.'; end if;
  select * into t from public.teams where id = auth.uid();
  if not found then raise exception 'Cadastre sua equipe antes de enviar.'; end if;
  if p_team_number is distinct from t.team_number then
    raise exception 'O número da equipe precisa ser o mesmo do cadastro (#%). Se estiver errado, corrija em "Minha equipe".', t.team_number;
  end if;
  if not (coalesce(p_score_true, false) and coalesce(p_no_edits, false) and coalesce(p_robot_number, false)
          and coalesce(p_core_values, false) and coalesce(p_video_use, false)) then
    raise exception 'Marque todas as declarações e a autorização de uso do vídeo.';
  end if;

  if p_claimed_auto_score is null then raise exception 'Informe a pontuação do autônomo.'; end if;

  insert into public.submissions (team_id, team_number, team_name, video_url, youtube_id, claimed_score, claimed_auto_score, played_on, notes)
  values (auth.uid(), t.team_number, trim(p_team_name), trim(p_video_url), p_youtube_id, p_claimed_score, p_claimed_auto_score, p_played_on, nullif(trim(p_notes), ''))
  returning id into new_id;

  insert into public.submission_private (submission_id, contact_name, contact_email, contact_phone,
    declared_score_true, declared_no_edits, declared_robot_number, declared_core_values, authorized_video_use)
  values (new_id, trim(p_contact_name), lower(trim(p_contact_email)), trim(p_contact_phone),
    p_score_true, p_no_edits, p_robot_number, p_core_values, p_video_use);

  return new_id;
end $$;

revoke all on function public.submit_video from public, anon;
grant execute on function public.submit_video to authenticated;

-- =====================================================================
-- Para tornar alguém admin (depois que a pessoa criar conta no site):
--
--   insert into public.admins (user_id)
--   select id from auth.users where email = 'email-do-admin@exemplo.com';
-- =====================================================================
