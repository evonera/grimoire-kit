# grimoire-story-tools (power)

Authored to the Kiro powers format (`plugin.json`, `mcp.json`, `skills/`). See https://kiro.dev/docs/powers/create/.

Not yet installed or used inside Kiro. To try it: Powers panel, Add Custom Power, Import power from a folder, pick this folder.

The MCP server needs the repo checked out. Set `GRIMOIRE_REPO` to its absolute path, and approve that variable in Kiro's "Mcp Approved Env Vars" setting. The docs show `${VAR}` expansion in `env` values; whether it also expands in `args` is not confirmed, so this is an owner to-do.
The skill copy here can drift from `.kiro/skills/write-story-node/`; edit that one first.
