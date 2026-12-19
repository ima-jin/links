import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const ci = readFileSync(new URL('../../.github/workflows/ci.yml', import.meta.url), 'utf8');
const sonar = readFileSync(new URL('../../.github/workflows/sonarcloud.yml', import.meta.url), 'utf8');

test('installs stay locked, disable lifecycle scripts and reject unknown package managers', () => {
  assert.match(ci, /pnpm install --frozen-lockfile --ignore-scripts/);
  assert.match(ci, /npm ci --ignore-scripts/);
  assert.match(ci, /yarn install --frozen-lockfile --ignore-scripts/);
  assert.match(ci, /YARN_ENABLE_SCRIPTS=false yarn install --immutable --mode=skip-build/);
  assert.match(ci, /Unsupported package manager/);
  assert.match(ci, /pnpm\/action-setup@[a-f0-9]{40}/);
});

test('untrusted branch metadata reaches shell commands only through environment and JSON encoding', () => {
  const step = ci.slice(ci.indexOf('      - name: Package Sonar payload'));
  const commands = step.slice(step.indexOf('        run: |'), step.indexOf('      - name: Upload Sonar payload'));
  assert.doesNotMatch(commands, /\$\{\{\s*github\.event/);
  assert.match(commands, /--arg headRef "\$PR_HEAD_REF"/);
  assert.match(commands, /sonar\.scm\.revision=%s/);
  assert.match(step, /PR_HEAD_REF: \$\{\{ github\.event\.pull_request\.head\.ref }}/);
});

test('write and artifact permissions are scoped to the privileged scanner job', () => {
  const workflowPermissions = sonar.slice(sonar.indexOf('\npermissions:'), sonar.indexOf('\njobs:'));
  assert.doesNotMatch(workflowPermissions, /pull-requests: write|actions: read/);
  const scanner = sonar.slice(sonar.indexOf('\n  sonarcloud-pr:'));
  assert.match(scanner, /permissions:\n      contents: read\n      pull-requests: write\n      actions: read/);
  assert.match(ci, /node --test scripts\/__tests__\/pool-ci\.test\.mjs/);
});
