# Android Compatibility — M1-F-R2

## Verified smoke-test evidence

On Android/Termux ARM64, the corrected server bundle started successfully from `dist/server.cjs` without production credentials. The server emitted its startup message and returned HTTP 200 for the root and `/api/health` probes. The process was shut down in a controlled manner after the bounded smoke test.

## Deferred configuration improvement

The smoke test launched with `PORT=4179`, but the current server implementation ignored that environment variable and listened on its configured port 3000. This was observed directly in the startup output:

`Server running on http://localhost:3000 (M1 auth-hardened, ephemeral session map)`

No port configuration was changed during M1-F-R2. Supporting `PORT` as an explicit runtime configuration is deferred to a separately authorized configuration-improvement milestone. This is not treated as a certification failure because the requested smoke test was successful on the server's existing configured port and no unrelated runtime behavior was modified.

Browser and physical Android gameplay acceptance remain outside this headless/server smoke-test evidence.
