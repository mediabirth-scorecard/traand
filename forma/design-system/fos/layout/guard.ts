// 型の決まり（数の上限・組み合わせ）を破った呼び出しを止める。設計 4.1「開発の時は画面に誤りの帯、テストでは throw」：
// 開発（next dev）とテストでは throw して Next の誤りの帯に出し、本番では止めずに決まりの中まで切って描く（画面を落とさない）。
// 文は作り手（AI と人）に向けた物で、画面の利用者には出ない。
export class FosLayoutError extends Error {
  constructor(message: string) {
    super(`[画面の型] ${message}`);
    this.name = "FosLayoutError";
  }
}

const strict = () => process.env.NODE_ENV !== "production";

/** cond が偽なら、開発とテストでは throw する。本番では false を返すだけ（呼ぶ側が切って描く） */
export function layoutRule(cond: boolean, message: string): boolean {
  if (cond) return true;
  if (strict()) throw new FosLayoutError(message);
  return false;
}

/** 上限を超えた並びを止める（本番では上限で切る） */
export function upTo<T>(items: readonly T[] | undefined, max: number, what: string): T[] {
  const list = items ? [...items] : [];
  layoutRule(list.length <= max, `${what}は ${max} つまでです（${list.length} つ渡されました）。`);
  return list.slice(0, max);
}
