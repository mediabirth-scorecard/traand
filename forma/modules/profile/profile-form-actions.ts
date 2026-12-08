import { AVATAR_PROBLEM_MESSAGES, AVATAR_SEND_PX } from "./avatar-image";

// 基本モジュール「プロフィール」：自分の名前・写真・通知の受け取り方を保存する、見た目の無い道（書き換えない）。
// profile-form.tsx から切り出した（FORMA のカード LOOK-ZERO-E）。見た目（JSX・CSS・デザインシステムの部品）と react はここで読まない。
// フック useProfileForm は use-profile-form.ts（use client の印つき）にある。
// どんな見た目の「自分」の画面からも useProfileForm を呼べば、同じ窓口（/api/me）・同じ言葉・同じ動きで保存できる：
// - 写真・名前・「メールで受け取る」は押した直後に変え（楽観的）、失敗したら前に戻して、その所の結果に理由を入れる。入れた名前は消さない
// - 窓口に送るのはいつも読んだときの版（version）。窓口が版の食い違いを断る
// - 結果の文（saved・error）は所ごと（写真・名前・メール）に分けて返す。どこに出すかは画面が決める

export type ProfileState = { name: string | null; avatarUrl: string | null; notifyMail: boolean; version: number };
export type ProfileStatus = { kind: "saved" | "error"; text: string } | null;
export type ProfileBusy = "photo" | "name" | "mail" | null;
export type ProfileReply = { name: string | null; avatar_url: string | null; notify_mail: boolean; version: number };
export type ProfileCallResult = { ok: true; data: ProfileReply } | { ok: false; message: string };
export type ProfileCall = (method: string, body?: unknown, query?: string) => Promise<ProfileCallResult>;

export const PROFILE_FALLBACK_MESSAGE = "うまくいきませんでした。もう一度試してください。";
export const PROFILE_OFFLINE_MESSAGE = "つながりませんでした。通信を確かめてから、もう一度試してください。";

/** 窓口 /api/me を呼ぶ。失敗は画面にそのまま出せる日本語にして返す（投げない） */
export async function callProfileApi(method: string, body?: unknown, query = "", send: typeof fetch = fetch): Promise<ProfileCallResult> {
  try {
    const res = await send(`/api/me${query}`, {
      method,
      headers: body === undefined ? { Accept: "application/json" } : { Accept: "application/json", "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: "same-origin",
      cache: "no-store",
    });
    const json = (await res.json().catch(() => null)) as (ProfileReply & { error?: { message?: string } }) | null;
    if (!res.ok || !json) return { ok: false, message: json?.error?.message ?? PROFILE_FALLBACK_MESSAGE };
    return { ok: true, data: json };
  } catch {
    return { ok: false, message: PROFILE_OFFLINE_MESSAGE };
  }
}

/** 選んだ写真を真ん中の正方形に切り、AVATAR_SEND_PX の JPEG にして base64 で返す（ブラウザの中だけで動く） */
export async function squareJpeg(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = AVATAR_SEND_PX;
  canvas.height = AVATAR_SEND_PX;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, AVATAR_SEND_PX, AVATAR_SEND_PX);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
  if (!blob) throw new Error("toBlob");
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

/** 画面が読む値：今の中身（state）・入れている名前（name）・動いている所（busy）・所ごとの結果 */
export type ProfileFormModel = {
  state: ProfileState;
  name: string;
  busy: ProfileBusy;
  photoStatus: ProfileStatus;
  nameStatus: ProfileStatus;
  mailStatus: ProfileStatus;
};

export function initialProfileModel(initial: ProfileState): ProfileFormModel {
  return { state: initial, name: initial.name ?? "", busy: null, photoStatus: null, nameStatus: null, mailStatus: null };
}

/** 画面に出す名前（名前が無ければメール） */
export const profileShownName = (state: ProfileState, email: string): string => state.name ?? email;

/** 名前を変えた所の数（保存する所が無ければ 0。前後の空白は数えない） */
export const profileNameDirty = (model: Pick<ProfileFormModel, "name" | "state">): 0 | 1 => (model.name.trim() === (model.state.name ?? "") ? 0 : 1);

const fromReply = (d: ProfileReply): ProfileState => ({ name: d.name, avatarUrl: d.avatar_url, notifyMail: d.notify_mail, version: d.version });

/** 窓口と写真の形の作り物を差しかえる口（試験と、別の窓口を使う画面のため） */
export type ProfileFormDeps = { call?: ProfileCall; toJpeg?: (file: File) => Promise<string> };

export type ProfileFormActions = {
  /** 名前を入れる（前の名前の結果があれば消す） */
  changeName: (value: string) => void;
  /** 選んだ写真に替える（無ければ何もしない） */
  pickPhoto: (file: File | undefined) => Promise<void>;
  removePhoto: () => Promise<void>;
  saveName: () => Promise<void>;
  toggleMail: (on: boolean) => Promise<void>;
};

/**
 * 保存の動き（React に頼らない。get は今の値、set は値の一部を替える）。
 * call は窓口（既定は callProfileApi）、toJpeg は写真を送る形にする関数（既定は squareJpeg）。試験はここに作り物を渡す
 */
export function profileFormActions(
  get: () => ProfileFormModel,
  set: (patch: Partial<ProfileFormModel>) => void,
  deps: ProfileFormDeps = {},
): ProfileFormActions {
  const call = deps.call ?? ((method: string, body?: unknown, query?: string) => callProfileApi(method, body, query));
  const toJpeg = deps.toJpeg ?? squareJpeg;
  return {
    changeName(value) {
      set(get().nameStatus ? { name: value, nameStatus: null } : { name: value });
    },
    async pickPhoto(file) {
      if (!file) return;
      const before = get().state;
      set({ photoStatus: null, busy: "photo" });
      let base64: string;
      try {
        base64 = await toJpeg(file);
      } catch {
        set({ busy: null, photoStatus: { kind: "error", text: AVATAR_PROBLEM_MESSAGES.not_image } });
        return;
      }
      const preview = `data:image/jpeg;base64,${base64}`;
      set({ state: { ...before, avatarUrl: preview } });
      const result = await call("PUT", { version: before.version, image_base64: base64 });
      set({ busy: null });
      if (!result.ok) {
        set({ state: before, photoStatus: { kind: "error", text: result.message } });
        return;
      }
      set({ state: fromReply({ ...result.data, avatar_url: result.data.avatar_url ?? preview }), photoStatus: { kind: "saved", text: "替えました" } });
    },
    async removePhoto() {
      const before = get().state;
      set({ busy: "photo", state: { ...before, avatarUrl: null } });
      const result = await call("DELETE", undefined, `?version=${before.version}`);
      set({ busy: null });
      if (!result.ok) {
        set({ state: before, photoStatus: { kind: "error", text: result.message } });
        return;
      }
      set({ state: fromReply(result.data), photoStatus: { kind: "saved", text: "外しました" } });
    },
    async saveName() {
      const { state: before, name } = get();
      set({ nameStatus: null, busy: "name", state: { ...before, name: name.trim() } });
      const result = await call("PATCH", { version: before.version, name });
      set({ busy: null });
      if (!result.ok) {
        set({ state: before, nameStatus: { kind: "error", text: result.message } });
        return;
      }
      set({ state: fromReply(result.data), nameStatus: { kind: "saved", text: "保存しました" } });
    },
    async toggleMail(on) {
      const before = get().state;
      set({ mailStatus: null, busy: "mail", state: { ...before, notifyMail: on } });
      const result = await call("PATCH", { version: before.version, notify_mail: on });
      set({ busy: null });
      if (!result.ok) {
        set({ state: before, mailStatus: { kind: "error", text: result.message } });
        return;
      }
      set({ state: fromReply(result.data), mailStatus: { kind: "saved", text: "保存しました" } });
    },
  };
}

/** 値を持つ入れ物（React に頼らない）。useProfileForm（use-profile-form.ts）が1つ作って読む。試験はこれを直に動かす */
export function createProfileForm(initial: ProfileState, deps: ProfileFormDeps = {}) {
  let model = initialProfileModel(initial);
  const listeners = new Set<() => void>();
  const get = () => model;
  const set = (patch: Partial<ProfileFormModel>) => {
    model = { ...model, ...patch };
    for (const listener of listeners) listener();
  };
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };
  return { get, subscribe, actions: profileFormActions(get, set, deps) };
}
