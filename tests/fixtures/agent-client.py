"""Executed through an isolated PATH in the assistant browser tests only."""
import json
import os
from pathlib import Path
import sys
import time

codex = Path(sys.argv[0]).name == "codex"
args = sys.argv[1:]


def say(data):
    print(json.dumps(data), flush=True)


def hold_stream():
    # Metadata is complete, but a control process can remain open until stopped.
    if os.environ.get("HOLD_METADATA_STREAM"):
        time.sleep(20)


if args == ["app-server"]:
    assert codex
    for line in sys.stdin:
        msg = json.loads(line)
        if msg["method"] == "initialize":
            say({"id": msg["id"], "result": {}})
        elif msg["method"] == "model/list":
            assert msg["params"]["includeHidden"] is False
            models = [{"model": "not-visible", "hidden": True},
                      {"model": "codex-fixture", "serviceTiers": [{"id":"priority","name":"Fast","description":"Test"}],
                       "supportedReasoningEfforts": [{"reasoningEffort": level}
                          for level in ["low", "medium", "high", "xhigh", "max", "ultra"]],
                       "defaultReasoningEffort": "low"}]
            say({"id": msg["id"], "result": {"data": models}})
            hold_stream()
    sys.exit(0)

assert not any("TICKET-" in arg or "SOURCE-" in arg for arg in args)
if not codex:
    assert "--no-session-persistence" in args and "--safe-mode" in args and "--strict-mcp-config" in args
    assert args[args.index("--tools") + 1] == ""
    msg = json.loads(sys.stdin.readline())
    if msg["type"] == "control_request":
        assert msg["request"]["subtype"] == "initialize"
        say({"type": "control_response", "response": {
            "subtype": "success", "request_id": "models",
            "response": {"models": [{"resolvedModel": "claude-fixture", "supportsEffort": True,
                                    "supportedEffortLevels": ["low", "medium"]}]}}})
        hold_stream()
        sys.exit(0)
    assert "--disable-slash-commands" in args and "dontAsk" in args
    assert args[args.index("--model") + 1] == "claude-fixture"
    assert msg["message"]["role"] == "user"
    content = msg["message"]["content"]
    prompt = content[0]["text"]
else:
    assert "exec" in args and "--ephemeral" in args and "--ignore-user-config" in args
    assert {"computer_use", "image_generation", "view_image", "multi_agent", "apps", "plugins"} <= set(args)
    assert args[args.index("--sandbox") + 1] == "read-only" and "shell_tool" in args
    assert args[args.index("--model") + 1] == "codex-fixture"
    assert args[-1] == "-"
    prompt = sys.stdin.read()

data = json.loads(prompt.split("\n\n")[-1])
if data.get("context"):
    assert not any(arg.startswith(("model_reasoning_effort=", "service_tier=")) for arg in args)
    assert "--effort" not in args
    item = data["context"]["items"][0]
    if data["context"]["skill"] == "reading":
        assert codex
        assert item["answers"] == ["Wait for the Friday email."] and "inspection" in item["reference"]
        assert "safety" in data["context"]["sources"][0]["text"].lower()
    else:
        assert data["context"]["skill"] == "listening"
        assert item["answers"] == ["a book"] and data["context"]["sources"][0]["text"] == "book"
    answer = json.dumps([{"id": item["id"], "criteria": [
        {"points": 1, "reason": "Verified by isolated client."} for _ in item["criteria"]]}])
else:
    current = json.loads(data["messages"][-1]["content"])
    instruction = current["instruction"]
    if instruction == "Inspect my text":
        assert codex and 'model_reasoning_effort="ultra"' in args and 'service_tier="fast"' in args
    if instruction == "Read this image":
        assert not any(arg.startswith(("model_reasoning_effort=", "service_tier=")) for arg in args)
    if current.get("practice"):
        labels = [row["label"] for row in current["practice"]["sections"]]
        assert instruction == "点评我的回答" and "材料" not in labels and "回答" in labels
        assert current["responseMode"] == "chat only" and not current["documents"] and len(data["messages"]) == 1
        assert "SOURCE-ONLY" not in prompt
        answer = "Practice note for " + current["practice"]["skill"]
    elif instruction == "Check current options":
        assert not codex and args[args.index("--effort") + 1] == "medium"
        assert json.loads(args[args.index("--settings") + 1])["fastMode"] is False
        answer = "Claude received medium effort."
    elif instruction == "Test malformed event":
        say(None)
        sys.exit(0)
    elif instruction == "Test invalid text":
        answer = "\ud800"
    elif instruction == "Test cancellation":
        (Path.home() / "running").write_text("started")
        time.sleep(45)
        answer = "Late completion."
    elif instruction == "Test access failure":
        sys.exit(3)
    elif instruction == "Read this image":
        if codex:
            assert Path(args[args.index("--image") + 1]).read_bytes().startswith(b"\x89PNG")
        else:
            assert content[1]["source"]["media_type"] == "image/png"
        answer = "Received PNG."
    elif instruction == "Inspect my text":
        assert "SOURCE-" in prompt
        answer = "Codex read the document." if codex else "Claude read the document."
    else:
        raise ValueError("Unexpected instruction")

if codex:
    Path(args[args.index("--output-last-message") + 1]).write_text(answer, encoding="utf-8")
else:
    say({"type": "result", "is_error": False, "result": answer})
