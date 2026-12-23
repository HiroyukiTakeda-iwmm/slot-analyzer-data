import { describe, expect, it } from 'vitest';
import { spawnSync } from 'child_process';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

describe('localDate（実行した環境の日付）', () => {
  it.each([
    ['Asia/Tokyo', '2026-12-24'],
    ['UTC', '2026-12-23'],
  ])('日本の朝8時半は、%s で %s', (timeZone, expected) => {
    const code =
      "import { localDate } from './scripts/lib/local-date.mjs'; console.log(localDate(new Date('2026-12-23T23:30:00Z')));";
    const run = spawnSync(process.execPath, ['--input-type=module', '-e', code], {
      cwd: ROOT,
      encoding: 'utf-8',
      env: { ...process.env, TZ: timeZone },
    });
    expect(run.stdout.trim()).toBe(expected);
  });
});
