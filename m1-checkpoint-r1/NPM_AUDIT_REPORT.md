# NPM Audit Report — M1-F-R1

Command: `npm audit --json` (exit code 1)

Totals: {'info': 0, 'low': 2, 'moderate': 6, 'high': 11, 'critical': 3, 'total': 22}

No remediation was executed. `npm audit fix --force` was not run.

## Affected dependency nodes
- `@babel/core` — severity=low; direct=False; fixAvailable=True
- `@grpc/grpc-js` — severity=high; direct=False; fixAvailable=True
- `@protobufjs/utf8` — severity=moderate; direct=False; fixAvailable=True
- `baseline-browser-mapping` — severity=moderate; direct=False; fixAvailable=True
- `body-parser` — severity=high; direct=False; fixAvailable=True
- `browserslist` — severity=high; direct=False; fixAvailable=True
- `engine.io` — severity=high; direct=False; fixAvailable=True
- `engine.io-client` — severity=moderate; direct=False; fixAvailable=True
- `esbuild` — severity=low; direct=True; fixAvailable={'name': 'esbuild', 'version': '0.28.2', 'isSemVerMajor': True}
- `fflate` — severity=moderate; direct=False; fixAvailable=True
- `nanoid` — severity=high; direct=False; fixAvailable=True
- `path-to-regexp` — severity=high; direct=False; fixAvailable=True
- `postcss` — severity=high; direct=False; fixAvailable=True
- `protobufjs` — severity=critical; direct=False; fixAvailable=True
- `proxy-addr` — severity=critical; direct=False; fixAvailable=True
- `qs` — severity=moderate; direct=False; fixAvailable=True
- `socket.io-adapter` — severity=moderate; direct=False; fixAvailable=True
- `socket.io-parser` — severity=high; direct=False; fixAvailable=True
- `source-map-js` — severity=high; direct=False; fixAvailable=True
- `vite` — severity=high; direct=True; fixAvailable=True
- `websocket-driver` — severity=critical; direct=False; fixAvailable=True
- `ws` — severity=high; direct=False; fixAvailable=True
