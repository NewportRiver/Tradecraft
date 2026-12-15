# M1-F-R1 Dependency Reproducibility Repair Report

Status: REPAIRED FOR CLEAN INSTALL; M1 NOT CERTIFIED.

Original export SHA-256: 96ec1538efe5e376ddd71b37c42c309c2808cff4f283e4c7d608f3c686078952

The root cause was a stale/incomplete package-lock.json: it identified the root as react-example, omitted the declared Vitest 5.1.2 dependency graph, and retained incompatible transitive resolutions. The lockfile was reconciled with npm supported lockfile-only resolution. package.json, source code, simulation algorithms, Firestore rules, and survival implementation were not modified.

Clean-room result:
- npm ci --ignore-scripts: PASS, exit 0, 330 packages installed
- npm run typecheck:sim: PASS, exit 0
- npx tsc -p packages/simulation-core/tsconfig.browser.json: PASS, exit 0
- npm run lint: PASS, exit 0
- npm test: PASS, exit 0; Vitest 5.1.2, 3 files, 15 tests
- npm run build: BLOCKED, exit 1; Vite frontend built, existing esbuild server bundling failed on Android/Termux with the outdir error
- npm audit --json: 22 vulnerabilities (2 low, 6 moderate, 11 high, 3 critical); no fixes run

Simulation tests independently passed the extracted acceptance suite including the 10,000-action stress test, coordinate/spatial tests, and six security helper tests. The exact test log is preserved in TEST_EXECUTION_LOG.txt. This report does not claim M1 certification because the complete requested build gate did not pass and the original-vs-extracted separate Dimensius run was not executed in this repair step.

The original m1-checkpoint directory was preserved. This revision uses m1-checkpoint-r1. No Git branch, push, production deployment, main modification, M2 work, survival implementation, or security remediation was performed.
