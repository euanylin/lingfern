---
title: "Pairing an external AI agent with Lingfern"
description: "Create a short-lived invitation, match the connection code in the original tab and send a harmless example to verify that tasks and replies arrive."
---

1. Open [AI assistant](https://lingfern.com/settings/assistant) → **MCP server** → **External agent**. Use **Copy setup prompt** on the site or local preview you intend to use.
2. Within five minutes, send the full invitation privately to a trusted agent session. The client needs server-side access to the address shown on the page and must keep listening for tasks.
3. After pairing, Lingfern automatically selects the agent and an available model. Check the connection code in the original tab before sending a request. You can switch agents or models in the sidebar.
4. In **Models by feature**, expand **Test generation**. Select the paired agent’s model and **Text reply**. Press **Test generation** to send a test code without your documents, attachments or chat history. The test may use your quota. Check the result before sharing your own material.

If you start pairing in the assistant sidebar, you return to your draft when the client registers its models. You decide when to send it. If Lingfern cannot identify the intended agent, select it by its connection code.

## Expired invitations and missing tasks {#check}

If the invitation has expired, copy a new one. A new invitation replaces only the unused invitation for the same profile in the same tab. If you have already authorized the client, check that it has registered at least one available model.

Confirm the client is still waiting for tasks and can reach the displayed address. A remote client usually cannot reach a preview on your computer.

If the copied prompt has no ticket, connect through a native MCP client with OAuth. The reference template contains no invitation. OAuth gives the agent no pairing code. Check the authorized client and model in Lingfern before sending a request.

To give a client access to saved practice, review [MCP permissions and snapshot sharing](doc:mcp-clients).

> [!TIP]
> Treat the invitation as a temporary credential. Pairing lets the client handle tasks you send. Access to saved practice snapshots requires separate permission and explicit sharing.
