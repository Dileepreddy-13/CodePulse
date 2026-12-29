import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const LEGACY_ROLLBACK_CUTOFF = '20261219220000';
const MIGRATION_NAME_RE = /^(\d{14})_([a-z0-9_]+)$/i;
const ROLLBACK_COMMENT_RE = /(?:--\s*|\/\*\s*)(?:rollback|down\s+migration|revert)\b/i;

/**
 * Validate Prisma migration directory ordering, uniqueness, and rollback instructions.
 * @param {string} migrationsDir
 * @param {{ legacyCutoff?: string }} [options]
 */
export function validateMigrations(migrationsDir, options = {}) {
  const legacyCutoff = options.legacyCutoff ?? LEGACY_ROLLBACK_CUTOFF;
  const errors = [];
  const warnings = [];

  if (!existsSync(migrationsDir)) {
    return {
      ok: false,
      checked: 0,
      errors: [`Migrations directory not found: ${migrationsDir}`],
      warnings,
    };
  }

  const dirs = readdirSync(migrationsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

  const seenTimestamps = new Map();
  let previousTimestamp = null;

  for (const name of dirs) {
    const match = MIGRATION_NAME_RE.exec(name);
    if (!match) {
      errors.push(`Invalid migration directory name "${name}" (expected <14-digit-timestamp>_<name>).`);
      continue;
    }

    const timestamp = match[1];
    if (seenTimestamps.has(timestamp)) {
      errors.push(
        `Duplicate migration timestamp "${timestamp}": "${seenTimestamps.get(timestamp)}" and "${name}".`,
      );
      continue;
    }
    seenTimestamps.set(timestamp, name);

    if (previousTimestamp !== null && timestamp <= previousTimestamp) {
      errors.push(
        `Out-of-order migration timestamp "${timestamp}" in "${name}" (must be > "${previousTimestamp}").`,
      );
    }
    previousTimestamp = timestamp;

    const sqlPath = join(migrationsDir, name, 'migration.sql');
    if (!existsSync(sqlPath)) {
      errors.push(`Missing migration.sql in "${name}".`);
      continue;
    }

    const sql = readFileSync(sqlPath, 'utf8');
    if (!ROLLBACK_COMMENT_RE.test(sql)) {
      if (timestamp > legacyCutoff) {
        errors.push(
          `Migration "${name}" is missing rollback instructions (add a "-- Rollback: ..." comment).`,
        );
      } else {
        warnings.push(
          `Legacy migration "${name}" has no rollback comment (skipped due to cutoff ${legacyCutoff}).`,
        );
      }
    }
  }

  return {
    ok: errors.length === 0,
    checked: dirs.length,
    errors,
    warnings,
  };
}

function main() {
  const args = process.argv.slice(2);
  const dirFlagIdx = args.indexOf('--dir');
  const migrationsDir =
    dirFlagIdx >= 0 && args[dirFlagIdx + 1]
      ? resolve(args[dirFlagIdx + 1])
      : resolve(process.cwd(), 'backend/prisma/migrations');

  const result = validateMigrations(migrationsDir);

  for (const warning of result.warnings) {
    console.warn(`WARN: ${warning}`);
  }
  for (const error of result.errors) {
    console.error(`ERROR: ${error}`);
  }

  if (!result.ok) {
    console.error(`Migration check failed (${result.errors.length} error(s) across ${result.checked} migration(s)).`);
    process.exit(1);
  }

  console.log(
    `Migration check passed (${result.checked} migration(s) verified, ${result.warnings.length} legacy warning(s)).`,
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
