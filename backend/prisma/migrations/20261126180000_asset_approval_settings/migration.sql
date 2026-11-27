CREATE TABLE public.it_asset_approval_settings (
  branch_id UUID PRIMARY KEY REFERENCES public.branches(id),
  bu_user_id UUID NOT NULL REFERENCES auth.users(id),
  finance_user_id UUID NOT NULL REFERENCES auth.users(id),
  approval_mode VARCHAR(3) NOT NULL DEFAULT 'AND',
  revision UUID NOT NULL,
  updated_by UUID NOT NULL REFERENCES auth.users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT it_asset_approval_distinct_users CHECK (bu_user_id <> finance_user_id),
  CONSTRAINT it_asset_approval_mode_valid CHECK (approval_mode IN ('AND', 'OR'))
);
ALTER TABLE public.it_asset_approval_settings ENABLE ROW LEVEL SECURITY;
