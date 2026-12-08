// 基本モジュール「プロフィール」：写真の形と大きさを確かめる（FORMA の倉庫から取り込んだもの。書き換えない）。
// 送られた「種類」を信じず、中身の頭の数バイト（PNG・JPEG・WebP の印）から種類と縦横を読む。画面は選んだ写真を正方形に切って 512px で送る

export const AVATAR_MAX_BYTES = 1024 * 1024;
export const AVATAR_MIN_PX = 128;
export const AVATAR_MAX_PX = 1024;
/** 画面が送る大きさ（正方形の一辺） */
export const AVATAR_SEND_PX = 512;

export type AvatarType = "png" | "jpg" | "webp";
export const AVATAR_CONTENT_TYPES: Record<AvatarType, string> = { png: "image/png", jpg: "image/jpeg", webp: "image/webp" };

export type AvatarInfo = { type: AvatarType; width: number; height: number };

export type AvatarProblem = "too_large" | "not_image" | "not_square" | "too_small" | "too_big";

/** 画面にそのまま出す言葉（何が起きたか＋どうすればよいか） */
export const AVATAR_PROBLEM_MESSAGES: Record<AvatarProblem, string> = {
  too_large: "写真が 1MB を超えています。小さい写真を選んでください。",
  not_image: "PNG・JPEG・WebP の写真を選んでください。",
  not_square: "写真が正方形ではありません。もう一度選び直してください。",
  too_small: `写真が小さすぎます。一辺 ${AVATAR_MIN_PX}px 以上の写真を選んでください。`,
  too_big: `写真が大きすぎます。一辺 ${AVATAR_MAX_PX}px 以下にしてください。`,
};

const u16be = (b: Uint8Array, i: number) => (b[i] << 8) | b[i + 1];
const u32be = (b: Uint8Array, i: number) => ((b[i] << 24) >>> 0) + (b[i + 1] << 16) + (b[i + 2] << 8) + b[i + 3];
const u16le = (b: Uint8Array, i: number) => b[i] | (b[i + 1] << 8);
const u24le = (b: Uint8Array, i: number) => b[i] | (b[i + 1] << 8) | (b[i + 2] << 16);
const ascii = (b: Uint8Array, i: number, n: number) => String.fromCharCode(...b.subarray(i, i + n));

function readPng(b: Uint8Array): AvatarInfo | null {
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (b.length < 24 || !sig.every((v, i) => b[i] === v) || ascii(b, 12, 4) !== "IHDR") return null;
  return { type: "png", width: u32be(b, 16), height: u32be(b, 20) };
}

function readJpeg(b: Uint8Array): AvatarInfo | null {
  if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) return null;
    const marker = b[i + 1];
    if (marker === 0xff) {
      i += 1;
      continue;
    }
    const len = u16be(b, i + 2);
    // SOF0〜SOF15（DHT=C4・JPG=C8・DAC=CC を除く）に縦横がある
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { type: "jpg", height: u16be(b, i + 5), width: u16be(b, i + 7) };
    }
    if (len < 2) return null;
    i += 2 + len;
  }
  return null;
}

function readWebp(b: Uint8Array): AvatarInfo | null {
  if (b.length < 30 || ascii(b, 0, 4) !== "RIFF" || ascii(b, 8, 4) !== "WEBP") return null;
  const chunk = ascii(b, 12, 4);
  if (chunk === "VP8 ") {
    if (b[23] !== 0x9d || b[24] !== 0x01 || b[25] !== 0x2a) return null;
    return { type: "webp", width: u16le(b, 26) & 0x3fff, height: u16le(b, 28) & 0x3fff };
  }
  if (chunk === "VP8L") {
    if (b[20] !== 0x2f) return null;
    const bits = b[21] | (b[22] << 8) | (b[23] << 16) | (b[24] << 24);
    return { type: "webp", width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
  }
  if (chunk === "VP8X") return { type: "webp", width: u24le(b, 24) + 1, height: u24le(b, 27) + 1 };
  return null;
}

/** 中身から種類と縦横を読む（画像でなければ null） */
export function readAvatarInfo(bytes: Uint8Array): AvatarInfo | null {
  return readPng(bytes) ?? readJpeg(bytes) ?? readWebp(bytes);
}

/** 置いてよい写真か。よければ種類と縦横、だめなら理由 */
export function checkAvatar(bytes: Uint8Array): { ok: true; info: AvatarInfo } | { ok: false; problem: AvatarProblem } {
  if (bytes.length > AVATAR_MAX_BYTES) return { ok: false, problem: "too_large" };
  const info = readAvatarInfo(bytes);
  if (!info || info.width <= 0 || info.height <= 0) return { ok: false, problem: "not_image" };
  if (info.width !== info.height) return { ok: false, problem: "not_square" };
  if (info.width < AVATAR_MIN_PX) return { ok: false, problem: "too_small" };
  if (info.width > AVATAR_MAX_PX) return { ok: false, problem: "too_big" };
  return { ok: true, info };
}

/** Storage の中の場所（<auth の ID>/<乱数>.<拡張子>。0152 の形の決まりと同じ） */
export function avatarPath(userId: string, id: string, type: AvatarType): string {
  return `${userId}/${id}.${type}`;
}

export const AVATAR_BUCKET = "avatars";
/** 画面に出す署名つきの住所の期限（秒） */
export const AVATAR_URL_SECONDS = 60 * 60;
