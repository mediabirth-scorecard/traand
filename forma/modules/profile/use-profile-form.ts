"use client";

import { useState, useSyncExternalStore } from "react";
import { createProfileForm, profileNameDirty, profileShownName, type ProfileFormActions, type ProfileFormDeps, type ProfileFormModel, type ProfileState } from "./profile-form-actions";

// 基本モジュール「プロフィール」：「自分」の画面の、見た目の無いフック（書き換えない。FORMA のカード LOOK-ZERO-E）。
// 見た目（JSX・CSS・デザインシステムの部品）はここに置かない。保存の動き（窓口・楽観的に変えて戻す・結果の文）は profile-form-actions.ts（react を読まない）にある
export type { ProfileBusy, ProfileFormActions, ProfileFormDeps, ProfileFormModel, ProfileState, ProfileStatus } from "./profile-form-actions";

/**
 * 「自分」の画面の見た目の無いフック。返す値を、画面がどんな見た目の部品にもつなぐ。
 * dirty は名前を変えた所の数、shown は画面に出す名前（名前が無ければメール）。
 * initial と deps は最初に描いたときだけ効く（入れ物はその時に1つ作る。後から渡し直しても替わらない。替えるときは key で描き直す）
 */
export function useProfileForm(
  email: string,
  initial: ProfileState,
  deps?: ProfileFormDeps,
): ProfileFormModel & ProfileFormActions & { dirty: 0 | 1; shown: string } {
  const [form] = useState(() => createProfileForm(initial, deps));
  const model = useSyncExternalStore(form.subscribe, form.get, form.get);
  return { ...model, ...form.actions, dirty: profileNameDirty(model), shown: profileShownName(model.state, email) };
}
