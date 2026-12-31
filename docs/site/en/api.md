---
title: "Setting up an API key and choosing an AI model"
description: "Add credentials, select the protocol and model, then test model discovery and text generation separately to diagnose a missing reply."
---

1. Go to [Settings](https://lingfern.com/settings) → [AI assistant](https://lingfern.com/settings/assistant). Under **API keys**, choose **Add key**. Verify the provider and endpoint before entering a key in the dedicated field.
2. For OpenAI and compatible providers, choose Chat Completions or Responses from the **API** menu to match your provider. Choose **Add key** to save. Use **Fetch available models** to refresh the list.
3. Tick the models you want, then choose **Add selected models**. To add one manually, use **Enter a model ID** and choose **Add model**.
4. Under **Models by feature**, choose the sidebar model for **Writing**. Reading and listening grading can share a default or use separate models.
5. Expand **Test generation**, check the model and choose **Text reply**. If you agree to use provider credit, press **Test generation** to run the test.

## When a listed model gives no reply {#check}

Listing models and generating text are separate requests. Check that the key is enabled, the protocol and model ID match, and credit is available. Keep keys out of chats and bug reports.

To use a model provided by a separate client, [pair an external agent](doc:external-agent).

> [!TIP]
> Ordinary sync and profile ZIP files exclude keys. To move them, use **Encrypted key backup** and store the encrypted file separately from its passphrase.
