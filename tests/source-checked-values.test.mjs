import { describe, expect, it } from 'vitest';
import { readFileSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const load = (file) => JSON.parse(readFileSync(resolve(ROOT, 'machines', file), 'utf-8'));

// 2026-12-24 に2サイト以上で同じ値を確かめた分母（設定1〜6の順）。出典の URL は CHANGELOG の 3.14.0
const CHECKED = [
  ['akudamadrive/akudama-drive.json', 'CZ初当り', [166.1, 165.3, 163.8, 159.3, 154.8, 152.1]],
  ['akudamadrive/akudama-drive.json', 'CZ初当り確率', [166.1, 165.3, 163.8, 159.3, 154.8, 152.1]],
  ['akudamadrive/akudama-drive.json', 'ボーナス初当り', [321.2, 319.3, 315.8, 307.0, 296.9, 291.1]],
  ['akudamadrive/akudama-drive.json', 'AT初当り', [555.5, 550.7, 543.6, 517.8, 487.7, 472.0]],
  ['akudamadrive/akudama-drive.json', 'AT初当り確率', [555.5, 550.7, 543.6, 517.8, 487.7, 472.0]],
  ['arifureta/arifureta.json', 'ミュウボーナス確率', [523, 513, 497, 471, 455, 420]],
  ['arifureta/arifureta.json', 'AT初当り確率', [395, 382, 360, 323, 301, 268]],
  ['arifureta/arifureta.json', '初当り合算確率', [251, 245, 235, 220, 212, 196]],
  // 2026-12-27 に確かめた分。出典の URL は CHANGELOG の 3.14.1
  ['bancho/iza-bancho.json', '共通ベルA', [74.9, 74.5, 72.7, 64.0, 60.1, 58.0]],
  ['bancho/iza-bancho.json', '弱チェリー', [79.9, 79.6, 79.3, 78.9, 78.3, 77.6]],
  [
    'saki/saki-choujou-kessen.json',
    'AT初当たり（頂上決戦）',
    [398.4, 386.4, 365.5, 336.3, 304.2, 284.0],
  ],
];

// % で載っている値（2026-12-27 に確かめた分）
const CHECKED_PERCENT = [
  [
    'sisterquest/sister-quest.json',
    'AT間天井999G選択率',
    { 1: 0.8, 2: 5.5, 3: 10.2, 4: 10.9, 5: 11.7, 6: 12.5 },
  ],
  ['druaga/druaga.json', 'AT中REGポイント獲得率', { 1: 19.9, 2: 25.0, 5: 30.1, 6: 33.2 }],
];

describe('出典と照合した値', () => {
  it.each(CHECKED_PERCENT)('%s の %s（%）', (file, name, percents) => {
    const items = load(file).trialSuccessRates.filter((i) => i.name === name);
    expect(items).toHaveLength(1);
    const expected = Object.entries(percents).map(([s, v]) => [s, +(v / 100).toFixed(6)]);
    expect(items[0].probabilities).toEqual(Object.fromEntries(expected));
  });

  it.each(CHECKED)('%s の %s', (file, name, denominators) => {
    const machine = load(file);
    const items = [...machine.roles, ...machine.trialSuccessRates].filter((i) => i.name === name);
    expect(items).toHaveLength(1);
    const expected = denominators.map((value, i) => [String(i + 1), +(1 / value).toFixed(6)]);
    expect(items[0].probabilities).toEqual(Object.fromEntries(expected));
  });
});
