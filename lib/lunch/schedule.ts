// 投票日の時刻の判定（TRAAND-DL-008「受付開始時刻と締め切り」「締め切りの瞬間」・docs/api-spec.md 1.1）。
// 時刻はすべて日本時間。判定は画面の時計ではなくサーバーの時刻で行う。
// 受付開始 9:00 と締め切り 11:30 は固定で、行には持たない（人の決め TRAAND-DR-034）。どの役割も変えられない。

/** 日本時間は UTC より9時間進む（夏時間は無い） */
const JST_OFFSET_MS = 9 * 60 * 60 * 1000;

/** 受付開始 09:00:00（日本時間の、その日の0時からの秒） */
export const OPEN_SECONDS = 9 * 60 * 60;
/** 締め切り 11:30:00（日本時間の、その日の0時からの秒）。11:30:00 ちょうど以降は締め切りの後 */
export const DEADLINE_SECONDS = 11 * 60 * 60 + 30 * 60;

function jstShifted(now: Date): Date {
  return new Date(now.getTime() + JST_OFFSET_MS);
}

/** 今日の投票日（日本時間の日付、YYYY-MM-DD） */
export function jstDateOf(now: Date): string {
  return jstShifted(now).toISOString().slice(0, 10);
}

/** 日本時間の、その日の0時からの秒（小数を含まない） */
export function jstSecondsOfDay(now: Date): number {
  const t = jstShifted(now);
  return t.getUTCHours() * 3600 + t.getUTCMinutes() * 60 + t.getUTCSeconds();
}

/** 受付開始（9:00:00）より前か。8:59:59 は前、9:00:00 は前ではない */
export function isBeforeOpen(now: Date): boolean {
  return jstSecondsOfDay(now) < OPEN_SECONDS;
}

/** 締め切り（11:30:00）より前か。11:29:59 は前、11:30:00 は前ではない（業務ルール7「締め切りの瞬間」） */
export function isBeforeDeadline(now: Date): boolean {
  return jstSecondsOfDay(now) < DEADLINE_SECONDS;
}

/**
 * その投票日に、今（サーバーの時刻）投票できる日か（業務ルール1・「期限の数え方」：投票日の前日以前には投票できない）。
 * 投票できるのは投票日の当日（日本時間）の 9:00:00 から 11:29:59 まで。前日以前・翌日以後は false。
 */
export function isVotingWindow(pollDate: string, now: Date): boolean {
  return pollDate === jstDateOf(now) && !isBeforeOpen(now) && isBeforeDeadline(now);
}
