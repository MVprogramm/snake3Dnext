-- Keep the legacy event array intact. The passive journal belongs to the same row.
alter table public.game_sessions
  add column if not exists client_attempt_id text,
  add column if not exists observation_protocol jsonb;

-- NULL keys preserve legacy sessions. New recorded attempts support idempotent upsert.
create unique index if not exists game_sessions_user_attempt_idx
  on public.game_sessions(user_id, client_attempt_id);

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.game_sessions'::regclass
      and conname = 'game_sessions_observation_consistent'
  ) then
    alter table public.game_sessions add constraint game_sessions_observation_consistent
      check (
        (client_attempt_id is null and observation_protocol is null)
        or (
          client_attempt_id is not null and observation_protocol is not null
          and jsonb_typeof(observation_protocol) = 'object'
          and observation_protocol ->> 'id' is not null
          and observation_protocol ->> 'id' = client_attempt_id
          and observation_protocol ->> 'version' is not null
          and observation_protocol ->> 'version' = '1'
          and observation_protocol ->> 'level' is not null
          and observation_protocol ->> 'level' = level_number::text
          and observation_protocol ->> 'status' is not null
          and observation_protocol ->> 'status' = status
          and observation_protocol -> 'records' is not null
          and jsonb_typeof(observation_protocol -> 'records') = 'array'
        )
      );
  end if;
end $$;

-- Existing game_sessions select/insert/update RLS policies apply to both columns.
notify pgrst, 'reload schema';
