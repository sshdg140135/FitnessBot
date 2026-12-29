-- F-0002 only. Do not execute before user approval and a fresh table-name check.
-- Statements are individually committed by Makers managed SQL; no file-wide transaction.
CREATE TABLE public.fitnessbot_deployment_probe (
    id uuid PRIMARY KEY,
    marker text NOT NULL CHECK (marker = 'fitnessbot-cloud-validation'),
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE public.fitnessbot_deployment_probe ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.fitnessbot_deployment_probe FROM PUBLIC;
REVOKE ALL ON TABLE public.fitnessbot_deployment_probe FROM anon, authenticated;
COMMENT ON TABLE public.fitnessbot_deployment_probe IS 'F-0002 synthetic deployment validation only';
