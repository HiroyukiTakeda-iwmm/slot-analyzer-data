import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { spawnSync } from 'child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';
import { findBonusSumMismatches } from '../scripts/lib/bonus-sum.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const item = (name, denominators) => ({
  name,
  probabilities: Object.fromEntries(
    Object.entries(denominators).map(([setting, value]) => [setting, 1 / value])
  ),
});
// サンダーV の設定5（合算だけが 1/149.3 と誤っていた。正しくは 1/151.7）と、合っている設定6
const BIG = item('BB確率', { 5: 270.9, 6: 264.3 });
const REG = item('RB確率', { 5: 344.9, 6: 313.6 });
const WRONG_TOTAL = item('ボーナス合算', { 5: 149.3, 6: 143.4 });
const RIGHT_TOTAL = item('ボーナス合算', { 5: 151.7, 6: 143.4 });

describe('findBonusSumMismatches', () => {
  it('合算が BIG と REG の和から 1.5% を超えてずれた設定だけを返す', () => {
    const [mismatch, ...rest] = findBonusSumMismatches({ roles: [BIG, REG, WRONG_TOTAL] });
    expect(rest).toEqual([]);
    expect(mismatch).toMatchObject({ field: 'roles', name: 'ボーナス合算', setting: '5' });
    expect(1 / mismatch.total).toBeCloseTo(149.3, 1);
    expect(1 / mismatch.sum).toBeCloseTo(151.7, 1);
    expect(mismatch.difference).toBeCloseTo(0.0164, 3);
  });

  it('和と合っていれば返さない', () => {
    expect(findBonusSumMismatches({ roles: [BIG, REG, RIGHT_TOTAL] })).toEqual([]);
  });

  it.each([
    [101.4, 0],
    [101.6, 1],
    [98.6, 0],
    [98.4, 1],
  ])('許す差は 1.5%%（和を100としたとき合算 %s なら %s件）', (total, count) => {
    const machine = {
      roles: [
        { name: 'BIG確率', probabilities: { 1: 0.005 } },
        { name: 'REG確率', probabilities: { 1: 0.005 } },
        { name: 'ボーナス合算', probabilities: { 1: total / 10000 } },
      ],
    };
    expect(findBonusSumMismatches(machine)).toHaveLength(count);
  });

  it('内訳が別の欄にしか無ければ、そちらと比べる', () => {
    const machine = { roles: [BIG, REG], trialSuccessRates: [WRONG_TOTAL] };
    expect(findBonusSumMismatches(machine)).toMatchObject([
      { field: 'trialSuccessRates', setting: '5' },
    ]);
  });

  it('内訳がそろわない・名前が一部だけ同じ項目とは比べない', () => {
    expect(findBonusSumMismatches({})).toEqual([]);
    expect(findBonusSumMismatches({ roles: [BIG, WRONG_TOTAL] })).toEqual([]);
    expect(
      findBonusSumMismatches({ roles: [item('単独BIG', { 5: 400 }), REG, WRONG_TOTAL] })
    ).toEqual([]);
  });
});

describe('audit-freshness.mjs の合算の注意（リポジトリの写し）', () => {
  let dir;
  const runAudit = (...args) =>
    spawnSync(process.execPath, ['scripts/audit-freshness.mjs', ...args], {
      cwd: dir,
      encoding: 'utf-8',
    });
  const writeMachine = (total) => {
    const entry = { id: 'sample', name: '見本', file: 'sample.json' };
    const machine = { name: '見本', lastUpdated: '2026-12-24', roles: [BIG, REG, total] };
    writeFileSync(join(dir, 'machines/index.json'), JSON.stringify({ machines: [entry] }));
    writeFileSync(join(dir, 'machines/sample.json'), JSON.stringify(machine));
  };

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'audit-cli-'));
    cpSync(join(ROOT, 'scripts'), join(dir, 'scripts'), { recursive: true });
    cpSync(join(ROOT, 'package.json'), join(dir, 'package.json'));
    mkdirSync(join(dir, 'machines'));
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it('ずれを注意として出し、終了コードは 0 のまま', () => {
    writeMachine(WRONG_TOTAL);
    const result = runAudit();
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('注意: 合算と内訳が合わない (1件)');
    expect(result.stdout).toContain(
      'sample ボーナス合算 設定5: 合算 1/149.3、BIG+REG 1/151.7（差 +1.6%）'
    );
  });

  it('ずれが無ければ 0件と出す', () => {
    writeMachine(RIGHT_TOTAL);
    expect(runAudit().stdout).toContain('注意: 合算と内訳が合わない (0件)');
  });

  it('--json にも同じ件数を出す', () => {
    writeMachine(WRONG_TOTAL);
    expect(JSON.parse(runAudit('--json').stdout).bonusSumMismatches).toMatchObject([
      { id: 'sample', name: 'ボーナス合算', setting: '5' },
    ]);
  });
});
