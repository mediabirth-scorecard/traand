import { afterAll, describe, expect, it } from "vitest";
import { asUserTx, closeWallDb, hasWallDb, wallTx } from "./helpers/wall-as-user";

// 壁の試験の見本（FORMA のひな形。FORMA のカード WALLS-TRUTH-2A）：プロフィール（app.profiles）は本人の行だけが見える。
// 表を足したら、この形の試験を表ごとに足してください（ファイルの名前に wall か rls を含む tests/ の下の *.test.ts）。
//   1. wallTx の中で、利用者を2人（組織で分ける表は組織も2つ）決め、それぞれの行を入れる（ここは DB の持ち主の役。終わりに全部取り消される）
//   2. asUserTx で片方の人になって読み、その人に見えてよい行だけが返ることを確かめる（もう片方の人の行が1行も無い）
//   3. 持ち主の役のままなら2人分とも見えることも確かめる（行が本当に入っていて、見えなくしているのが壁であることの確かめ）
// 役を切り替えずに読む試験・マイグレーションの文字を照らすだけの試験・作り物の DB の試験は、壁を確かめたことになりません。
// DB が無い・つながらない所（PR の検査 npm test）でだけ飛ばします。main に取り込んだ後の検査（gate.yml）は、飛ばした試験があれば落とします
describe.skipIf(!hasWallDb)("壁：プロフィール（app.profiles）は本人の行だけが見える", () => {
  afterAll(closeWallDb);

  it("ログインした人の役では、別の利用者の行が見えない（持ち主の役のままでは2人分とも見える）", async () => {
    const a = crypto.randomUUID();
    const b = crypto.randomUUID();
    const ids = (rows: readonly { user_id: string }[]) => rows.map((r) => r.user_id).sort();
    const seen = await wallTx(async (tx) => {
      await tx`insert into app.profiles (user_id, name) values (${a}, 'A'), (${b}, 'B')`;
      const asOwner = await tx<{ user_id: string }[]>`select user_id from app.profiles where user_id in (${a}, ${b})`;
      const asA = await asUserTx(tx, a, (user) => user<{ user_id: string }[]>`select user_id from app.profiles`);
      const asB = await asUserTx(tx, b, (user) => user<{ user_id: string }[]>`select user_id from app.profiles`);
      // 相手の行を名指しで読んでも返らない
      const aReadsB = await asUserTx(tx, a, (user) => user<{ user_id: string }[]>`select user_id from app.profiles where user_id = ${b}`);
      return { asOwner: ids(asOwner), asA: ids(asA), asB: ids(asB), aReadsB: ids(aReadsB) };
    });
    expect(seen.asOwner).toEqual([a, b].sort());
    expect(seen.asA).toEqual([a]);
    expect(seen.asB).toEqual([b]);
    expect(seen.aReadsB).toEqual([]);
  });

  it("ログインした人の役では、プロフィールを直に書けない（書くのはサーバーの窓口だけ）", async () => {
    const a = crypto.randomUUID();
    const b = crypto.randomUUID();
    const codeOf = (error: unknown) => (typeof error === "object" && error !== null && "code" in error ? String((error as { code: unknown }).code) : "番号の無い誤り");
    const seen = await wallTx(async (tx) => {
      await tx`insert into app.profiles (user_id, name) values (${a}, 'A'), (${b}, 'B')`;
      // 42501：権限がありません（PostgreSQL の決まった番号）
      const insert = await asUserTx(tx, a, (user) => user`insert into app.profiles (user_id, name) values (${crypto.randomUUID()}, 'C')`).then(() => "書けた", codeOf);
      const update = await asUserTx(tx, a, (user) => user`update app.profiles set name = 'X' where user_id = ${b}`).then(() => "書けた", codeOf);
      const remove = await asUserTx(tx, a, (user) => user`delete from app.profiles where user_id = ${b}`).then(() => "書けた", codeOf);
      // 断られた後も、同じ取引で続けて読める（asUserTx が切り替えの前まで戻す）。相手の行は変わっていない
      const names = await tx<{ name: string }[]>`select name from app.profiles where user_id in (${a}, ${b}) order by name`;
      return { insert, update, remove, names: names.map((r) => r.name) };
    });
    expect(seen).toEqual({ insert: "42501", update: "42501", remove: "42501", names: ["A", "B"] });
  });
});
