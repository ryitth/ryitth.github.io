-- Expand identity provider keys without changing any existing identity rows.
-- Provider names are normalized lowercase slugs; verification remains provider-specific.
-- This migration is part of the isolated D1 prototype only.

CREATE TABLE identities_new (
  identity_id TEXT PRIMARY KEY,
  player_id TEXT NOT NULL REFERENCES players(player_id) ON DELETE RESTRICT,
  provider TEXT NOT NULL CHECK (
    length(provider) BETWEEN 2 AND 32
    AND provider GLOB '[a-z]*'
    AND provider NOT GLOB '*[^a-z0-9_-]*'
  ),
  provider_subject TEXT NOT NULL,
  linked_at INTEGER NOT NULL,
  last_authenticated_at INTEGER,
  UNIQUE (provider, provider_subject),
  UNIQUE (player_id, provider)
);

INSERT INTO identities_new (
  identity_id, player_id, provider, provider_subject, linked_at, last_authenticated_at
)
SELECT
  identity_id, player_id, provider, provider_subject, linked_at, last_authenticated_at
FROM identities;

DROP TABLE identities;
ALTER TABLE identities_new RENAME TO identities;

CREATE INDEX idx_identities_player ON identities(player_id);

CREATE TABLE identity_link_codes_new (
  token_hash TEXT PRIMARY KEY,
  player_id TEXT NOT NULL REFERENCES players(player_id) ON DELETE CASCADE,
  target_provider TEXT NOT NULL CHECK (
    length(target_provider) BETWEEN 2 AND 32
    AND target_provider GLOB '[a-z]*'
    AND target_provider NOT GLOB '*[^a-z0-9_-]*'
  ),
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  consumed_at INTEGER,
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  CHECK (expires_at > created_at)
);

INSERT INTO identity_link_codes_new (
  token_hash, player_id, target_provider, created_at, expires_at, consumed_at, attempts
)
SELECT
  token_hash, player_id, target_provider, created_at, expires_at, consumed_at, attempts
FROM identity_link_codes;

DROP TABLE identity_link_codes;
ALTER TABLE identity_link_codes_new RENAME TO identity_link_codes;

CREATE INDEX idx_identity_link_expiry ON identity_link_codes(expires_at);
