# HERMES-M1.1-INDEPENDENT-VERIFICATION

Disposition: M1.1 mandatory verification gates PASS on Android ARM64/Termux. No M2 work performed.

Source archive: `/sdcard/Download/tradecraft-persistent-world-dec-16-2026-8-27-33-am.zip`
Size: 996896 bytes
SHA-256: `e7c6715f56909fee60ea5ba5eddd2752eb76098b43f8d248ee8a027c6323e8ad`
Archive entries: 126; unsafe paths: 0.

The supplied `m1.1-checkpoint/SOURCE_SHA256SUMS.txt` contains 107 entries and passed with exit code 0. Independent manifest: `/data/data/com.termux/files/home/.cache/hermes-terra-m11-20261216-111152/independent-manifest.txt` (111 extracted portable files, excluding installed dependencies and generated build output).

Certified parent verified: `635ca566f6ab63d7a5b787f183066eee30a3e1b9`. The target branch did not exist before checkpoint creation. All seven SURVIVAL-R001 documents matched their certified-parent SHA-256 values. No credential-like files were found.

Environment: Android/Termux, Linux 6.1.162-android14-11, aarch64/arm64-v8a, Node v26.2.0, npm 11.16.0, Java OpenJDK 21.0.11. Firebase CLI 15.4.0 was installed in an isolated audit directory. The Firestore emulator used demo project `demo-tradecraft-m1-1` and local-only host 127.0.0.1.

Results:
- npm ci --ignore-scripts: PASS
- simulation typecheck: PASS
- browser TypeScript check: PASS
- lint: PASS
- npm test: PASS, 25 passed and 3 emulator tests skipped without emulator
- full emulator-backed npm test: PASS, 28/28 passed
- npm run build: PASS
- node --check dist/server.cjs: PASS
- real Express/Socket.io integration tests: PASS, included in 28/28
- PORT=4179 server startup and root/health probes: PASS, HTTP 200
- emulator rules tests: PASS, all 3 live tests

The emulator ran only against `firestore.rules.proposed` using a demo project and was shut down after testing. Production `firestore.rules` was not modified or deployed.

M1.1 is independently certified at this checkpoint. Remaining npm audit advisories are documented separately; no forced remediation was performed.
