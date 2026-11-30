ALTER TABLE public.teams
ADD COLUMN participant_type text NOT NULL DEFAULT 'team'
CHECK (participant_type IN ('team', 'player'));

COMMENT ON COLUMN public.teams.participant_type IS 'Distinguishes shared three-player teams from individual player accounts.';