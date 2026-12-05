import { describe, expect, it } from "vitest";
import { cardSpeech } from "./card-speech";

describe("カードの読み上げ文", () => {
  it("店名・ジャンル・距離・値段・タグ・注意の順に、記号を言葉にして読む", () => {
    expect(
      cardSpeech({
        name: "越前そば見吉屋",
        genre: "レストラン",
        travel: "徒歩約4分",
        price: "¥¥",
        badge: null,
        tags: ["越前おろしそば", "座敷"],
        caution: "現金のみ",
      }),
    ).toBe("越前そば見吉屋。レストラン。歩いて約4分。値段はふつう。特徴、越前おろしそば、座敷。注意、現金のみ。");
  });

  it("絵文字は読まない・ないものは飛ばす", () => {
    expect(
      cardSpeech({
        name: "鳥せい",
        genre: "焼き鳥",
        travel: null,
        statusText: "営業中",
        price: null,
        badge: "まもなく閉店 21:00",
        tags: ["🧒 こども向き"],
        caution: null,
      }),
    ).toBe("鳥せい。焼き鳥。営業中。まもなく閉店 21:00。特徴、こども向き。");
  });
});
