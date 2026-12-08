-- migração: pontuação do autônomo (2026-12-08)
alter table public.submissions add column if not exists claimed_auto_score int not null default 0 check (claimed_auto_score between 0 and 9999);
alter table public.submissions add column if not exists official_auto_score int check (official_auto_score between 0 and 9999);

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
