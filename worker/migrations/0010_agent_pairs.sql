-- Short-lived website requests have no access to accounts or shared contexts.
CREATE TABLE IF NOT EXISTS mcp_agent_pairs (
  connection_id TEXT PRIMARY KEY, browser TEXT NOT NULL, bucket TEXT NOT NULL,
  ticket TEXT UNIQUE, proof TEXT UNIQUE, name TEXT, expires_at INTEGER NOT NULL,
  catalogue TEXT, available_until INTEGER NOT NULL DEFAULT 0,
  job TEXT UNIQUE, state TEXT, deadline INTEGER, owner TEXT,
  sends INTEGER NOT NULL DEFAULT 0
);
-- statement
CREATE INDEX IF NOT EXISTS mcp_agent_pairs_browser ON mcp_agent_pairs(browser);
-- statement
CREATE INDEX IF NOT EXISTS mcp_agent_pairs_bucket ON mcp_agent_pairs(bucket);
-- statement
CREATE INDEX IF NOT EXISTS mcp_agent_pairs_expiry ON mcp_agent_pairs(expires_at);
-- statement
CREATE TABLE IF NOT EXISTS mcp_agent_pair_parts (
  job TEXT NOT NULL REFERENCES mcp_agent_pairs(job) ON DELETE CASCADE,
  part INTEGER NOT NULL, payload BLOB NOT NULL, PRIMARY KEY(job,part)
);
-- statement
CREATE TRIGGER IF NOT EXISTS mcp_agent_pair_clear BEFORE UPDATE OF job,state ON mcp_agent_pairs
WHEN OLD.job IS NOT NULL AND (OLD.job IS NOT NEW.job OR NEW.state='done')
BEGIN DELETE FROM mcp_agent_pair_parts WHERE job=OLD.job; END;
