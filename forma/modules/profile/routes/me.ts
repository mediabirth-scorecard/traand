import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { currentUser } from "@/forma/modules/login";
import { db } from "@/lib/db";
import {
  AVATAR_CONTENT_TYPES,
  AVATAR_MAX_BYTES,
  AVATAR_PROBLEM_MESSAGES,
  avatarPath,
  checkAvatar,
  getProfile,
  ProfileConflictError,
  profileNameSchema,
  saveName,
  setAvatarPath,
  setNotifyMail,
  type Profile,
} from "../index";
import { avatarUrl, putAvatar, removeAvatar } from "../storage";

// 基本モジュール「プロフィール」：自分のプロフィールの窓口（書き換えない）。app/api/me/route.ts から使う。
//   GET    … 自分のプロフィール
//   PATCH  … { version, name } か { version, notify_mail }
//   PUT    … { version, image_base64 } 写真を置く・替える（種類・正方形・128〜1024px・1MB を中身から確かめる）
//   DELETE … ?version= 写真を外す
// 同じサイトからの送信だけ。版が違えば 409（ほかの所で先に変えた）
const fail = (status: number, message: string) => NextResponse.json({ error: { message } }, { status });
const CONFLICT = "ほかの画面で先に変わりました。読み直してから、もう一度操作してください。";
const sameOrigin = (request: NextRequest) => request.headers.get("origin") === request.nextUrl.origin;

// 本文の大きさは読む前に確かめる（大きな本文でサーバーのメモリを使わせない）。写真は base64 で 1MB の写真が入る大きさ、ほかは数 KB
export const MAX_PHOTO_BODY_BYTES = Math.ceil((AVATAR_MAX_BYTES * 4) / 3) + 1024;
export const MAX_SMALL_BODY_BYTES = 4 * 1024;
const TOO_LARGE = "送った内容が大きすぎます。小さい写真を選んでください。";

async function readJson(request: NextRequest, max: number): Promise<{ ok: true; value: unknown } | { ok: false; response: NextResponse }> {
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declared) && declared > max) return { ok: false, response: fail(413, TOO_LARGE) };
  const raw = await request.text();
  if (Buffer.byteLength(raw, "utf8") > max) return { ok: false, response: fail(413, TOO_LARGE) };
  try {
    return { ok: true, value: JSON.parse(raw) };
  } catch {
    return { ok: true, value: null };
  }
}

async function reply(profile: Profile) {
  return NextResponse.json({ name: profile.name, avatar_url: await avatarUrl(profile.avatarPath), notify_mail: profile.notifyMail, version: profile.version });
}

async function guard(request: NextRequest, write: boolean) {
  const user = await currentUser();
  if (!user) return { error: fail(401, "ログインの期限が切れました。もう一度ログインしてください。") };
  if (write && !sameOrigin(request)) return { error: fail(403, "この操作はできません。画面を読み直してください。") };
  return { user };
}

export async function GET(request: NextRequest) {
  const g = await guard(request, false);
  if ("error" in g) return g.error;
  return reply(await db().begin((tx) => getProfile(tx, g.user.id)));
}

const patchSchema = z.union([
  z.object({ version: z.number().int().min(0), name: profileNameSchema }),
  z.object({ version: z.number().int().min(0), notify_mail: z.boolean() }),
]);

export async function PATCH(request: NextRequest) {
  const g = await guard(request, true);
  if ("error" in g) return g.error;
  const read = await readJson(request, MAX_SMALL_BODY_BYTES);
  if (!read.ok) return read.response;
  const parsed = patchSchema.safeParse(read.value);
  if (!parsed.success) return fail(400, parsed.error.issues[0]?.message ?? "入力の形が違います。");
  try {
    const body = parsed.data;
    const profile = await db().begin((tx) => ("name" in body ? saveName(tx, g.user.id, body.version, body.name) : setNotifyMail(tx, g.user.id, body.version, body.notify_mail)));
    return reply(profile);
  } catch (error) {
    if (error instanceof ProfileConflictError) return fail(409, CONFLICT);
    throw error;
  }
}

const putSchema = z.object({ version: z.number().int().min(0), image_base64: z.string().max(Math.ceil((AVATAR_MAX_BYTES * 4) / 3) + 8).regex(/^[A-Za-z0-9+/]+={0,2}$/) });

export async function PUT(request: NextRequest) {
  const g = await guard(request, true);
  if ("error" in g) return g.error;
  const read = await readJson(request, MAX_PHOTO_BODY_BYTES);
  if (!read.ok) return read.response;
  const parsed = putSchema.safeParse(read.value);
  if (!parsed.success) return fail(400, AVATAR_PROBLEM_MESSAGES.not_image);
  const bytes = new Uint8Array(Buffer.from(parsed.data.image_base64, "base64"));
  const checked = checkAvatar(bytes);
  if (!checked.ok) return fail(400, AVATAR_PROBLEM_MESSAGES[checked.problem]);
  const path = avatarPath(g.user.id, randomUUID(), checked.info.type);
  try {
    await putAvatar(path, bytes, AVATAR_CONTENT_TYPES[checked.info.type]);
  } catch {
    return fail(502, "写真を置けませんでした。少し待ってから、もう一度選んでください。");
  }
  try {
    const { profile, before } = await db().begin((tx) => setAvatarPath(tx, g.user.id, parsed.data.version, path));
    if (before) await removeAvatar(before).catch(() => undefined);
    return reply(profile);
  } catch (error) {
    await removeAvatar(path).catch(() => undefined);
    if (error instanceof ProfileConflictError) return fail(409, CONFLICT);
    throw error;
  }
}

export async function DELETE(request: NextRequest) {
  const g = await guard(request, true);
  if ("error" in g) return g.error;
  const version = Number(request.nextUrl.searchParams.get("version"));
  if (!Number.isInteger(version) || version < 0) return fail(400, "入力の形が違います。");
  try {
    const { profile, before } = await db().begin((tx) => setAvatarPath(tx, g.user.id, version, null));
    if (before) await removeAvatar(before).catch(() => undefined);
    return reply(profile);
  } catch (error) {
    if (error instanceof ProfileConflictError) return fail(409, CONFLICT);
    throw error;
  }
}
