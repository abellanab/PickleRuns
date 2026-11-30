-- Minimal stand-ins for the Supabase-managed objects that db/baseline/schema.sql and the
-- migrations reference. Applied to the throwaway test database before the baseline; never
-- run it anywhere else.

CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;

CREATE SCHEMA auth;

-- Only the columns the app and public.handle_new_user() read.
CREATE TABLE auth.users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text,
  raw_user_meta_data jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE FUNCTION auth.uid() RETURNS uuid
  LANGUAGE sql STABLE
  AS $$ SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid $$;

-- Supabase grants these by default; without them the RLS tests would see "permission
-- denied" instead of exercising the policies.
GRANT USAGE ON SCHEMA public, auth TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION auth.uid() TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;

-- Captures what broadcast_run_change() sends instead of talking to Supabase Realtime.
CREATE TABLE public.test_realtime_log (
  id bigserial PRIMARY KEY,
  topic text NOT NULL,
  event text NOT NULL,
  payload jsonb NOT NULL,
  private boolean NOT NULL
);

CREATE SCHEMA realtime;

-- Setting test.realtime_send_fails = 'on' makes the stub raise, to prove the trigger
-- swallows Realtime outages instead of failing the write.
CREATE FUNCTION realtime.send(payload jsonb, event text, topic text, private boolean DEFAULT true)
  RETURNS void
  LANGUAGE plpgsql
  AS $$
  BEGIN
    IF current_setting('test.realtime_send_fails', true) = 'on' THEN
      RAISE EXCEPTION 'realtime.send stub failure';
    END IF;
    INSERT INTO public.test_realtime_log (topic, event, payload, private)
    VALUES (topic, event, payload, private);
  END;
  $$;

-- The baseline's realtime-publication section only acts when this publication exists.
CREATE PUBLICATION supabase_realtime;
