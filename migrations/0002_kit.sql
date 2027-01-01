-- One row beside each "organization" (we call it a workspace).
create table workspace (
  id text primary key references organization(id) on delete cascade,
  sample integer not null default 0,
  plan text not null default 'trial',
  trial_ends_at text not null,
  stripe_customer text unique,
  stripe_subscription text unique,
  stripe_status text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

create table file (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  name text not null,
  type text not null,
  bytes integer not null,
  sha256 text not null,
  created_by text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index file_workspace on file (workspace_id, created_at);

-- Who changed what. Names are copied so the record still reads well after someone leaves.
create table audit (
  id integer primary key autoincrement,
  workspace_id text not null references organization(id) on delete cascade,
  user_id text,
  user_name text not null,
  action text not null,
  subject text,
  before text,
  after text,
  at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index audit_workspace on audit (workspace_id, id);

create table outbox (
  id integer primary key autoincrement,
  to_address text not null,
  subject text not null,
  body text not null,
  status text not null check (status in ('saved', 'sent', 'failed')),
  error text,
  at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

create table hit (key text primary key, count integer not null, resets_at integer not null);
create table stripe_event (id text primary key, at text not null default (datetime('now')));
