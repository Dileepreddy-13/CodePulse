import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { validateMigrations } from './check-migrations.mjs';

function makeTempMigrations(entries) {
  const root = mkdtempSync(join(tmpdir(), 'codepulse-mig-'));
  for (const [name, sql] of Object.entries(entries)) {
    const dir = join(root, name);
    mkdirSync(dir, { recursive: true });
    if (sql !== null) {
      writeFileSync(join(dir, 'migration.sql'), sql, 'utf8');
    }
  }
  return root;
}

test('passes for monotonically ordered migrations with rollback instructions', () => {
  const dir = makeTempMigrations({
    '20261220000001_first': '-- Rollback: DROP TABLE foo;\nCREATE TABLE foo (id INT);',
    '20261220000002_second': '-- Rollback: DROP TABLE bar;\nCREATE TABLE bar (id INT);',
  });
  try {
    const res = validateMigrations(dir);
    assert.equal(res.ok, true);
    assert.equal(res.checked, 2);
    assert.equal(res.errors.length, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('fails on duplicate migration timestamps', () => {
  const dir = makeTempMigrations({
    '20261220000001_alpha': '-- Rollback: SELECT 1;',
    '20261220000001_beta': '-- Rollback: SELECT 1;',
  });
  try {
    const res = validateMigrations(dir);
    assert.equal(res.ok, false);
    assert.match(res.errors.join('\n'), /Duplicate migration timestamp/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('fails on new migrations missing rollback instructions', () => {
  const dir = makeTempMigrations({
    '20261220000001_missing_rollback': 'CREATE TABLE baz (id INT);',
  });
  try {
    const res = validateMigrations(dir);
    assert.equal(res.ok, false);
    assert.match(res.errors.join('\n'), /missing rollback instructions/i);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('warns instead of failing on legacy migrations without rollback comment', () => {
  const dir = makeTempMigrations({
    '20261109110000_legacy': 'CREATE TABLE old_tbl (id INT);',
  });
  try {
    const res = validateMigrations(dir);
    assert.equal(res.ok, true);
    assert.equal(res.warnings.length, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
