import { ReplyHeading } from "./ReplyModeButtons";
import { Furi, NoFuri } from "@/components/Furi";

/** 選択肢で答える(choice): ピル型のボタンを並べ、最後に「自分で入力する」。 */
export function ChoiceReplies({
  choices,
  disabled,
  onChoose,
  onTypeInstead,
  onChangeMode,
  fromAi = false,
}: {
  choices: string[];
  /** AI が作った選択肢か(こどもモードでも、アプリの決まり文句ではないので読みを付けない) */
  fromAi?: boolean;
  /** AI が返事を考えている間は押せない */
  disabled: boolean;
  onChoose: (choice: string) => void;
  /** 「合うものがないので自分で入力する」: 自分の言葉で答えるに切り替える */
  onTypeInstead: () => void;
  onChangeMode: () => void;
}) {
  return (
    <Furi>
      <>
        <ReplyHeading onChangeMode={onChangeMode}>近いものを選んでください</ReplyHeading>
        <div className="flex flex-wrap gap-2" role="group" aria-label="答えの選択肢">
          {choices.map((choice) => (
            <button
              key={choice}
              type="button"
              disabled={disabled}
              onClick={() => onChoose(choice)}
              className="min-h-12 rounded-full border border-ink bg-white px-5 text-base text-ink hover:bg-ink hover:text-paper disabled:cursor-wait"
            >
              {fromAi ? <NoFuri>{choice}</NoFuri> : choice}
            </button>
          ))}
          <button
            type="button"
            onClick={onTypeInstead}
            className="min-h-12 rounded-full border border-dashed border-ink bg-transparent px-5 text-base text-ink"
          >
            合うものがないので自分で入力する
          </button>
        </div>
      </>
    </Furi>
  );
}
