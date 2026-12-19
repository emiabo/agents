#!/usr/bin/env node
// This script is now agents-mgmt.mjs. A machine whose scheduled job still runs agents.mjs lands here
// once: it runs the command with agents-mgmt.mjs, then re-registers the job so it runs agents-mgmt.mjs
// from then on. Delete this file once every machine has synced since the rename.

import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const script = path.join(path.dirname(fileURLToPath(import.meta.url)), 'agents-mgmt.mjs');
const command = process.argv[2] ?? 'link';
const run = (name) => spawnSync(process.execPath, [script, name], { stdio: 'inherit' }).status ?? 1;

const status = run(command);
// Re-register last: on macOS that removes the old job, which stops this process.
if (command === 'pull') run('schedule');
process.exit(status);
