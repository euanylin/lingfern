-- One short-lived, explicitly addressed request per authorized MCP connection.
CREATE TABLE IF NOT EXISTS mcp_agents (
  connection_id TEXT PRIMARY KEY REFERENCES mcp_connections(id) ON DELETE CASCADE,
  catalogue TEXT NOT NULL, available_until INTEGER NOT NULL,
  job TEXT UNIQUE, state TEXT, deadline INTEGER, owner TEXT
);
CREATE TABLE IF NOT EXISTS mcp_agent_parts (
  job TEXT NOT NULL REFERENCES mcp_agents(job) ON DELETE CASCADE,
  part INTEGER NOT NULL, payload BLOB NOT NULL, PRIMARY KEY(job,part)
);
CREATE TRIGGER IF NOT EXISTS mcp_agent_disconnect AFTER UPDATE OF revoked ON mcp_connections
WHEN NEW.revoked=1 BEGIN DELETE FROM mcp_agents WHERE connection_id=NEW.id; END;
CREATE TRIGGER IF NOT EXISTS mcp_agent_clear BEFORE UPDATE OF job,state ON mcp_agents
WHEN OLD.job IS NOT NULL AND (OLD.job IS NOT NEW.job OR NEW.state='done')
BEGIN DELETE FROM mcp_agent_parts WHERE job=OLD.job; END;
