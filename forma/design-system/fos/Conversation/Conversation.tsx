import type { ReactNode } from "react";
import { Button } from "../Button/Button";
import { Lamp } from "../Lamp/Lamp";
import { cx } from "../_internal/util";
import styles from "./Conversation.module.css";

export { FOS_CONVERSATION_VERSION } from "./version";

export type ConversationMessage = {
  id: string;
  /** ai＝AI の言葉／me＝人の答え */
  from: "ai" | "me";
  text: string;
};

export type ConversationOption = { value: string; label: string };

export type ConversationQuestion = {
  /** AI の問い（1文。です・ます調） */
  text: string;
  /** 答えの候補（2〜4。押すと onPick に value が来る）。候補の外の答えは input で */
  options: readonly ConversationOption[];
  onPick?: (value: string) => void;
  /** 答えを送って返事を待つ間（候補を押せなくする） */
  busy?: boolean;
};

export type ConversationDecided = {
  key: string;
  /** 短い呼び名（10字前後） */
  label: string;
  /** 決まった中身（1行。全文は開いた時だけ） */
  value?: string;
  /** done＝決まった／ai＝AI がまとめている／idle＝まだ（既定 done） */
  state?: "done" | "ai" | "idle";
};

export type ConversationProps = {
  /** 会話の名前（読み上げ。既定「AI と話す」） */
  label?: string;
  messages: readonly ConversationMessage[];
  /** いまの AI の問いと答えの候補（無ければ問いを出さない） */
  question?: ConversationQuestion;
  /** 候補の外の答えを書く欄（Field と送るボタン）。使う側が組む */
  input?: ReactNode;
  /** 右に育つ「決まったこと」 */
  decided: readonly ConversationDecided[];
  /** 決まったことの題（既定「決まったこと」） */
  decidedTitle?: string;
  /** 全部でいくつ決めるか（「3 / 9」と出す。無ければ数だけ） */
  decidedTotal?: number;
  className?: string;
};

/** AI の問い＋答えの候補ボタン（会話の中でも、単独でも使う）。候補は弱いボタン（主の操作は画面の別の所に1つ） */
export function ConversationAsk({ text, options, onPick, busy = false }: ConversationQuestion) {
  return (
    <div className={styles.ask} role="group" aria-label={text} data-fos="ConversationAsk">
      <p className={styles.askText}>
        <span className={styles.who} aria-hidden="true">
          AI
        </span>
        {text}
      </p>
      <div className={styles.options}>
        {options.map((o) => (
          <Button key={o.value} size="sm" busy={busy} onClick={onPick ? () => onPick(o.value) : undefined}>
            {o.label}
          </Button>
        ))}
      </div>
    </div>
  );
}

/**
 * AI と話す（第19版）。左に会話（AI の言葉と人の答え、いまの問い＋候補ボタン）、右に「決まったこと」が育つ。
 * 9項目の全文を並べない。人は候補を押すか1行で答えるだけで、まとめるのは AI（決まったことは短い呼び名と1行）。
 * 狭い画面では「決まったこと」が会話の上に出る（題を押すと畳める）
 */
export function Conversation({ label = "AI と話す", messages, question, input, decided, decidedTitle = "決まったこと", decidedTotal, className }: ConversationProps) {
  const done = decided.filter((d) => (d.state ?? "done") === "done").length;
  const count = decidedTotal ? `${done} / ${decidedTotal}` : `${done}`;
  return (
    <div className={cx(styles.conversation, className)} data-fos="Conversation">
      <section className={styles.talk} aria-label={label}>
        <ol className={styles.log} role="log" aria-live="polite">
          {messages.map((m) => (
            <li key={m.id} className={cx(styles.message, m.from === "me" ? styles.me : styles.ai)}>
              {m.from === "ai" ? (
                <span className={styles.who} aria-hidden="true">
                  AI
                </span>
              ) : null}
              <span className={styles.bubble}>
                <span className={styles.hidden}>{m.from === "ai" ? "AI：" : "あなた："}</span>
                {m.text}
              </span>
            </li>
          ))}
        </ol>
        {question ? <ConversationAsk {...question} /> : null}
        {input ? <div className={styles.input}>{input}</div> : null}
      </section>
      <details className={styles.decided} open>
        <summary className={styles.decidedHead}>
          <span className={styles.decidedTitle}>{decidedTitle}</span>
          <span className={styles.decidedCount}>{count}</span>
        </summary>
        <ul className={styles.decidedList}>
          {decided.map((d) => (
            <li key={d.key} className={styles.decidedItem}>
              <Lamp status={d.state ?? "done"} size="xs" />
              <span className={styles.decidedLabel}>{d.label}</span>
              {d.value ? <span className={styles.decidedValue}>{d.value}</span> : null}
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
