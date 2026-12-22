# Defense feed SSE bridge

`serve.mjs` reads newline-delimited records from stdin and serves them as Server-Sent Events on `GET /events`. It uses only Node 24 built-ins and has no dependencies.

## Command line

```bash
node examples/defense-feed/serve.mjs \
  [--port 8787] \
  [--host 127.0.0.1] \
  [--origin <origin>]... \
  [--label <stream>] \
  [--replay 200] \
  [--token <secret>]
```

- `--port`: TCP port to listen on (default `8787`).
- `--host`: Bind address (default `127.0.0.1`). Any non-loopback address prints a warning and requires `--token`.
- `--origin`: Allowed `Origin` header. Replaces the defaults (`http://localhost:5178` and `http://127.0.0.1:5178`) and can be repeated. The hosted showcase at `https://medalink.github.io` needs `--origin https://medalink.github.io`.
- `--label`: Stream name added to JSON objects that lack a `stream` key. Non-JSON lines are wrapped as `{"type":"event","stream":"<label>","title":"<line>"}`.
- `--replay`: Number of recent lines kept in memory for newly connected clients (default `200`, `0` disables, maximum `10000`).
- `--token`: Shared secret required as `?token=<secret>` on `/events` and `/health`. It travels unencrypted over plain HTTP, so put the bridge behind TLS on any network.

`GET /health` returns `{ "clients", "lines", "dropped", "uptimeSeconds" }`. Lines over 64 KB are dropped and counted. Up to 16 concurrent clients are allowed; the 17th receives `503`. When stdin closes, the server keeps serving the replay buffer until `SIGINT` or `SIGTERM`. Each frame carries an `id:` line that stays the same on replay so a reconnecting board does not show replayed lines twice.

## Recipes

Systemd journal:

```bash
journalctl -f -o json | node examples/defense-feed/serve.mjs --label auth
```

Suricata EVE JSON:

```bash
tail -F /var/log/suricata/eve.json | node examples/defense-feed/serve.mjs --label suricata
```

Wazuh alerts:

```bash
tail -F /var/ossec/logs/alerts/alerts.json | node examples/defense-feed/serve.mjs --label wazuh
```

Windows Security events (PowerShell):

```powershell
& {
  $last = Get-Date
  while ($true) {
    Get-WinEvent -FilterHashtable @{ LogName = 'Security'; StartTime = $last } -ErrorAction SilentlyContinue |
      Sort-Object TimeCreated |
      ForEach-Object {
        $last = $_.TimeCreated.AddMilliseconds(1)
        @{
          type     = 'event'
          stream   = 'windows-security'
          subject  = $_.MachineName
          title    = "Event $($_.Id): $($_.ProviderName)"
          severity = 'info'
        } | ConvertTo-Json -Compress
      }
    Start-Sleep -Seconds 2
  }
} | node examples/defense-feed/serve.mjs --label windows-security
```

## Record types

The board normalizes incoming lines itself. These six JSON shapes map directly to its views:

```json
{ "type":"event",  "stream":"firewall", "severity":"high", "subject":"web-1", "title":"Blocked SSH from 203.0.113.9", "status":"blocked" }
{ "type":"metric", "stream":"firewall", "name":"Drops per second", "value":42, "unit":"/s" }
{ "type":"check",  "id":"web-1:ssh-keys-only", "group":"web-1", "label":"SSH keys only", "state":"pass" }
{ "type":"node",   "id":"web-1", "label":"web-1", "kind":"host", "zone":"lan" }
{ "type":"link",   "from":"web-1", "to":"edge-fw" }
{ "type":"doc",    "stream":"nftables", "title":"nftables ruleset", "text":"table inet filter { }" }
```

- `severity`: `info | low | medium | high | critical`
- `state` (check): `pass | fail | warn | pending | unknown`
- `kind` (node): `host | network | sensor | service | external`

Any other JSON object or plain text line is treated as an `event`. A feed that resends events, such as a polled endpoint returning its current list, should give each event a stable `id`, because events without one are shown each time they arrive. `from` and `to` on an event draw its path on the map, and untyped records take them from `src_ip` and `dest_ip`. A public address counts as external (not private, loopback, link-local, carrier-grade NAT, multicast, unspecified or broadcast), which is what makes a flow count as in or out.

## Connect in the board

Open the Defense feed board, choose **Connect a source**, select transport **SSE**, and enter `http://127.0.0.1:8787/events` (append `?token=<secret>` if you started the bridge with `--token`).

## Security defaults

- **Loopback bind (`127.0.0.1`)**: Keeps telemetry off the local network by default. Binding a non-loopback address prints a warning and refuses to start without `--token`.
- **Origin allow-list (never `*`)**: Blocks arbitrary web pages from reading your feed. Requests with no `Origin` header (such as `curl`) are served; responses always include `Vary: Origin`.
- **Host header check**: Rejects unexpected `Host` headers when bound to loopback to stop DNS rebinding attacks. Disabled when `--host` is explicitly non-loopback.
- **Query token with timing-safe compare**: `EventSource` cannot send custom headers, so `--token` checks `?token=<secret>` using `crypto.timingSafeEqual`. The token and request URLs are never logged. Because `?token=` travels unencrypted over plain HTTP, place the bridge behind TLS whenever it is exposed on a network.
- **No file serving or shell execution**: Input lines are framed directly as `data:` payloads and never evaluated, interpreted as paths, or passed to a shell.
- **HTTPS and remote feeds**: The hosted showcase on GitHub Pages (`https://medalink.github.io`) requires `--origin https://medalink.github.io`, because the default allow-list covers only the local dev server. Because it is served over `https`, browsers only allow it to reach a local feed on `localhost`. To connect a feed running on another machine, serve the board locally (`pnpm dev`) or terminate TLS in front of the bridge.
