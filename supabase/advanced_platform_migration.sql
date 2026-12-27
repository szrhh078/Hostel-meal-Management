-- HMS Pro Advanced Platform migration (review before applying to production)
-- Adds hostel-scoped join codes, guest meals, meal-off requests, chat,
-- notifications, living expenses, cash ledger, and audit events.

create extension if not exists pgcrypto;

create table if not exists public.hostel_join_codes (
  id uuid primary key default gen_random_uuid(),
  hostel_id uuid not null references public.hostels(id) on delete cascade,
  code_hash text not null unique,
  code_last4 text not null,
  expires_at timestamptz,
  is_active boolean not null default true,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);
create index if not exists hostel_join_codes_hostel_active_idx on public.hostel_join_codes(hostel_id,is_active,created_at desc);

create table if not exists public.guest_meals (
  id uuid primary key default gen_random_uuid(),
  hostel_id uuid not null references public.hostels(id) on delete cascade,
  resident_id uuid not null,
  meal_date date not null default current_date,
  meal_type text not null check(meal_type in ('breakfast','lunch','dinner')),
  quantity integer not null default 1 check(quantity between 1 and 50),
  guest_label text,
  notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  foreign key(resident_id,hostel_id) references public.residents(id,hostel_id) on delete cascade
);
create index if not exists guest_meals_hostel_date_idx on public.guest_meals(hostel_id,meal_date desc);
create index if not exists guest_meals_resident_date_idx on public.guest_meals(resident_id,meal_date desc);

create table if not exists public.meal_off_requests (
  id uuid primary key default gen_random_uuid(),
  hostel_id uuid not null references public.hostels(id) on delete cascade,
  resident_id uuid not null,
  meal_date date not null,
  meal_type text not null check(meal_type in ('breakfast','lunch','dinner')),
  status text not null default 'pending' check(status in ('pending','approved','rejected','cancelled')),
  requested_by uuid not null references auth.users(id),
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key(resident_id,hostel_id) references public.residents(id,hostel_id) on delete cascade,
  unique(resident_id,meal_date,meal_type)
);
create index if not exists meal_off_hostel_date_idx on public.meal_off_requests(hostel_id,meal_date desc,status);

create table if not exists public.hostel_messages (
  id uuid primary key default gen_random_uuid(),
  hostel_id uuid not null references public.hostels(id) on delete cascade,
  sender_id uuid not null references auth.users(id),
  body text not null check(length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  deleted_at timestamptz
);
create index if not exists hostel_messages_hostel_created_idx on public.hostel_messages(hostel_id,created_at desc);

create table if not exists public.app_notifications (
  id uuid primary key default gen_random_uuid(),
  hostel_id uuid not null references public.hostels(id) on delete cascade,
  user_id uuid not null references auth.users(id),
  title text not null,
  body text not null,
  kind text not null default 'general',
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists app_notifications_user_created_idx on public.app_notifications(user_id,created_at desc);

create table if not exists public.living_expenses (
  id uuid primary key default gen_random_uuid(),
  hostel_id uuid not null references public.hostels(id) on delete cascade,
  expense_date date not null default current_date,
  title text not null,
  category text not null,
  amount numeric(12,2) not null check(amount > 0),
  allocation_method text not null default 'equal' check(allocation_method in ('equal','room','custom')),
  notes text,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
create index if not exists living_expenses_hostel_date_idx on public.living_expenses(hostel_id,expense_date desc);

create table if not exists public.cash_ledger (
  id uuid primary key default gen_random_uuid(),
  hostel_id uuid not null references public.hostels(id) on delete cascade,
  entry_date date not null default current_date,
  direction text not null check(direction in ('in','out')),
  category text not null,
  description text not null,
  amount numeric(12,2) not null check(amount > 0),
  related_resident_id uuid,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
create index if not exists cash_ledger_hostel_date_idx on public.cash_ledger(hostel_id,entry_date desc);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  hostel_id uuid not null references public.hostels(id) on delete cascade,
  actor_id uuid references auth.users(id),
  action text not null,
  entity_type text not null,
  entity_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists audit_logs_hostel_created_idx on public.audit_logs(hostel_id,created_at desc);


create table if not exists public.backup_runs (
 id uuid primary key default gen_random_uuid(),
 hostel_id uuid not null references public.hostels(id) on delete cascade,
 drive_file_id text,
 file_name text,
 status text not null check(status in ('success','failed')),
 record_count integer not null default 0,
 error_message text,
 created_at timestamptz not null default now()
);
create index if not exists backup_runs_hostel_created_idx on public.backup_runs(hostel_id,created_at desc);
alter table public.backup_runs enable row level security;
grant select on public.backup_runs to authenticated;
grant insert on public.backup_runs to service_role;
create policy "owners read backup history" on public.backup_runs for select to authenticated using(private.has_hostel_role(hostel_id,array['owner'::public.member_role]));

-- Enable RLS on every newly exposed table.
do $$ declare t text; begin
  foreach t in array array['hostel_join_codes','guest_meals','meal_off_requests','hostel_messages','app_notifications','living_expenses','cash_ledger','audit_logs'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('grant select, insert, update, delete on public.%I to authenticated',t);
  end loop;
end $$;

-- Joining-code hashes are never readable through the Data API.
revoke all on public.hostel_join_codes from anon, authenticated;

create policy "members read guest meals" on public.guest_meals for select to authenticated using(private.is_hostel_member(hostel_id));
create policy "finance roles add guest meals" on public.guest_meals for insert to authenticated with check(private.has_hostel_role(hostel_id,array['owner'::public.member_role,'manager'::public.member_role,'accountant'::public.member_role]));
create policy "finance roles update guest meals" on public.guest_meals for update to authenticated using(private.has_hostel_role(hostel_id,array['owner'::public.member_role,'manager'::public.member_role,'accountant'::public.member_role])) with check(private.has_hostel_role(hostel_id,array['owner'::public.member_role,'manager'::public.member_role,'accountant'::public.member_role]));
create policy "owner manager delete guest meals" on public.guest_meals for delete to authenticated using(private.has_hostel_role(hostel_id,array['owner'::public.member_role,'manager'::public.member_role]));

create policy "members read meal off requests" on public.meal_off_requests for select to authenticated using(private.is_hostel_member(hostel_id));
create policy "resident create own meal off" on public.meal_off_requests for insert to authenticated with check(requested_by=(select auth.uid()) and exists(select 1 from public.residents r where r.id=resident_id and r.hostel_id=meal_off_requests.hostel_id and r.user_id=(select auth.uid())));
create policy "managers review meal off" on public.meal_off_requests for update to authenticated using(private.has_hostel_role(hostel_id,array['owner'::public.member_role,'manager'::public.member_role])) with check(private.has_hostel_role(hostel_id,array['owner'::public.member_role,'manager'::public.member_role]));

create policy "members read hostel chat" on public.hostel_messages for select to authenticated using(private.is_hostel_member(hostel_id));
create policy "members send hostel chat" on public.hostel_messages for insert to authenticated with check(sender_id=(select auth.uid()) and private.is_hostel_member(hostel_id));
create policy "sender or owner moderate chat" on public.hostel_messages for update to authenticated using(sender_id=(select auth.uid()) or private.has_hostel_role(hostel_id,array['owner'::public.member_role,'manager'::public.member_role])) with check(sender_id=(select auth.uid()) or private.has_hostel_role(hostel_id,array['owner'::public.member_role,'manager'::public.member_role]));

create policy "users read own notifications" on public.app_notifications for select to authenticated using(user_id=(select auth.uid()) and private.is_hostel_member(hostel_id));
create policy "users update own notifications" on public.app_notifications for update to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));
create policy "managers create notifications" on public.app_notifications for insert to authenticated with check(private.has_hostel_role(hostel_id,array['owner'::public.member_role,'manager'::public.member_role]));

create policy "members read living expenses" on public.living_expenses for select to authenticated using(private.is_hostel_member(hostel_id));
create policy "finance roles manage living expenses" on public.living_expenses for all to authenticated using(private.has_hostel_role(hostel_id,array['owner'::public.member_role,'manager'::public.member_role,'accountant'::public.member_role])) with check(private.has_hostel_role(hostel_id,array['owner'::public.member_role,'manager'::public.member_role,'accountant'::public.member_role]));

create policy "members read cash ledger" on public.cash_ledger for select to authenticated using(private.is_hostel_member(hostel_id));
create policy "finance roles manage cash ledger" on public.cash_ledger for all to authenticated using(private.has_hostel_role(hostel_id,array['owner'::public.member_role,'manager'::public.member_role,'accountant'::public.member_role])) with check(private.has_hostel_role(hostel_id,array['owner'::public.member_role,'manager'::public.member_role,'accountant'::public.member_role]));

create policy "owners read audit logs" on public.audit_logs for select to authenticated using(private.has_hostel_role(hostel_id,array['owner'::public.member_role]));
-- Audit log writes are intentionally not exposed to browser clients; add trusted server-side triggers/functions as needed.
revoke insert, update, delete on public.audit_logs from anon, authenticated;

-- Secure RPC: owner/manager generates a one-time-visible four-digit join code.
create or replace function public.create_hostel_join_code(p_hostel_id uuid,p_expires_in_hours integer default 168)
returns text language plpgsql security definer set search_path=public,private,extensions as $$
declare v_code text; v_hash text; v_attempt integer:=0;
begin
  if auth.uid() is null or not private.has_hostel_role(p_hostel_id,array['owner'::public.member_role,'manager'::public.member_role]) then raise exception 'Not authorized'; end if;
  if p_expires_in_hours < 1 or p_expires_in_hours > 720 then raise exception 'Expiry must be between 1 and 720 hours'; end if;
  update public.hostel_join_codes set is_active=false,revoked_at=now() where hostel_id=p_hostel_id and is_active=true;
  loop
    v_code:=lpad((floor(random()*10000))::int::text,4,'0');
    v_hash:=encode(digest(v_code,'sha256'),'hex');
    exit when not exists(select 1 from public.hostel_join_codes where code_hash=v_hash);
    v_attempt:=v_attempt+1; if v_attempt>30 then raise exception 'Could not generate a unique code'; end if;
  end loop;
  insert into public.hostel_join_codes(hostel_id,code_hash,code_last4,expires_at,created_by)
  values(p_hostel_id,v_hash,right(v_code,4),now()+make_interval(hours=>p_expires_in_hours),auth.uid());
  return v_code;
end $$;
revoke all on function public.create_hostel_join_code(uuid,integer) from public,anon;
grant execute on function public.create_hostel_join_code(uuid,integer) to authenticated;

-- Secure RPC: code joins current authenticated user as a resident member.
create or replace function public.join_hostel_with_code(p_code text)
returns uuid language plpgsql security definer set search_path=public,private,extensions as $$
declare v_hostel uuid; v_user uuid:=auth.uid(); v_name text;
begin
  if v_user is null then raise exception 'Sign in before joining a hostel'; end if;
  if p_code !~ '^[0-9]{4}$' then raise exception 'Enter a valid four-digit code'; end if;
  select hostel_id into v_hostel from public.hostel_join_codes
   where code_hash=encode(digest(p_code,'sha256'),'hex') and is_active=true and (expires_at is null or expires_at>now())
   order by created_at desc limit 1 for update;
  if v_hostel is null then raise exception 'Invalid or expired joining code'; end if;
  if exists(select 1 from public.hostel_members where hostel_id=v_hostel and user_id=v_user) then
    if exists(select 1 from public.hostel_members where hostel_id=v_hostel and user_id=v_user and status='active') then return v_hostel; end if;
    raise exception 'An existing membership requires owner review';
  end if;
  insert into public.hostel_members(hostel_id,user_id,role,status) values(v_hostel,v_user,'resident','active');
  v_name:=coalesce(nullif(auth.jwt()->'user_metadata'->>'full_name',''),split_part(coalesce(auth.jwt()->>'email','Resident'),'@',1));
  insert into public.residents(hostel_id,user_id,full_name,email,status)
    values(v_hostel,v_user,v_name,auth.jwt()->>'email','active') on conflict do nothing;
  return v_hostel;
end $$;
revoke all on function public.join_hostel_with_code(text) from public,anon;
grant execute on function public.join_hostel_with_code(text) to authenticated;

-- Notifications generated by meal-off requests are visible in-app to hostel managers.
create or replace function private.notify_meal_off_request() returns trigger language plpgsql security definer set search_path=public,private as $$
declare m record; r record;
begin
 select full_name into r from public.residents where id=new.resident_id;
 for m in select user_id from public.hostel_members where hostel_id=new.hostel_id and status='active' and role in ('owner','manager') loop
  insert into public.app_notifications(hostel_id,user_id,title,body,kind)
  values(new.hostel_id,m.user_id,'Meal off request',coalesce(r.full_name,'A resident')||' requested '||new.meal_type||' off for '||new.meal_date,'meal_off');
 end loop;
 return new;
end $$;
drop trigger if exists meal_off_notify_managers on public.meal_off_requests;
create trigger meal_off_notify_managers after insert on public.meal_off_requests for each row execute function private.notify_meal_off_request();

-- Realtime publication; safe to ignore if already included by the project.
do $$ begin
  alter publication supabase_realtime add table public.hostel_messages;
exception when duplicate_object then null; when undefined_object then null; end $$;


create or replace function public.get_hostel_join_code_history(p_hostel_id uuid)
returns table(id uuid,code_last4 text,expires_at timestamptz,is_active boolean,created_at timestamptz)
language plpgsql security definer set search_path=public,private as $$
begin
 if auth.uid() is null or not private.has_hostel_role(p_hostel_id,array['owner'::public.member_role,'manager'::public.member_role]) then raise exception 'Not authorized'; end if;
 return query select c.id,c.code_last4,c.expires_at,c.is_active,c.created_at from public.hostel_join_codes c where c.hostel_id=p_hostel_id order by c.created_at desc limit 10;
end $$;
revoke all on function public.get_hostel_join_code_history(uuid) from public,anon;
grant execute on function public.get_hostel_join_code_history(uuid) to authenticated;

-- Link bazar purchases and resident advances into the cash ledger automatically.
alter table public.cash_ledger add column if not exists source_type text;
alter table public.cash_ledger add column if not exists source_id uuid;
create unique index if not exists cash_ledger_source_unique_idx on public.cash_ledger(source_type,source_id) where source_id is not null;

create or replace function private.sync_bazar_to_cash_ledger() returns trigger language plpgsql security definer set search_path=public,private as $$
begin
 if tg_op='DELETE' then
  delete from public.cash_ledger where source_type='daily_bazar' and source_id=old.id;
  return old;
 end if;
 insert into public.cash_ledger(hostel_id,entry_date,direction,category,description,amount,created_by,source_type,source_id)
 values(new.hostel_id,new.bazar_date,'out','Food bazar',new.item_name,new.amount,new.created_by,'daily_bazar',new.id)
 on conflict(source_type,source_id) where source_id is not null do update set hostel_id=excluded.hostel_id,entry_date=excluded.entry_date,direction='out',category='Food bazar',description=excluded.description,amount=excluded.amount,created_by=excluded.created_by;
 return new;
end $$;
drop trigger if exists daily_bazar_cash_ledger_sync on public.daily_bazar;
create trigger daily_bazar_cash_ledger_sync after insert or update or delete on public.daily_bazar for each row execute function private.sync_bazar_to_cash_ledger();

create or replace function private.sync_advance_to_cash_ledger() returns trigger language plpgsql security definer set search_path=public,private as $$
begin
 if tg_op='DELETE' then
  delete from public.cash_ledger where source_type='meal_advance' and source_id=old.id;
  return old;
 end if;
 insert into public.cash_ledger(hostel_id,entry_date,direction,category,description,amount,related_resident_id,created_by,source_type,source_id)
 values(new.hostel_id,new.payment_date,'in','Resident advance','Resident meal advance',new.amount,new.resident_id,new.received_by,'meal_advance',new.id)
 on conflict(source_type,source_id) where source_id is not null do update set hostel_id=excluded.hostel_id,entry_date=excluded.entry_date,direction='in',category='Resident advance',description=excluded.description,amount=excluded.amount,related_resident_id=excluded.related_resident_id,created_by=excluded.created_by;
 return new;
end $$;
drop trigger if exists meal_advance_cash_ledger_sync on public.meal_advances;
create trigger meal_advance_cash_ledger_sync after insert or update or delete on public.meal_advances for each row execute function private.sync_advance_to_cash_ledger();

create or replace view public.hostel_cash_balances with (security_invoker=true) as
 select hostel_id,
  coalesce(sum(case when direction='in' then amount else -amount end),0)::numeric(14,2) as cash_balance,
  coalesce(sum(case when direction='in' then amount else 0 end),0)::numeric(14,2) as total_in,
  coalesce(sum(case when direction='out' then amount else 0 end),0)::numeric(14,2) as total_out
 from public.cash_ledger group by hostel_id;
grant select on public.hostel_cash_balances to authenticated;

-- Owner-only role changes; public registration cannot grant privileged roles.
create or replace function public.update_hostel_member_role(p_hostel_id uuid,p_member_id uuid,p_role public.member_role)
returns void language plpgsql security definer set search_path=public,private as $$
declare v_target uuid; v_old public.member_role;
begin
 if auth.uid() is null or not private.has_hostel_role(p_hostel_id,array['owner'::public.member_role]) then raise exception 'Only the hostel owner can change member roles'; end if;
 if p_role='owner' then raise exception 'Ownership transfer requires a separate verified process'; end if;
 select user_id,role into v_target,v_old from public.hostel_members where id=p_member_id and hostel_id=p_hostel_id for update;
 if v_target is null then raise exception 'Member not found'; end if;
 if v_target=auth.uid() then raise exception 'The owner cannot change their own role here'; end if;
 if v_old='owner' then raise exception 'An owner role cannot be changed here'; end if;
 update public.hostel_members set role=p_role where id=p_member_id and hostel_id=p_hostel_id;
 insert into public.audit_logs(hostel_id,actor_id,action,entity_type,entity_id,details)
 values(p_hostel_id,auth.uid(),'member_role_changed','hostel_member',p_member_id,jsonb_build_object('from',v_old,'to',p_role));
end $$;
revoke all on function public.update_hostel_member_role(uuid,uuid,public.member_role) from public,anon;
grant execute on function public.update_hostel_member_role(uuid,uuid,public.member_role) to authenticated;

-- Trusted audit capture for sensitive financial and membership changes.
create or replace function private.capture_hms_audit() returns trigger language plpgsql security definer set search_path=public,private as $$
declare v_hostel uuid; v_id uuid; v_details jsonb;
begin
 if tg_op='DELETE' then v_hostel:=old.hostel_id; v_id:=old.id; v_details:=jsonb_build_object('before',to_jsonb(old));
 elsif tg_op='UPDATE' then v_hostel:=new.hostel_id; v_id:=new.id; v_details:=jsonb_build_object('before',to_jsonb(old),'after',to_jsonb(new));
 else v_hostel:=new.hostel_id; v_id:=new.id; v_details:=jsonb_build_object('after',to_jsonb(new)); end if;
 insert into public.audit_logs(hostel_id,actor_id,action,entity_type,entity_id,details)
 values(v_hostel,auth.uid(),lower(tg_op),tg_table_name,v_id,v_details);
 if tg_op='DELETE' then return old; else return new; end if;
end $$;

drop trigger if exists audit_daily_bazar on public.daily_bazar;
create trigger audit_daily_bazar after insert or update or delete on public.daily_bazar for each row execute function private.capture_hms_audit();
drop trigger if exists audit_meal_advances on public.meal_advances;
create trigger audit_meal_advances after insert or update or delete on public.meal_advances for each row execute function private.capture_hms_audit();
drop trigger if exists audit_transactions on public.transactions;
create trigger audit_transactions after insert or update or delete on public.transactions for each row execute function private.capture_hms_audit();
drop trigger if exists audit_meal_entries on public.meal_entries;
create trigger audit_meal_entries after insert or update or delete on public.meal_entries for each row execute function private.capture_hms_audit();
drop trigger if exists audit_living_expenses on public.living_expenses;
create trigger audit_living_expenses after insert or update or delete on public.living_expenses for each row execute function private.capture_hms_audit();

-- Default meal-off cutoffs in each hostel's configured timezone.
alter table public.hostels add column if not exists timezone text not null default 'Asia/Dhaka';
alter table public.hostels add column if not exists breakfast_cutoff time not null default '06:00';
alter table public.hostels add column if not exists lunch_cutoff time not null default '10:00';
alter table public.hostels add column if not exists dinner_cutoff time not null default '16:00';

create or replace function private.enforce_meal_off_cutoff() returns trigger language plpgsql security definer set search_path=public,private as $$
declare v_timezone text; v_cutoff time; v_local timestamp;
begin
 select timezone,case new.meal_type when 'breakfast' then breakfast_cutoff when 'lunch' then lunch_cutoff else dinner_cutoff end
 into v_timezone,v_cutoff from public.hostels where id=new.hostel_id;
 v_local:=now() at time zone coalesce(v_timezone,'Asia/Dhaka');
 if new.meal_date < v_local::date then raise exception 'Meal-off requests cannot be submitted for past dates'; end if;
 if new.meal_date=v_local::date and v_local::time >= v_cutoff then raise exception 'The cutoff time for this meal has passed'; end if;
 return new;
end $$;
drop trigger if exists enforce_meal_off_cutoff on public.meal_off_requests;
create trigger enforce_meal_off_cutoff before insert on public.meal_off_requests for each row execute function private.enforce_meal_off_cutoff();

create or replace function private.apply_approved_meal_off() returns trigger language plpgsql security definer set search_path=public,private as $$
begin
 if new.status='approved' and old.status is distinct from 'approved' then
  insert into public.meal_entries(hostel_id,resident_id,meal_date,breakfast,lunch,dinner,created_by)
  values(new.hostel_id,new.resident_id,new.meal_date,false,false,false,auth.uid())
  on conflict(hostel_id,resident_id,meal_date) do update set
   breakfast=case when new.meal_type='breakfast' then false else meal_entries.breakfast end,
   lunch=case when new.meal_type='lunch' then false else meal_entries.lunch end,
   dinner=case when new.meal_type='dinner' then false else meal_entries.dinner end;
 end if;
 return new;
end $$;
drop trigger if exists apply_approved_meal_off on public.meal_off_requests;
create trigger apply_approved_meal_off after update of status on public.meal_off_requests for each row execute function private.apply_approved_meal_off();

-- Restrict hostel profile updates to profile columns; cutoff changes go through an owner-only RPC.
revoke update on public.hostels from authenticated;
grant update(name,address,phone,updated_at) on public.hostels to authenticated;
create or replace function public.update_hostel_meal_cutoffs(p_hostel_id uuid,p_timezone text,p_breakfast time,p_lunch time,p_dinner time)
returns void language plpgsql security definer set search_path=public,private as $$
begin
 if auth.uid() is null or not private.has_hostel_role(p_hostel_id,array['owner'::public.member_role]) then raise exception 'Only the hostel owner can change meal cutoffs'; end if;
 if not exists(select 1 from pg_timezone_names where name=p_timezone) then raise exception 'Invalid timezone'; end if;
 update public.hostels set timezone=p_timezone,breakfast_cutoff=p_breakfast,lunch_cutoff=p_lunch,dinner_cutoff=p_dinner,updated_at=now() where id=p_hostel_id;
end $$;
revoke all on function public.update_hostel_meal_cutoffs(uuid,text,time,time,time) from public,anon;
grant execute on function public.update_hostel_meal_cutoffs(uuid,text,time,time,time) to authenticated;
drop trigger if exists audit_cash_ledger on public.cash_ledger;
create trigger audit_cash_ledger after insert or update or delete on public.cash_ledger for each row execute function private.capture_hms_audit();
