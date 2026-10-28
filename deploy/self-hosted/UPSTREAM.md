Supabase Docker configuration adapted from self-hosted/v0.8.3, commit bc27d2661edd09a5d0b8d76ce33da6d4071a756e.
Source: https://github.com/supabase/supabase/tree/bc27d2661edd09a5d0b8d76ce33da6d4071a756e/docker
License: Apache-2.0; see LICENSE.supabase.
Changes: only database/auth/REST/realtime/storage/functions/gateway retained; pinned image digests, bounded resources, named data volumes, no database port publication, application Edge Functions and isolated staging network.
