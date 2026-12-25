-- Run after 0001_init.sql. Allows the new record types.
alter table public.records drop constraint records_collection_check;
alter table public.records add constraint records_collection_check check (collection in (
  'tasks','events','transactions','budgets','savings','subscriptions',
  'goals','habits','notes','shopping','wellness','focus','inbox',
  'documents','automations','runs','decisions','timebudgets',
  'contacts','shared','trips','learning','career'));
