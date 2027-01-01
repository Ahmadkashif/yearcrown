-- A link that shows one record to someone without an account. Only a hash of the token is kept.
create table share (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  kind text not null,
  record_id text not null,
  version integer not null default 1,
  token_hash text not null unique,
  expires_at text not null,
  off_at text,
  opened_at text,
  created_by text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  unique (workspace_id, kind, record_id)
);
