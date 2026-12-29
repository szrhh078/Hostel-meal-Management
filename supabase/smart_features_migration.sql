-- HMS Pro Smart Features migration
-- Apply AFTER the initial schema, meal_management_migration.sql and
-- advanced_platform_migration.sql have been applied successfully.
-- This migration is additive. It does not reset or drop existing records.

create extension if not exists pgcrypto with schema extensions;

-- 1) Due reminders. These are notices/accounting reminders, not payment processing.
create table if not exists public.due_reminders (
  id uuid primary key default gen_random_uuid(),
  hostel_id uuid not null references public.hostels(id) on delete cascade,
  resident_id uuid not null,
  title text not null check (length(trim(title)) between 2 and 160),
  amount numeric(12,2) not null default 0 check (amount >= 0),
  due_date date not null,
  note text,
  status text not null default 'open' check (status in ('open','paid','cancelled')),
  notified_at timestamptz,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint due_reminders_resident_hostel_fk foreign key (resident_id,hostel_id)
    references public.residents(id,hostel_id) on delete cascade
);
create index if not exists due_reminders_hostel_due_idx on public.due_reminders(hostel_id,status,due_date);

-- 2) Bazar unit-price history, populated automatically by a trigger on daily_bazar.
create table if not exists public.bazar_price_history (
  id uuid primary key default gen_random_uuid(),
  hostel_id uuid not null references public.hostels(id) on delete cascade,
  source_bazar_id uuid not null references public.daily_bazar(id) on delete cascade,
  item_name text not null,
  category text not null default 'Groceries',
  quantity numeric(12,2) not null,
  unit text not null,
  total_amount numeric(12,2) not null,
  unit_price numeric(12,4) not null,
  purchase_date date not null,
  recorded_at timestamptz not null default now(),
  unique(source_bazar_id)
);
create index if not exists bazar_price_history_lookup_idx on public.bazar_price_history(hostel_id,lower(item_name),purchase_date desc);
alter table public.bazar_price_history enable row level security;
grant select on public.bazar_price_history to authenticated;
drop policy if exists "members read bazar price history" on public.bazar_price_history;
create policy "members read bazar price history" on public.bazar_price_history
  for select to authenticated using (private.is_hostel_member(hostel_id));

create or replace function private.capture_bazar_price_history() returns trigger
language plpgsql security definer set search_path=public,private,extensions as $$
begin
  if tg_op='DELETE' then
    delete from public.bazar_price_history where source_bazar_id=old.id;
    return old;
  end if;
  insert into public.bazar_price_history(hostel_id,source_bazar_id,item_name,category,quantity,unit,total_amount,unit_price,purchase_date)
  values(new.hostel_id,new.id,new.item_name,new.category,new.quantity,new.unit,new.amount,new.amount/nullif(new.quantity,0),new.bazar_date)
  on conflict(source_bazar_id) do update set hostel_id=excluded.hostel_id,item_name=excluded.item_name,
    category=excluded.category,quantity=excluded.quantity,unit=excluded.unit,total_amount=excluded.total_amount,
    unit_price=excluded.unit_price,purchase_date=excluded.purchase_date,recorded_at=now();
  return new;
end $$;
drop trigger if exists daily_bazar_price_history on public.daily_bazar;
create trigger daily_bazar_price_history after insert or update or delete on public.daily_bazar
for each row execute function private.capture_bazar_price_history();

-- Backfill existing bazar records once, so price intelligence works immediately.
insert into public.bazar_price_history(hostel_id,source_bazar_id,item_name,category,quantity,unit,total_amount,unit_price,purchase_date)
select hostel_id,id,item_name,category,quantity,unit,amount,amount/nullif(quantity,0),bazar_date
from public.daily_bazar where quantity > 0
on conflict(source_bazar_id) do nothing;

-- 3) Resident wallet ledger. This is an accounting sub-ledger only; it does not hold money.
create table if not exists public.resident_wallet_entries (
  id uuid primary key default gen_random_uuid(),
  hostel_id uuid not null references public.hostels(id) on delete cascade,
  resident_id uuid not null,
  direction text not null check(direction in ('credit','debit')),
  amount numeric(12,2) not null check(amount > 0),
  description text not null check(length(trim(description)) between 2 and 240),
  entry_date date not null default current_date,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  constraint resident_wallet_resident_hostel_fk foreign key(resident_id,hostel_id)
    references public.residents(id,hostel_id) on delete cascade
);
create index if not exists resident_wallet_hostel_resident_idx on public.resident_wallet_entries(hostel_id,resident_id,entry_date desc);
alter table public.resident_wallet_entries enable row level security;
grant select,insert,update,delete on public.resident_wallet_entries to authenticated;
drop policy if exists "resident reads own wallet or finance reads all" on public.resident_wallet_entries;
create policy "resident reads own wallet or finance reads all" on public.resident_wallet_entries for select to authenticated
using (private.has_hostel_role(hostel_id,array['owner'::public.member_role,'manager'::public.member_role,'accountant'::public.member_role])
  or exists(select 1 from public.residents r where r.id=resident_id and r.hostel_id=resident_wallet_entries.hostel_id and r.user_id=(select auth.uid())));
drop policy if exists "finance roles manage resident wallet" on public.resident_wallet_entries;
create policy "finance roles manage resident wallet" on public.resident_wallet_entries for all to authenticated
using(private.has_hostel_role(hostel_id,array['owner'::public.member_role,'manager'::public.member_role,'accountant'::public.member_role]))
with check(private.has_hostel_role(hostel_id,array['owner'::public.member_role,'manager'::public.member_role,'accountant'::public.member_role]));

-- 4) QR attendance tokens. Only hashes are stored; raw tokens are returned once by an RPC.
create table if not exists public.resident_qr_tokens (
  id uuid primary key default gen_random_uuid(),
  hostel_id uuid not null references public.hostels(id) on delete cascade,
  resident_id uuid not null,
  token_hash text not null unique,
  token_suffix text not null,
  is_active boolean not null default true,
  expires_at timestamptz,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  constraint resident_qr_tokens_resident_hostel_fk foreign key(resident_id,hostel_id)
    references public.residents(id,hostel_id) on delete cascade
);
create index if not exists resident_qr_tokens_lookup_idx on public.resident_qr_tokens(token_hash) where is_active=true;
alter table public.resident_qr_tokens enable row level security;
revoke all on public.resident_qr_tokens from anon,authenticated;
grant select,insert,update,delete on public.resident_qr_tokens to service_role;

create table if not exists public.qr_attendance_scans (
  id uuid primary key default gen_random_uuid(),
  hostel_id uuid not null references public.hostels(id) on delete cascade,
  resident_id uuid not null,
  meal_date date not null,
  meal_type text not null check(meal_type in ('breakfast','lunch','dinner')),
  scanned_by uuid references auth.users(id),
  scanned_at timestamptz not null default now(),
  unique(resident_id,meal_date,meal_type),
  constraint qr_attendance_resident_hostel_fk foreign key(resident_id,hostel_id)
    references public.residents(id,hostel_id) on delete cascade
);
alter table public.qr_attendance_scans enable row level security;
grant select on public.qr_attendance_scans to authenticated;
drop policy if exists "members read qr attendance scan history" on public.qr_attendance_scans;
create policy "members read qr attendance scan history" on public.qr_attendance_scans for select to authenticated
using(private.is_hostel_member(hostel_id));

create or replace function public.create_resident_qr_token(p_hostel_id uuid,p_resident_id uuid)
returns text language plpgsql security definer set search_path=public,private,extensions as $$
declare v_token text; v_user uuid:=auth.uid(); v_role public.member_role;
begin
  if v_user is null then raise exception 'Sign in is required'; end if;
  select role into v_role from public.hostel_members where hostel_id=p_hostel_id and user_id=v_user and status='active';
  if v_role is null then raise exception 'Not a member of this hostel'; end if;
  if not (v_role in ('owner','manager') or exists(select 1 from public.residents r where r.id=p_resident_id and r.hostel_id=p_hostel_id and r.user_id=v_user)) then
    raise exception 'You can only generate a QR code for your own resident profile';
  end if;
  if not exists(select 1 from public.residents r where r.id=p_resident_id and r.hostel_id=p_hostel_id and r.status='active') then
    raise exception 'Active resident profile not found';
  end if;
  v_token:=encode(gen_random_bytes(32),'hex');
  update public.resident_qr_tokens set is_active=false where resident_id=p_resident_id and hostel_id=p_hostel_id and is_active=true;
  insert into public.resident_qr_tokens(hostel_id,resident_id,token_hash,token_suffix,expires_at,created_by)
  values(p_hostel_id,p_resident_id,encode(digest(v_token,'sha256'),'hex'),right(v_token,6),now()+interval '365 days',v_user);
  return v_token;
end $$;
revoke all on function public.create_resident_qr_token(uuid,uuid) from public,anon;
grant execute on function public.create_resident_qr_token(uuid,uuid) to authenticated;

create or replace function public.record_meal_qr_attendance(p_token text,p_meal_type text,p_meal_date date default current_date)
returns jsonb language plpgsql security definer set search_path=public,private,extensions as $$
declare v_record record; v_user uuid:=auth.uid();
begin
  if v_user is null then raise exception 'Sign in is required'; end if;
  if p_meal_type not in ('breakfast','lunch','dinner') then raise exception 'Invalid meal type'; end if;
  if p_meal_date is null or p_meal_date>current_date then raise exception 'Future meal attendance cannot be recorded'; end if;
  select t.hostel_id,t.resident_id,r.full_name into v_record
    from public.resident_qr_tokens t join public.residents r on r.id=t.resident_id and r.hostel_id=t.hostel_id
    where t.token_hash=encode(digest(p_token,'sha256'),'hex') and t.is_active=true and (t.expires_at is null or t.expires_at>now())
    for update of t;
  if v_record.resident_id is null then raise exception 'Invalid, expired or revoked QR token'; end if;
  if not private.has_hostel_role(v_record.hostel_id,array['owner'::public.member_role,'manager'::public.member_role,'accountant'::public.member_role]) then raise exception 'Only authorized hostel staff can scan meal QR codes'; end if;
  insert into public.meal_entries as existing(hostel_id,resident_id,meal_date,breakfast,lunch,dinner,created_by)
  values(v_record.hostel_id,v_record.resident_id,p_meal_date,p_meal_type='breakfast',p_meal_type='lunch',p_meal_type='dinner',v_user)
  on conflict(hostel_id,resident_id,meal_date) do update set
    breakfast=existing.breakfast or (p_meal_type='breakfast'),
    lunch=existing.lunch or (p_meal_type='lunch'),
    dinner=existing.dinner or (p_meal_type='dinner');
  insert into public.qr_attendance_scans(hostel_id,resident_id,meal_date,meal_type,scanned_by)
  values(v_record.hostel_id,v_record.resident_id,p_meal_date,p_meal_type,v_user)
  on conflict(resident_id,meal_date,meal_type) do update set scanned_by=excluded.scanned_by,scanned_at=now();
  return jsonb_build_object('resident_name',v_record.full_name,'resident_id',v_record.resident_id,'hostel_id',v_record.hostel_id,'meal_type',p_meal_type,'meal_date',p_meal_date);
end $$;
revoke all on function public.record_meal_qr_attendance(text,text,date) from public,anon;
grant execute on function public.record_meal_qr_attendance(text,text,date) to authenticated;

-- 5) Resident marketplace.
create table if not exists public.marketplace_listings (
  id uuid primary key default gen_random_uuid(),
  hostel_id uuid not null references public.hostels(id) on delete cascade,
  seller_resident_id uuid not null,
  title text not null check(length(trim(title)) between 2 and 120),
  description text not null check(length(trim(description)) between 2 and 2000),
  price numeric(12,2) not null default 0 check(price >= 0),
  item_condition text not null default 'Used',
  image_url text,
  status text not null default 'active' check(status in ('active','sold','withdrawn','hidden')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint marketplace_resident_hostel_fk foreign key(seller_resident_id,hostel_id)
    references public.residents(id,hostel_id) on delete cascade
);
create index if not exists marketplace_hostel_status_created_idx on public.marketplace_listings(hostel_id,status,created_at desc);
alter table public.marketplace_listings enable row level security;
grant select,insert,update,delete on public.marketplace_listings to authenticated;
drop policy if exists "members read marketplace listings" on public.marketplace_listings;
create policy "members read marketplace listings" on public.marketplace_listings for select to authenticated
using(private.is_hostel_member(hostel_id) and (status='active' or exists(select 1 from public.residents r where r.id=seller_resident_id and r.user_id=(select auth.uid())) or private.has_hostel_role(hostel_id,array['owner'::public.member_role,'manager'::public.member_role])));
drop policy if exists "residents create own marketplace listings" on public.marketplace_listings;
create policy "residents create own marketplace listings" on public.marketplace_listings for insert to authenticated
with check(private.is_hostel_member(hostel_id) and exists(select 1 from public.residents r where r.id=seller_resident_id and r.hostel_id=marketplace_listings.hostel_id and r.user_id=(select auth.uid())));
drop policy if exists "seller or manager updates marketplace listings" on public.marketplace_listings;
create policy "seller or manager updates marketplace listings" on public.marketplace_listings for update to authenticated
using(exists(select 1 from public.residents r where r.id=seller_resident_id and r.hostel_id=marketplace_listings.hostel_id and r.user_id=(select auth.uid())) or private.has_hostel_role(hostel_id,array['owner'::public.member_role,'manager'::public.member_role]))
with check(exists(select 1 from public.residents r where r.id=seller_resident_id and r.hostel_id=marketplace_listings.hostel_id and r.user_id=(select auth.uid())) or private.has_hostel_role(hostel_id,array['owner'::public.member_role,'manager'::public.member_role]));

-- 6) Maintenance requests.
create table if not exists public.maintenance_requests (
  id uuid primary key default gen_random_uuid(),
  hostel_id uuid not null references public.hostels(id) on delete cascade,
  resident_id uuid not null,
  created_by uuid not null references auth.users(id),
  title text not null check(length(trim(title)) between 2 and 160),
  category text not null default 'Other',
  location text,
  description text not null check(length(trim(description)) between 2 and 3000),
  photo_url text,
  status text not null default 'open' check(status in ('open','in_progress','resolved','closed')),
  priority text not null default 'normal' check(priority in ('low','normal','high','urgent')),
  assigned_to uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint maintenance_resident_hostel_fk foreign key(resident_id,hostel_id)
    references public.residents(id,hostel_id) on delete cascade
);
create index if not exists maintenance_hostel_status_created_idx on public.maintenance_requests(hostel_id,status,created_at desc);
alter table public.maintenance_requests enable row level security;
grant select,insert,update on public.maintenance_requests to authenticated;
drop policy if exists "resident reads own maintenance or managers read all" on public.maintenance_requests;
create policy "resident reads own maintenance or managers read all" on public.maintenance_requests for select to authenticated
using(private.has_hostel_role(hostel_id,array['owner'::public.member_role,'manager'::public.member_role,'accountant'::public.member_role])
 or exists(select 1 from public.residents r where r.id=resident_id and r.hostel_id=maintenance_requests.hostel_id and r.user_id=(select auth.uid())));
drop policy if exists "residents create own maintenance requests" on public.maintenance_requests;
create policy "residents create own maintenance requests" on public.maintenance_requests for insert to authenticated
with check(created_by=(select auth.uid()) and exists(select 1 from public.residents r where r.id=resident_id and r.hostel_id=maintenance_requests.hostel_id and r.user_id=(select auth.uid())));
drop policy if exists "managers update maintenance requests" on public.maintenance_requests;
create policy "managers update maintenance requests" on public.maintenance_requests for update to authenticated
using(private.has_hostel_role(hostel_id,array['owner'::public.member_role,'manager'::public.member_role]))
with check(private.has_hostel_role(hostel_id,array['owner'::public.member_role,'manager'::public.member_role]));

-- 7) Emergency fund ledger. Withdrawals are entries, not bank transfers.
create table if not exists public.emergency_fund_entries (
  id uuid primary key default gen_random_uuid(),
  hostel_id uuid not null references public.hostels(id) on delete cascade,
  entry_type text not null check(entry_type in ('contribution','withdrawal')),
  approval_status text not null default 'approved' check(approval_status in ('pending','approved','rejected')),
  amount numeric(12,2) not null check(amount > 0),
  description text not null check(length(trim(description)) between 2 and 500),
  entry_date date not null default current_date,
  resident_id uuid,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  constraint emergency_fund_resident_hostel_fk foreign key(resident_id,hostel_id)
    references public.residents(id,hostel_id) on delete set null (resident_id)
);
create index if not exists emergency_fund_hostel_date_idx on public.emergency_fund_entries(hostel_id,entry_date desc);
alter table public.emergency_fund_entries enable row level security;
grant select,insert,update,delete on public.emergency_fund_entries to authenticated;
drop policy if exists "members read emergency fund ledger" on public.emergency_fund_entries;
create policy "members read emergency fund ledger" on public.emergency_fund_entries for select to authenticated
using(private.is_hostel_member(hostel_id));
drop policy if exists "finance roles manage emergency fund" on public.emergency_fund_entries;
drop policy if exists "finance roles add emergency fund entries" on public.emergency_fund_entries;
drop policy if exists "owners and managers review withdrawals" on public.emergency_fund_entries;
drop policy if exists "owners and managers delete emergency fund entries" on public.emergency_fund_entries;
create policy "finance roles add emergency fund entries" on public.emergency_fund_entries for insert to authenticated
with check(private.has_hostel_role(hostel_id,array['owner'::public.member_role,'manager'::public.member_role,'accountant'::public.member_role])
  and (entry_type='contribution' or approval_status='pending'));
create policy "owners and managers review withdrawals" on public.emergency_fund_entries for update to authenticated
using(private.has_hostel_role(hostel_id,array['owner'::public.member_role,'manager'::public.member_role]))
with check(private.has_hostel_role(hostel_id,array['owner'::public.member_role,'manager'::public.member_role]));
create policy "owners and managers delete emergency fund entries" on public.emergency_fund_entries for delete to authenticated
using(private.has_hostel_role(hostel_id,array['owner'::public.member_role,'manager'::public.member_role]));

-- 8) Due reminder RLS.
alter table public.due_reminders enable row level security;
grant select,insert,update,delete on public.due_reminders to authenticated;
drop policy if exists "resident reads own due reminder or managers all" on public.due_reminders;
create policy "resident reads own due reminder or managers all" on public.due_reminders for select to authenticated
using(private.has_hostel_role(hostel_id,array['owner'::public.member_role,'manager'::public.member_role,'accountant'::public.member_role])
 or exists(select 1 from public.residents r where r.id=resident_id and r.hostel_id=due_reminders.hostel_id and r.user_id=(select auth.uid())));
drop policy if exists "finance roles manage due reminders" on public.due_reminders;
create policy "finance roles manage due reminders" on public.due_reminders for all to authenticated
using(private.has_hostel_role(hostel_id,array['owner'::public.member_role,'manager'::public.member_role,'accountant'::public.member_role]))
with check(private.has_hostel_role(hostel_id,array['owner'::public.member_role,'manager'::public.member_role,'accountant'::public.member_role]));

-- Keep updated_at accurate on editable smart-feature records.
create or replace function private.set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at=now(); return new; end $$;
drop trigger if exists due_reminders_updated_at on public.due_reminders;
create trigger due_reminders_updated_at before update on public.due_reminders for each row execute function private.set_updated_at();
drop trigger if exists marketplace_updated_at on public.marketplace_listings;
create trigger marketplace_updated_at before update on public.marketplace_listings for each row execute function private.set_updated_at();
drop trigger if exists maintenance_updated_at on public.maintenance_requests;
create trigger maintenance_updated_at before update on public.maintenance_requests for each row execute function private.set_updated_at();

-- Track QR and smart feature writes in the existing audit log where possible.
create or replace function private.audit_smart_feature_change() returns trigger language plpgsql security definer set search_path=public,private as $$
declare v_hostel uuid; v_id uuid; v_action text;
begin
  if tg_op='DELETE' then v_hostel:=old.hostel_id; v_id:=old.id; v_action:='delete';
  elsif tg_op='UPDATE' then v_hostel:=new.hostel_id; v_id:=new.id; v_action:='update';
  else v_hostel:=new.hostel_id; v_id:=new.id; v_action:='insert'; end if;
  insert into public.audit_logs(hostel_id,actor_id,action,entity_type,entity_id,details)
  values(v_hostel,auth.uid(),v_action,tg_table_name,v_id,jsonb_build_object('source','smart_features'));
  if tg_op='DELETE' then return old; end if; return new;
end $$;
do $$ declare t text; begin
 foreach t in array array['due_reminders','resident_wallet_entries','marketplace_listings','maintenance_requests','emergency_fund_entries','qr_attendance_scans'] loop
   execute format('drop trigger if exists audit_smart_feature on public.%I',t);
   execute format('create trigger audit_smart_feature after insert or update or delete on public.%I for each row execute function private.audit_smart_feature_change()',t);
 end loop;
end $$;

comment on table public.resident_wallet_entries is 'Accounting ledger only. It is not a stored-value wallet and does not move money.';
comment on table public.emergency_fund_entries is 'Emergency fund bookkeeping ledger. Withdrawals must follow hostel approval policy.';
comment on table public.bazar_price_history is 'Historical item-unit prices derived from recorded daily bazar purchases.';
