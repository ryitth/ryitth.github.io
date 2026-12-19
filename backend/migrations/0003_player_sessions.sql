-- Server-managed application sessions for the isolated Dead Heat prototype.
-- Stores token hashes only; never persist raw access, refresh or CSRF tokens.

CREATE TABLE player_sessions (
  session_id TEXT PRIMARY KEY,
  player_id TEXT NOT NULL REFERENCES players(player_id) ON DELETE RESTRICT,
  client_type TEXT NOT NULL CHECK (
    client_type IN ('web', 'telegram', 'pwa', 'native')
  ),
  auth_provider TEXT NOT NULL CHECK (
    length(auth_provider) BETWEEN 2 AND 32
    AND auth_provider GLOB '[a-z]*'
    AND auth_provider NOT GLOB '*[^a-z0-9_-]*'
  ),
  created_at INTEGER NOT NULL,
  last_refreshed_at INTEGER NOT NULL,
  idle_expires_at INTEGER NOT NULL,
  absolute_expires_at INTEGER NOT NULL,
  access_token_hash TEXT NOT NULL UNIQUE CHECK (
    length(access_token_hash) = 64
    AND access_token_hash NOT GLOB '*[^0-9a-f]*'
  ),
  access_expires_at INTEGER NOT NULL,
  refresh_token_hash TEXT NOT NULL UNIQUE CHECK (
    length(refresh_token_hash) = 64
    AND refresh_token_hash NOT GLOB '*[^0-9a-f]*'
  ),
  previous_refresh_token_hash TEXT CHECK (
    previous_refresh_token_hash IS NULL
    OR (
      length(previous_refresh_token_hash) = 64
      AND previous_refresh_token_hash NOT GLOB '*[^0-9a-f]*'
      AND previous_refresh_token_hash <> refresh_token_hash
    )
  ),
  generation INTEGER NOT NULL DEFAULT 0 CHECK (generation >= 0),
  csrf_token_hash TEXT CHECK (
    csrf_token_hash IS NULL
    OR (
      length(csrf_token_hash) = 64
      AND csrf_token_hash NOT GLOB '*[^0-9a-f]*'
    )
  ),
  revoked_at INTEGER,
  revoke_reason TEXT CHECK (
    revoke_reason IS NULL
    OR revoke_reason IN (
      'logout', 'logout_all', 'refresh_reuse', 'expired', 'player_inactive'
    )
  ),
  CHECK (last_refreshed_at >= created_at),
  CHECK (idle_expires_at > created_at),
  CHECK (absolute_expires_at >= idle_expires_at),
  CHECK (access_expires_at <= idle_expires_at),
  CHECK (access_expires_at <= absolute_expires_at),
  CHECK (
    (revoked_at IS NULL AND revoke_reason IS NULL)
    OR (revoked_at IS NOT NULL AND revoke_reason IS NOT NULL)
  )
);

CREATE INDEX idx_player_sessions_player
  ON player_sessions(player_id, revoked_at, created_at);

CREATE INDEX idx_player_sessions_previous_refresh
  ON player_sessions(previous_refresh_token_hash);

CREATE INDEX idx_player_sessions_idle_expiry
  ON player_sessions(idle_expires_at);

CREATE INDEX idx_player_sessions_absolute_expiry
  ON player_sessions(absolute_expires_at);
