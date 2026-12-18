ALTER TABLE public.integrations
  DROP CONSTRAINT IF EXISTS integrations_provider_check;

ALTER TABLE public.integrations
  ADD CONSTRAINT integrations_provider_check
    CHECK (provider IN ('gmail', 'google_sheets', 'slack', 'custom_rest', 'discord', 'telegram', 'github'));
