-- The workspace's own time zone, such as America/Chicago. Empty when nobody has told us.
alter table workspace add column zone text;
