"""Optional foreground runner for an agent that already has its own CLI.

No installation, persistent server, browser control, API key or project access.
Only the two listed executables are invoked. Task contents never enter argv.
"""
import argparse
import base64
from contextlib import contextmanager
import json
import os
from pathlib import Path
import re
import signal
import subprocess as sp
import sys
import tempfile
import threading
import time
from urllib.request import build_opener, HTTPRedirectHandler, ProxyHandler, Request
from uuid import UUID


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


class Connection:
    def __init__(self, preview, agent, ticket, models):
        self.site = "http://127.0.0.1:8787" if preview else "https://lingfern.com"
        self.network = build_opener(ProxyHandler({}), NoRedirect())
        self.sequence = 0
        client = {"codex": "Codex", "claude_code": "Claude Code"}[agent]
        reply = self.post("/api/ai/agents/pair", {"action": "claim", "ticket": str(UUID(ticket)),
                                                   "client": client, "models": models})
        self.token = reply["token"]
        self.name = reply["name"]
        if not re.fullmatch(re.escape(client) + r" · [0-9a-f]{8}", self.name):
            raise ValueError()
        if reply.get("registered") is not True or sorted(reply.get("tools", [])) != ["agent_next", "agent_reply"]:
            raise ValueError()

    def post(self, path, body, extra=None):
        headers = {"Content-Type": "application/json", **(extra or {})}
        data = json.dumps(body, ensure_ascii=False, separators=(",", ":")).encode()
        with self.network.open(Request(self.site + path, data, headers), timeout=28) as response:
            if response.headers.get_content_type() != "application/json":
                raise ValueError()
            # MCP includes both the task and a JSON-escaped text copy.
            limit = 16 * 1024 * 1024 if path == "/mcp" else 15_000_000
            raw = response.read(limit + 1)
            if len(raw) > limit:
                raise ValueError()
            return json.loads(raw)

    def rpc(self, method, params):
        version = "2026-07-28"
        self.sequence += 1
        headers = {"Authorization": "Bearer " + self.token, "Accept": "application/json, text/event-stream",
                   "MCP-Protocol-Version": version, "Mcp-Method": method}
        if "name" in params:
            headers["Mcp-Name"] = params["name"]
        params["_meta"] = {"io.modelcontextprotocol/protocolVersion": version,
                           "io.modelcontextprotocol/clientCapabilities": {}}
        reply = self.post("/mcp", {"jsonrpc": "2.0", "method": method,
                          "id": self.sequence, "params": params}, headers)
        if reply.get("id") != self.sequence or "error" in reply or reply["result"].get("isError"):
            raise ValueError()
        return reply["result"]

    def call(self, name, **arguments):
        return self.rpc("tools/call", {"name": name, "arguments": arguments})["structuredContent"]

    def active(self, job):
        return self.call("agent_next", check=job)["active"] is True


def stop_client(p, graceful=False):
    # A child may hold stdout after the launcher exits. Reserve its PID until the group stops.
    if p.returncode is not None:
        return
    try:
        if os.name == "posix":
            if graceful:
                os.killpg(p.pid, signal.SIGTERM)
                time.sleep(0.2)
            os.killpg(p.pid, signal.SIGKILL)
        else:
            p.kill()
    except ProcessLookupError:
        pass
    except PermissionError:
        # macOS may report EPERM when the group contains only an exited launcher.
        if p.poll() is None:
            raise
    p.wait()


@contextmanager
def client_process(args, cwd, *, graceful=False, **options):
    with sp.Popen(args, cwd=cwd, stdin=sp.PIPE, stderr=sp.DEVNULL,
                  start_new_session=os.name == "posix", **options) as p:
        try:
            yield p
        finally:
            stop_client(p, graceful)


@contextmanager
def metadata_process(args, cwd, timeout):
    with client_process(args, cwd, text=True, stdout=sp.PIPE, graceful=True) as p:
        timer = threading.Timer(timeout, stop_client, (p,))
        timer.start()
        try:
            yield p
        finally:
            timer.cancel()
            timer.join()


def discover(agent):
    catalogue = {}
    size = 2
    def add(mid, levels, default, fast):
        nonlocal size
        if mid == "default" or not isinstance(mid, str) or len(mid) > 100 or not re.fullmatch(
                r"[A-Za-z0-9][A-Za-z0-9_.:-]*(?:/[A-Za-z0-9][A-Za-z0-9_.:-]*)*(?:\[1m\])?", mid):
            return
        row = {"agent": agent, "model": mid}
        # Use each model's own ordered metadata. A capability flag alone gives no levels.
        choices = []
        for level in levels if isinstance(levels, list) else []:
            if isinstance(level, dict):
                if level.get("supported") is False:
                    continue
                level = level.get("reasoningEffort") or level.get("effort") or level.get("level")
            if (isinstance(level, str) and re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_.-]{0,39}", level)
                    and level not in choices):
                choices.append(level)
        levels = choices[:32]
        if levels:
            row["effort"] = {"levels": levels}
            if default in levels:
                row["effort"]["defaultLevel"] = default
        if fast:
            row["fast"] = True
        if mid not in catalogue and len(catalogue) < 200:
            extra = len(json.dumps(row, separators=(",", ":"))) + int(bool(catalogue))
            if size + extra <= 48000:
                catalogue[mid] = row
                size += extra

    with tempfile.TemporaryDirectory() as cwd:
        if agent == "codex":
            with metadata_process(["codex", "app-server"], cwd, 18) as p:
                def rpc(method, params, seq=None):
                    msg = {"method": method, "params": params}
                    if seq is not None:
                        msg["id"] = seq
                    print(json.dumps(msg), file=p.stdin, flush=True)
                    if seq is not None:
                        for line in p.stdout:
                            reply = json.loads(line)
                            if reply.get("id") == seq and "method" not in reply:
                                return reply["result"]
                        raise RuntimeError("No model metadata")
                rpc("initialize", {"clientInfo":{"name":"lingfern","version":"1.0"}}, 1)
                rpc("initialized", {})
                params = {"includeHidden":False, "limit":100}
                for seq in range(2,22):
                    page = rpc("model/list", params, seq)
                    for m in page["data"]:
                        if m.get("hidden"):
                            continue
                        tiers = m.get("serviceTiers") or m.get("additionalSpeedTiers") or []
                        fast = any((t.get("id") if isinstance(t, dict) else t) in ("fast", "priority")
                                   for t in tiers if not isinstance(t, dict) or t.get("supported") is not False)
                        add(m["model"], m.get("supportedReasoningEfforts"), m.get("defaultReasoningEffort"), fast)
                    if not page.get("nextCursor") or len(catalogue) >= 200:
                        break
                    params["cursor"] = page["nextCursor"]
        elif agent == "claude_code":
            init = {"type":"control_request","request_id":"models","request":{"subtype":"initialize"}}
            args = ["claude","-p","--safe-mode","--no-session-persistence","--tools","",
                    "--strict-mcp-config","--input-format","stream-json","--output-format","stream-json","--verbose"]
            with metadata_process(args, cwd, 15) as p:
                print(json.dumps(init), file=p.stdin, flush=True)
                p.stdin.close()
                for line in p.stdout:
                    event = json.loads(line)
                    r = event.get("response") or {}
                    if event.get("type")!="control_response" or r.get("request_id")!="models" or r.get("subtype")!="success":
                        continue
                    for m in r["response"]["models"]:
                        add(m.get("resolvedModel") or m.get("value"),
                            m.get("supportedEffortLevels") if m.get("supportsEffort") is not False else [],
                            m.get("defaultEffortLevel"), m.get("supportsFastMode") is True)
                    break
    return list(catalogue.values())


def validate(task, models):
    row = next(m for m in models if m["model"] == task["model"] and m["agent"] == task["agent"])
    if task.get("fast") and not row.get("fast"):
        raise ValueError()
    if "effort" in task and task["effort"] not in row.get("effort", {}).get("levels", []):
        raise ValueError()
    if not task["prompt"] or len(task["prompt"]) > 2000000 or len(task["images"]) > 5:
        raise ValueError()
    for image in task["images"]:
        if image["mime"] not in ("image/png", "image/jpeg", "image/webp") or len(image["data"]) > 4000000:
            raise ValueError()
        base64.b64decode(image["data"], validate=True)


def invocation(task, cwd):
    model, fast = task["model"], task.get("fast", False)
    if task["agent"] == "codex":
        args = ["codex", "exec", "--ephemeral", "--ignore-user-config", "--skip-git-repo-check",
                "--sandbox", "read-only", "-c", 'web_search="disabled"', "--model", model,
                "--output-last-message", str(cwd / "answer.txt")]
        for feature in ("shell_tool", "unified_exec", "apps", "hooks", "computer_use", "view_image",
                        "image_generation", "multi_agent", "multi_agent_v2", "memories", "plugins"):
            args += ["--disable", feature]
        if "effort" in task:
            args += ["-c", "model_reasoning_effort=" + json.dumps(task["effort"])]
        if fast:
            args += ["-c", 'service_tier="fast"']
        for i, image in enumerate(task["images"]):
            path = cwd / (str(i) + "." + image["mime"].split("/")[1])
            path.write_bytes(base64.b64decode(image["data"], validate=True))
            args += ["--image", str(path)]
        return args + ["-"], task["prompt"].encode()
    args = ["claude", "-p", "--safe-mode", "--no-session-persistence", "--tools", "",
            "--strict-mcp-config", "--disable-slash-commands", "--permission-mode", "dontAsk",
            "--input-format", "stream-json", "--output-format", "stream-json", "--verbose",
            "--model", model, "--settings", json.dumps({"fastMode": fast})]
    if "effort" in task:
        args += ["--effort", task["effort"]]
    content = [{"type": "text", "text": task["prompt"]}]
    for image in task["images"]:
        content.append({"type": "image", "source": {"type": "base64", "media_type": image["mime"],
                                                     "data": image["data"]}})
    message = {"type": "user", "message": {"role": "user", "content": content}}
    return args, (json.dumps(message) + "\n").encode()


def generate(connection, task, models, expires):
    validate(task, models)
    deadline = min(time.monotonic() + 255, expires)
    with tempfile.TemporaryDirectory() as directory:
        cwd = Path(directory)
        args, data = invocation(task, cwd)
        with client_process(args, cwd, stdout=sp.PIPE if task["agent"] == "claude_code" else sp.DEVNULL) as process:
            while True:
                remaining = deadline - time.monotonic()
                if remaining <= 0:
                    return ""
                try:
                    output, _ = process.communicate(input=data, timeout=min(2, remaining))
                    break
                except sp.TimeoutExpired:
                    data = None
                    if time.monotonic() >= deadline or not connection.active(task["job"]):
                        return ""
            if process.returncode:
                return ""
            if task["agent"] == "codex":
                result = cwd / "answer.txt"
                if result.is_symlink() or result.stat().st_size > 4000000:
                    return ""
                return result.read_text(encoding="utf-8")
            for line in output.splitlines():
                event = json.loads(line)
                if not isinstance(event, dict):
                    return ""
                if event.get("type") == "result" and event.get("is_error") is False:
                    return event["result"]
            return ""


def serve(link, models):
    expires = time.monotonic() + 3500
    idle = time.monotonic()
    try:
        print(f"Ready: {link.name} ({len(models)} models). Check the connection code in Lingfern before sending a request.", flush=True)
        while time.monotonic() < expires and time.monotonic() - idle < 900:
            task = link.call("agent_next", wait=True)
            job = task["job"]
            if job and link.active(job):
                try:
                    text = generate(link, task, models, expires)
                    # The browser limits each reply to one million UTF-16 code units.
                    if not isinstance(text, str) or len(text) > 1_000_000 or len(text.encode("utf-16-le")) > 2_000_000:
                        text = ""
                except (ValueError, KeyError, TypeError, StopIteration, OSError, RecursionError):
                    text = ""
                if link.active(job):
                    reply = {k: task[k] for k in ("job", "agent", "model", "effort", "fast") if k in task}
                    if link.call("agent_reply", **reply, text=text).get("accepted") is not True:
                        raise ValueError()
                    print("Delivered." if text else "Model failed. Check client access and options.", flush=True)
                else:
                    print("Cancelled.", flush=True)
                idle = time.monotonic()
    finally:
        link.call("agent_next", stop=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("agent", choices=["codex", "claude_code"])
    parser.add_argument("--preview", action="store_true", help="Only for the loopback preview")
    parser.add_argument("--models-only", action="store_true", help="Read CLI metadata without connecting")
    args = parser.parse_args()
    for key in ("OPENAI_API_KEY", "ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "CODEX_API_KEY"):
        os.environ.pop(key, None)
    models = discover(args.agent)
    if not models:
        sys.exit("No models reported. Check the matching client and its sign-in.")
    if args.models_only:
        print(json.dumps({"models": models}))
        return
    ticket = sys.stdin.readline(80).strip()
    serve(Connection(args.preview, args.agent, ticket, models), models)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        sys.exit("Stopped.")
    except FileNotFoundError:
        sys.exit("No matching CLI in this agent environment.")
    except Exception:
        sys.exit("Session unavailable. Check the CLI, site and invitation, then copy a fresh prompt.")
