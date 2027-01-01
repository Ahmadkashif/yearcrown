-- How the practice works. One row for each workspace.
create table practice (
  id text primary key,
  workspace_id text not null unique references organization(id) on delete cascade,
  phone text not null default '',
  sitting integer not null default 120,
  pace integer not null default 7,
  -- What a year of waiting must save, in cents, before it is suggested.
  worth integer not null default 20000,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
-- People who may approve a plan. An owner names them.
create table dentist (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  user_id text not null,
  name text not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  unique (workspace_id, user_id)
);
-- The practice's own treatments and fees.
create table treatment (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  name text not null,
  code text not null default '',
  cls text not null check (cls in ('A','B','C','N')),
  fee integer not null,
  minutes integer not null,
  second integer not null default 0,
  gap_low integer not null default 0,
  gap_high integer not null default 0,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index treatment_workspace on treatment (workspace_id, name);
-- A dental benefit plan, entered once and used for many patients.
create table benefit (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  name text not null,
  rules text not null,
  source text not null default '',
  checked_on text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index benefit_workspace on benefit (workspace_id, name);
-- One patient's treatment. The rules are copied in, so a later change to the benefit plan doesn't change an approved one.
create table chart (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  label text not null,
  benefit_id text,
  benefit_name text not null,
  rules text not null,
  standing text not null,
  items text not null default '[]',
  from_day text not null,
  as_of text not null,
  note text not null default '',
  message text not null default '',
  way text not null default 'auto' check (way in ('auto','soon','hand','best','near','own')),
  chosen text,
  state text not null default 'draft' check (state in ('draft','approved','accepted','closed')),
  approved_by text,
  approved_at text,
  frozen text,
  code_hash text,
  code_tries integer not null default 0,
  answer text,
  question text,
  answered_at text,
  -- When a dentist first approved it. Stays after a change: from then on only an owner can delete the plan.
  finished_at text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index chart_workspace on chart (workspace_id, updated_at);
-- Every approval of a plan. Triggers write it, so what a dentist approved and a patient answered stays when the plan changes.
create table approval (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  chart_id text not null references chart(id) on delete cascade,
  sheet text not null,
  approved_by text not null,
  approved_at text not null,
  answer text,
  question text,
  answered_at text,
  last text,
  ended_at text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index approval_chart on approval (workspace_id, chart_id, approved_at);
create trigger chart_approved after update of frozen on chart when old.frozen is null and new.frozen is not null
begin
  update chart set finished_at = coalesce(finished_at, new.approved_at) where id = new.id;
  insert into approval (id, workspace_id, chart_id, sheet, approved_by, approved_at, answer, question, answered_at)
    values (lower(hex(randomblob(16))), new.workspace_id, new.id, new.frozen, new.approved_by, new.approved_at, new.answer, new.question, new.answered_at);
end;
create trigger chart_answered after update of answer, question, answered_at on chart when old.frozen is not null and new.frozen is not null
begin
  update approval set answer = new.answer, question = new.question, answered_at = new.answered_at where chart_id = new.id and ended_at is null;
end;
create trigger chart_changed after update of frozen on chart when old.frozen is not null and new.frozen is null
begin
  update approval set last = old.frozen, ended_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') where chart_id = new.id and ended_at is null;
end;
