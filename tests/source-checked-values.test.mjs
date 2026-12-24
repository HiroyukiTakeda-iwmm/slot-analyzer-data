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
];

describe('出典と照合した値', () => {
  it.each(CHECKED)('%s の %s', (file, name, denominators) => {
    const machine = load(file);
    const items = [...machine.roles, ...machine.trialSuccessRates].filter((i) => i.name === name);
    expect(items).toHaveLength(1);
    const expected = denominators.map((value, i) => [String(i + 1), +(1 / value).toFixed(6)]);
    expect(items[0].probabilities).toEqual(Object.fromEntries(expected));
  });
});
