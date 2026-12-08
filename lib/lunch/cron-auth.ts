import { createHash, timingSafeEqual } from "node:crypto";

// 定時の窓口（GET /api/cron/poll-transition・GET /api/cron/purge）の呼び出しの確かめ（docs/api-spec.md 3.9・3.10）。
// FORMA の時間割は `Authorization: Bearer <CRON_SECRET>` を付けて GET で呼ぶ。合うときだけ受け、
// 合わない・無いときは 401 cron_unauthorized（何も変えない）。社員の Cookie だけでは通さない。
// 秘密の値は環境変数 CRON_SECRET だけから読み、コード・ログ・応答に出さない（access.transport-secrets）。

export const CRON_SECRET_ENV = "CRON_SECRET";

/** 秘密が短すぎるときは、置かれていない扱いにして閉じる（推測されやすい値で開けない） */
export const CRON_SECRET_MIN_LENGTH = 16;

function digest(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

/** 長さによらず同じ時間で比べる（両方を同じ長さの要約にしてから比べる） */
function sameSecret(given: string, expected: string): boolean {
  return timingSafeEqual(digest(given), digest(expected));
}

/** Authorization の値から Bearer の中身を取り出す。形が違うときは null */
export function bearerTokenOf(authorization: string | null | undefined): string | null {
  if (!authorization) return null;
  const match = /^Bearer[ ]+(\S+)[ ]*$/.exec(authorization);
  return match ? match[1] : null;
}

/**
 * 定時の呼び出しとして受けてよいか。
 * 秘密が置かれていない・短いときは、どの呼び出しも受けない（閉じる側）。
 */
export function isCronAuthorized(
  headers: Pick<Headers, "get">,
  env: Record<string, string | undefined> = process.env,
): boolean {
  const expected = env[CRON_SECRET_ENV];
  if (!expected || expected.length < CRON_SECRET_MIN_LENGTH) return false;
  const given = bearerTokenOf(headers.get("authorization"));
  if (given === null) return false;
  return sameSecret(given, expected);
}
