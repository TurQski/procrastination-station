-- Final draft migration. NOT APPLIED. Test in a separate development project first.
-- Production execution requires separate explicit approval.
-- Additive: preserves existing records, RLS policies and create_goal_plan().
begin;

alter table public.goals add column roadmap jsonb;
alter table public.goals add constraint goals_roadmap_bounds check (
  roadmap is null or (
    jsonb_typeof(roadmap) = 'object'
    and octet_length(roadmap::text) <= 24576
    and (roadmap->'version' = '2'::jsonb) is true
  )
);
-- Read access already follows the existing table SELECT privilege and RLS.
-- Metadata edits must not change roadmap structure, so no UPDATE grant is added.
grant insert (roadmap) on public.goals to authenticated;

create function public.create_goal_roadmap(
  p_title text, p_description text, p_deadline date,
  p_tasks jsonb, p_roadmap jsonb
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  new_goal_id uuid;
  task_count integer;
  total_minutes integer;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_roadmap is null or jsonb_typeof(p_roadmap) <> 'object'
    or (p_roadmap->'version') is distinct from '2'::jsonb
    or octet_length(p_roadmap::text) > 24576 then
    raise exception 'Invalid roadmap metadata' using errcode = '22023';
  end if;
  if p_tasks is null or jsonb_typeof(p_tasks) <> 'array' then
    raise exception 'Expected task array' using errcode = '22023';
  end if;
  task_count := jsonb_array_length(p_tasks);
  if task_count not between 3 and 24 then
    raise exception 'Expected 3 to 24 roadmap actions' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_array_elements(p_tasks) as item
    where jsonb_typeof(item) <> 'object') then
    raise exception 'Invalid roadmap task' using errcode = '22023';
  end if;
  if p_deadline is null or p_deadline < current_date - 1
    or p_deadline > current_date + 366 then
    raise exception 'Invalid deadline' using errcode = '22023';
  end if;
  if exists (
    select 1 from jsonb_to_recordset(p_tasks)
      as t(due_date date, estimated_minutes integer)
    where due_date is null or due_date < current_date - 1
      or due_date > p_deadline or estimated_minutes is null
      or estimated_minutes not between 1 and 600
  ) then
    raise exception 'Invalid task schedule or duration' using errcode = '22023';
  end if;
  select sum(t.estimated_minutes) into total_minutes
    from jsonb_to_recordset(p_tasks) as t(estimated_minutes integer);
  if total_minutes is null or total_minutes not between 3 and 14400 then
    raise exception 'Invalid roadmap effort' using errcode = '22023';
  end if;

  insert into public.goals(title, description, deadline, roadmap)
    values (btrim(p_title), coalesce(p_description, ''), p_deadline, p_roadmap)
    returning id into new_goal_id;
  insert into public.tasks(
    goal_id, title, description, estimated_minutes, due_date, position
  )
    select new_goal_id, item->>'title', coalesce(item->>'description', ''),
      (item->>'estimated_minutes')::integer, (item->>'due_date')::date,
      (ordinality - 1)::integer
    from jsonb_array_elements(p_tasks) with ordinality as actions(item, ordinality);
  return new_goal_id;
end;
$$;
revoke all on function public.create_goal_roadmap(text,text,date,jsonb,jsonb)
  from public, anon;
grant execute on function public.create_goal_roadmap(text,text,date,jsonb,jsonb)
  to authenticated;

commit;
