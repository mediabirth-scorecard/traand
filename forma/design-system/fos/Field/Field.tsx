"use client";

import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { Lamp } from "../Lamp/Lamp";
import { cx } from "../_internal/util";
import styles from "./Field.module.css";

export { FOS_FIELD_VERSION } from "./version";

type FieldCommon = {
  /** 名前（label 12px・ink）。欄の上に必ず出す。欄の中だけに名前を置かない */
  label: string;
  /** 誤りの文（「何が起きたか＋どうすればよいか」・です・ます調）。渡すと枠が stop-ink になり、下に Lamp と文が出る */
  error?: string;
  className?: string;
};

function useFieldIds(id: string | undefined) {
  const auto = useId();
  const base = id ?? `fos-field-${auto.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return { id: base, errorId: `${base}-err`, unitId: `${base}-unit` };
}

function Shell({
  label,
  error,
  disabled,
  id,
  errorId,
  className,
  multiline,
  children,
}: FieldCommon & { disabled?: boolean; id: string; errorId: string; multiline?: boolean; children: ReactNode }) {
  return (
    <div className={cx(styles.field, error && styles.error, disabled && styles.disabled, className)} data-fos="Field">
      <label className={styles.label} htmlFor={id}>
        {label}
      </label>
      <div className={cx(styles.box, multiline && styles.multiline)}>{children}</div>
      {error ? (
        <div className={styles.message} id={errorId}>
          <Lamp status="stop" size="sm" ariaLabel="誤り" />
          <span>{error}</span>
        </div>
      ) : null}
    </div>
  );
}

export type FieldProps = FieldCommon &
  Omit<InputHTMLAttributes<HTMLInputElement>, "className"> & {
    /** 欄の右の単位（「円」） */
    suffix?: string;
    /** 数（金額・回数）：等幅・右寄せ・数字のキーボード。値は円の整数・税抜 */
    numeric?: boolean;
  };

/**
 * 1行の入力欄（DS v18 Field）。名前を上に、誤りを下に置く。高さ 44px、line-strong の枠（3:1 以上）、焦点で ink の枠と focus-ring。
 * 形の確かめはサーバーの zod と同じ型で行う（画面だけで確かめたことにしない）。
 */
export function Field({ label, error, suffix, numeric = false, className, id: idProp, disabled, ...rest }: FieldProps) {
  const { id, errorId, unitId } = useFieldIds(idProp);
  return (
    <Shell label={label} error={error} disabled={disabled} id={id} errorId={errorId} className={className}>
      <input
        inputMode={numeric ? "numeric" : undefined}
        {...rest}
        id={id}
        disabled={disabled}
        className={cx(styles.control, numeric && styles.num)}
        aria-invalid={error ? true : undefined}
        aria-describedby={cx(rest["aria-describedby"], suffix && unitId, error && errorId) || undefined}
      />
      {/* 単位は欄の説明として読む（「値段 編集 円」） */}
      {suffix ? (
        <span className={styles.suffix} id={unitId}>
          {suffix}
        </span>
      ) : null}
    </Shell>
  );
}

export type SelectOption = { value: string; label: string; disabled?: boolean };

export type SelectFieldProps = FieldCommon &
  Omit<SelectHTMLAttributes<HTMLSelectElement>, "className" | "children" | "multiple"> & {
    options: SelectOption[];
    /** 何も選んでいないときの1行目（「選んでください」は使わず、名詞で「指名なし」など）。渡すと value="" の行を足す */
    placeholder?: string;
  };

/**
 * 選ぶ欄（第19版に足す案：画面の型の設計 D2）。数が多く（7 を超える）、画面に並べると読みにくいときだけ使う。
 * 7 以下なら Choice を並べる。見た目は Field と同じ箱に、右の矢印。
 */
export function SelectField({ label, error, options, placeholder, className, id: idProp, disabled, ...rest }: SelectFieldProps) {
  const { id, errorId } = useFieldIds(idProp);
  return (
    <Shell label={label} error={error} disabled={disabled} id={id} errorId={errorId} className={className}>
      <select
        {...rest}
        id={id}
        disabled={disabled}
        className={cx(styles.control, styles.select)}
        aria-invalid={error ? true : undefined}
        aria-describedby={cx(rest["aria-describedby"], error && errorId) || undefined}
      >
        {placeholder !== undefined ? <option value="">{placeholder}</option> : null}
        {options.map((o) => (
          <option key={o.value} value={o.value} disabled={o.disabled}>
            {o.label}
          </option>
        ))}
      </select>
      <svg className={styles.chevron} viewBox="0 0 16 16" aria-hidden="true" focusable="false">
        <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth={1.75} />
      </svg>
    </Shell>
  );
}

export type TextareaFieldProps = FieldCommon &
  Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "className"> & {
    /** 見せる行の数（既定 4） */
    rows?: number;
  };

/** 数行の入力欄（差し戻しの理由・メモ）。見た目は Field と同じ。高さは rows で決め、勝手に伸び縮みさせない */
export function TextareaField({ label, error, rows = 4, className, id: idProp, disabled, ...rest }: TextareaFieldProps) {
  const { id, errorId } = useFieldIds(idProp);
  return (
    <Shell label={label} error={error} disabled={disabled} id={id} errorId={errorId} className={className} multiline>
      <textarea
        {...rest}
        rows={rows}
        id={id}
        disabled={disabled}
        className={cx(styles.control, styles.textarea)}
        aria-invalid={error ? true : undefined}
        aria-describedby={cx(rest["aria-describedby"], error && errorId) || undefined}
      />
    </Shell>
  );
}
