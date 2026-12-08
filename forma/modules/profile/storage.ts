import { supabaseForRequest } from "@/forma/modules/login/supabase";
import { AVATAR_BUCKET, AVATAR_URL_SECONDS } from "./avatar-image";

// 基本モジュール「プロフィール」：写真を Storage の avatars（非公開）に置く・消す・見る住所を作る（書き換えない）。
// 押した本人のセッションで呼ぶ。置ける・見られる・消せるのは自分のフォルダだけ（0004_profiles の決まり）。鍵（service_role）は使わない
export class AvatarStorageError extends Error {}

const bucket = async () => (await supabaseForRequest()).storage.from(AVATAR_BUCKET);

export async function putAvatar(path: string, bytes: Uint8Array, contentType: string): Promise<void> {
  const { error } = await (await bucket()).upload(path, bytes, { contentType, upsert: false, cacheControl: "3600" });
  if (error) throw new AvatarStorageError("upload failed");
}

export async function removeAvatar(path: string): Promise<void> {
  await (await bucket()).remove([path]);
}

export async function avatarUrl(path: string | null): Promise<string | null> {
  if (!path) return null;
  const { data, error } = await (await bucket()).createSignedUrl(path, AVATAR_URL_SECONDS);
  return error || !data ? null : data.signedUrl;
}
