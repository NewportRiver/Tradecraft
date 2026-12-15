# Final M1 Certification Report — M1-F-R2

Disposition: M1 implementation gates PASS on this corrected source; Git checkpoint authorized for completion. This report does not claim browser or physical Android gameplay coverage.

Source provenance: corrected M1-F-R1 archive, SHA-256 `02b1cd64e6ecd1201ece877d7a418ecac56e4dbfc53914a5fb079bb2569b93d1`.

Build repair: replaced the fragile esbuild CLI invocation with a minimal programmatic esbuild configuration. The original server entry point, output `dist/server.cjs`, Node platform, CommonJS format, and bundle behavior remain. Vite is externalized to preserve its package-relative runtime behavior.

Certification gates:
- Clean `npm ci --ignore-scripts`: PASS.
- Simulation TypeScript check: PASS.
- Browser TypeScript check: PASS.
- Root lint/typecheck: PASS.
- Vitest: PASS; 3 files, 15 tests, including the 10,000-action stress test, coordinate/spatial tests, and security helper tests.
- Frontend Vite build: PASS.
- Server esbuild bundle: PASS.
- Server syntax check: PASS.
- Isolated server startup smoke test: PASS; Android/Termux startup succeeded without production credentials, and HTTP 200 root and health probes succeeded on configured port 3000. `PORT=4179` was observed to be ignored and is documented as a deferred configuration improvement in `ANDROID_COMPATIBILITY.md`; no port configuration was changed.
- Browser/physical Android gameplay: NOT EXECUTED.

Simulation test output confirms the extracted equivalence suite and conservation assertions passed. The tests exercise the stated ledger/world behavior, rollback/replay protection, save compatibility, coordinate/spatial validation, and security helpers. Reference fingerprints and genesis balance are asserted by the suite and were not altered; no unexplained discrepancies were reported.

Dependency vulnerabilities: independent npm audit reported 22 total (2 low, 6 moderate, 11 high, 3 critical). No audit remediation was performed.

Git checkpoint:
- Branch: `integration/m1-simulation-extraction`
- Local commit: `d74fcceff681f1799ac65c04ead8870a003b62df`
- Verified remote commit: `d74fcceff681f1799ac65c04ead8870a003b62df`
- Remote branch contents were fetched and matched the local commit.
- Main was not modified.

Previous m1-checkpoint and m1-checkpoint-r1 evidence remain preserved. No M1.1 security remediation, M2 work, survival implementation, production deployment, Firestore deployment, or main-branch modification was performed.
