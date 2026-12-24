/** 合算と内訳の和の差をここまで許す（割合。出典の丸めの差は 1% に届かない） */
export const BONUS_SUM_TOLERANCE = 0.015;

const TOTAL = /^ボーナス合算(確率|出現率)?$/;
const BIG = /^(BB|BIG)(合算)?(確率|出現率)?$/;
const REG = /^(RB|REG)(合算)?(確率|出現率)?$/;
const FIELDS = ['roles', 'trialSuccessRates'];

/**
 * ボーナス合算が、BIG と REG の和から許す差を超えてずれている設定を返す。
 * 内訳は合算と同じ欄から探し、無ければもう一方の欄から探す。どちらかの内訳が無い機種は比べない。
 * 第3のボーナスを含む合算もずれとして出るので、誤りとは限らない（注意として使い、エラーにしない）。
 *
 * @param {object} machine 機種データ
 * @returns {{field: string, name: string, setting: string, total: number, sum: number, difference: number}[]}
 *   total は合算の確率、sum は内訳の和、difference は和に対する差の割合
 */
export function findBonusSumMismatches(machine) {
  const items = FIELDS.flatMap((field) => (machine[field] ?? []).map((item) => ({ field, item })));
  const findPart = (pattern, field) => {
    const matches = items.filter(({ item }) => pattern.test(item.name));
    return (matches.find((match) => match.field === field) ?? matches[0])?.item;
  };

  return items
    .filter(({ item }) => TOTAL.test(item.name))
    .flatMap(({ field, item }) => {
      const big = findPart(BIG, field);
      const reg = findPart(REG, field);
      if (!big || !reg) return [];
      return Object.entries(item.probabilities).flatMap(([setting, total]) => {
        const sum = big.probabilities[setting] + reg.probabilities[setting];
        const difference = total / sum - 1;
        if (!(Math.abs(difference) > BONUS_SUM_TOLERANCE)) return [];
        return [{ field, name: item.name, setting, total, sum, difference }];
      });
    });
}
