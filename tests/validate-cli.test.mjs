import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { spawnSync } from 'child_process';
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'fs';
import { tmpdir } from 'os';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

describe('validate.mjs の終了コード（リポジトリの写し）', () => {
  // 1機種だけの写しで動かす（本物の machines は書き換えない）
  let dir;
  let machinePath;
  const runValidate = (...args) =>
    spawnSync(process.execPath, ['scripts/validate.mjs', ...args], { cwd: dir, encoding: 'utf-8' });

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'validate-cli-'));
    for (const name of ['scripts', 'schemas', 'config', 'package.json']) {
      cpSync(join(ROOT, name), join(dir, name), { recursive: true });
    }
    symlinkSync(join(ROOT, 'node_modules'), join(dir, 'node_modules'));
    mkdirSync(join(dir, 'provenance'));
    const index = JSON.parse(readFileSync(join(ROOT, 'machines/index.json'), 'utf-8'));
    const [entry] = index.machines;
    machinePath = join(dir, 'machines', entry.file);
    mkdirSync(dirname(machinePath), { recursive: true });
    cpSync(join(ROOT, 'machines', entry.file), machinePath);
    writeFileSync(
      join(dir, 'machines/index.json'),
      JSON.stringify({ ...index, machines: [entry] }, null, 2)
    );
  });

  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it('正しい1機種なら終了コード 0', () => {
    const result = runValidate();
    expect(result.stdout).toContain('合計: エラー 0件 / 警告 0件');
    expect(result.status).toBe(0);
  });

  it.each([[[]], [['--schema-only']], [['--index-only']]])(
    'JSON として読めない機種ファイルは合計に数え、終了コード 1（引数: %j）',
    (args) => {
      writeFileSync(machinePath, '{"name":');
      const result = runValidate(...args);
      expect(result.stdout).toContain('合計: エラー 1件');
      expect(result.stdout).toContain('ERROR [parse] machines/');
      expect(result.status).toBe(1);
    }
  );

  it.each([[[]], [['--schema-only']], [['--index-only']]])(
    '中身が null だけの機種ファイルは合計に数え、終了コード 1（引数: %j）',
    (args) => {
      writeFileSync(machinePath, 'null');
      const result = runValidate(...args);
      expect(result.stdout).toContain('合計: エラー 1件');
      expect(result.stdout).toContain('中身が null');
      expect(result.status).toBe(1);
    }
  );
});
