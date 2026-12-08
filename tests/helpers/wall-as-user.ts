import postgres from "postgres";

// 壁の試験の手伝い（FORMA のひな形。FORMA のカード WALLS-TRUTH-2A）。見本は tests/walls.test.ts。
// なぜ要るか：main に取り込んだ後の検査（.github/workflows/gate.yml）が壁の試験に渡すつなぎ先（DATABASE_URL）は、DB の持ち主の役です。
//   持ち主の役は行の壁（RLS）を受けないので、そのまま読むと別の利用者の行も全部見えます。壁を確かめるには、ログインした人の役に切り替えてから読みます。
// 使い方：wallTx の中で、持ち主の役のまま試しの行を入れ、asUserTx でログインした人になって読み、見えてよい行だけが見えることを確かめます。
//   wallTx は終わりに必ず取り消すので、DB には何も残りません。

/** 壁の試験がつなぐ DB（検査が渡す DATABASE_URL。PR の検査 npm test には無いか、どこにもつながらない形だけの値） */
const WALL_DATABASE_URL = process.env.DATABASE_URL ?? "";

/** DATABASE_URL の DB に本当につながるか（1回だけ確かめる。値があるだけでは「DB がある」としない：組み立て用の形だけの値のことがある） */
async function wallDbReachable(): Promise<boolean> {
  if (WALL_DATABASE_URL === "") return false;
  let probe: postgres.Sql | undefined;
  try {
    probe = postgres(WALL_DATABASE_URL, { prepare: false, max: 1, connect_timeout: 5, onnotice: () => {} });
    await probe`select 1`;
    return true;
  } catch {
    return false;
  } finally {
    if (probe) await probe.end({ timeout: 2 }).catch(() => {});
  }
}

/**
 * 壁の試験がつなげる DB があるか（本当につながった時だけ true）。壁の試験は describe.skipIf(!hasWallDb) で、
 * DB が無い・つながらない所（PR の検査 npm test）でだけ飛ばします。
 * 飛ばしても壁の検査の合格にはなりません：main に取り込んだ後の検査（gate.yml）は、飛ばした試験が1件でもあれば落とします
 * （そこで DB につながらなければ、壁の試験は全部飛び、検査は落ちます）
 */
export const hasWallDb = await wallDbReachable();

export type WallTx = postgres.TransactionSql;

let sql: postgres.Sql | undefined;
function wallSql(): postgres.Sql {
  if (!hasWallDb) throw new Error("DATABASE_URL がありません（壁の試験は本物の DB に当てます）");
  sql ??= postgres(WALL_DATABASE_URL, { prepare: false, max: 1, onnotice: () => {} });
  return sql;
}

/** 試験の終わりに、つなぎを閉じる（afterAll で呼ぶ） */
export async function closeWallDb(): Promise<void> {
  const current = sql;
  sql = undefined;
  if (current) await current.end({ timeout: 5 });
}

class Rollback extends Error {}

/**
 * 取引を開いて fn を動かし、終わりに必ず取り消す（fn が返した値だけを返す。入れた行は残らない）。
 * fn の中は、検査が渡した役（DB の持ち主の役）のまま。試しの行を入れるのはここで行う
 */
export async function wallTx<T>(fn: (tx: WallTx) => Promise<T>): Promise<T> {
  let out: { value: T } | undefined;
  try {
    await wallSql().begin(async (tx) => {
      out = { value: await fn(tx) };
      throw new Rollback();
    });
  } catch (error) {
    if (!(error instanceof Rollback)) throw error;
  }
  if (!out) throw new Error("壁の試験の取引が終わりませんでした");
  return out.value;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/**
 * 取引の中で、ログインした人（userId。auth.uid() がこの値になる）の役に切り替えて fn を動かし、終わったら元の役に戻す。
 * fn の中の読み書きは、行の壁（RLS）と、ログインした人の役（authenticated）に渡した権限だけで動く。
 * 切り替わらなかったら（役が authenticated になっていなければ）投げる：持ち主の役のまま読んで「見えなかった」と取り違えないため。
 * fn が投げたら（権限が無い、など）、切り替えの前まで戻してから投げ直すので、同じ取引で続けて確かめられる
 */
export async function asUserTx<T>(tx: WallTx, userId: string, fn: (tx: WallTx) => Promise<T>): Promise<T> {
  if (!UUID.test(userId)) throw new Error("asUserTx：利用者の ID は UUID（小文字）で渡してください");
  let out: { value: T } | undefined;
  await tx.savepoint(async (sp) => {
    await sp`select set_config('request.jwt.claims', ${JSON.stringify({ sub: userId, role: "authenticated" })}, true)`;
    await sp`set local role authenticated`;
    const [me] = await sp<{ role: string; uid: string | null }[]>`select current_user::text as role, auth.uid()::text as uid`;
    if (me?.role !== "authenticated" || me.uid !== userId) throw new Error("asUserTx：ログインした人の役に切り替わっていません");
    out = { value: await fn(sp) };
    await sp`reset role`;
    await sp`select set_config('request.jwt.claims', '', true)`;
  });
  if (!out) throw new Error("asUserTx：終わりませんでした");
  return out.value;
}
