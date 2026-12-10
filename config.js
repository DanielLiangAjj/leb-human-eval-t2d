// Supabase project settings for the rating site of the type 2 diabetes trials.
// Both values are public by design: the anon (publishable) key only lets visitors call the four
// lebt2d_ functions in supabase/schema.sql; the tables themselves stay closed to it.
// The project is shared with the other rating sites; this site uses only the lebt2d_ tables and functions.
// Leave both empty to run in local-only mode (answers stay in the browser).
// For a local preview that must never write to the database, config.local.js (git-ignored) sets LOCAL_ONLY = true.
export const SUPABASE_URL = 'https://xfpuahqpfndjgzgcgzic.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_3s-0zRRlDynusRjgNUrXCQ_JOeibpAZ';
// The second sheet (short statements another program read from the same abstracts, data/statements.json).
// false on this site: it shows the trials sheet only. true would need a data/statements.json for these trials.
export const STATEMENTS_SHEET = false;
