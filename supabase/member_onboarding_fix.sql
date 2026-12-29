-- HMS Pro member onboarding and invitation repair
-- Apply AFTER advanced_platform_migration.sql.
-- Safe/additive: replaces the join RPC; does not drop tables or data.

create or replace function public.join_hostel_with_code(p_code text)
returns uuid
language plpgsql
security definer
set search_path = public, private, extensions
as $$
declare
  v_hostel uuid;
  v_user uuid := auth.uid();
  v_email text := lower(coalesce(auth.jwt()->>'email',''));
  v_name text := coalesce(
    nullif(auth.jwt()->'user_metadata'->>'full_name',''),
    nullif(auth.jwt()->'user_metadata'->>'name',''),
    split_part(coalesce(auth.jwt()->>'email','Resident'),'@',1)
  );
  v_membership public.hostel_members%rowtype;
  v_matching_profiles integer := 0;
begin
  if v_user is null then
    raise exception 'Sign in before joining a hostel';
  end if;

  if p_code is null or p_code !~ '^[0-9]{4}$' then
    raise exception 'Enter a valid four-digit joining code';
  end if;

  select c.hostel_id into v_hostel
  from public.hostel_join_codes c
  where c.code_hash = encode(digest(p_code,'sha256'),'hex')
    and c.is_active = true
    and (c.expires_at is null or c.expires_at > now())
  order by c.created_at desc
  limit 1
  for update;

  if v_hostel is null then
    raise exception 'Invalid, expired or revoked joining code';
  end if;

  select * into v_membership
  from public.hostel_members
  where hostel_id = v_hostel and user_id = v_user
  limit 1
  for update;

  if found then
    if v_membership.status <> 'active' then
      raise exception 'Your membership is not active. Ask the hostel owner to review it.';
    end if;
  else
    insert into public.hostel_members(hostel_id,user_id,role,status)
    values(v_hostel,v_user,'resident','active');
  end if;

  -- If the owner already created this resident record, link it to the new login
  -- by exact email match instead of creating a duplicate resident profile.
  if not exists (
    select 1 from public.residents r
    where r.hostel_id = v_hostel and r.user_id = v_user
  ) then
    if v_email <> '' then
      select count(*) into v_matching_profiles
      from public.residents r
      where r.hostel_id = v_hostel
        and r.user_id is null
        and lower(coalesce(r.email,'')) = v_email;
    end if;

    if v_matching_profiles > 1 then
      raise exception 'More than one resident profile uses this email. Ask the hostel owner to correct the duplicate records.';
    elsif v_matching_profiles = 1 then
      update public.residents r
      set user_id = v_user,
          status = 'active'
      where r.hostel_id = v_hostel
        and r.user_id is null
        and lower(coalesce(r.email,'')) = v_email;
    else
      insert into public.residents(hostel_id,user_id,full_name,email,status)
      values(v_hostel,v_user,v_name,nullif(v_email,''),'active');
    end if;
  end if;

  return v_hostel;
end;
$$;

revoke all on function public.join_hostel_with_code(text) from public, anon;
grant execute on function public.join_hostel_with_code(text) to authenticated;

comment on function public.join_hostel_with_code(text) is
'Joins the authenticated user to the hostel represented by a valid invitation code and links an existing unassigned resident profile by exact email when possible.';
