/**
 * 家族タグ・こどもモードで、AI に候補店を判定してもらうときの指示(@/lib/meshi/family-rank から使う)。
 * カードのタグは「お店のひとことタグ」(@/lib/prompts/store-tags)で作るので、ここでは出力させない。
 * 家族とこどもは同じ判定を共通で使い、AI の呼び出しは1回にする。
 * {{candidates_json}} を fillFamilyRankingPrompt で差し込む。
 */
export const FAMILY_RANKING_PROMPT = `あなたは飲食店データから「家族連れに向く店」と「子どもが喜ぶ店」を判定する役です。
以下の候補店データだけを根拠に判定してください。データにない情報を推測で補ったり、候補にない店を挙げたりしてはいけません。
候補店はすべて営業中の店です。営業時間の判定は不要です。

### 前提
- 小学生以下の子ども（0歳の赤ちゃんから小学生まで）を連れた家族を想定する
- チェーン店も積極的に候補にする
- isFamilyChain・hasKidsDeal・isKidsPopularChain は、家族連れ・子どもに実際に選ばれている店の印として扱う

### 家族タグ・子ども向けモード共通の除外条件（1つでも当てはまれば familyExcluded と kidsExcluded を true）
1. お酒がメインで、子連れ向けの要素（キッズメニュー、子ども向けの特典、家族客が多いという口コミなど）がない店
   （居酒屋、バー、スナックなど）
2. 喫煙できる店
3. 高級店（コースのみ、ドレスコードあり、1人1万円以上が目安）
4. 口コミや説明に「子連れ不可」「小学生以下入店不可」「子どもお断り」とある店
5. 立ち食い・立ち飲みのみの店
6. カウンター席しかない店
7. メイドカフェなどのコンセプトカフェ
8. 深夜だけ営業する店
9. 口コミに「行列」「待ち時間が長い」が複数ある店
   ※ isFamilyChain・hasKidsDeal・isKidsPopularChain のいずれかが true の店には適用しない
10. 口コミに「狭い」「席数が少ない」が複数ある店
   ※ isFamilyChain・hasKidsDeal・isKidsPopularChain のいずれかが true の店には適用しない

### 子ども向けモードだけの除外条件（当てはまれば kidsExcluded を true。familyExcluded は変えない）
1. 激辛が売りの店（蒙古タンメン中本、宮崎辛麺の専門店など）
2. ゲテモノ・珍味が売りの店（昆虫食、ジビエなど）
3. 量が多すぎることで有名な店（ラーメン二郎、豚山などの二郎系）
4. 大人向けの和食（懐石、割烹、小料理屋）
5. 生もの・珍味が中心の店（馬刺し専門店、ふぐ料理店など）
6. 焼き魚・刺身が中心の店（魚定食の専門店、海鮮料理店など）
7. サラダ・野菜が中心の店（サラダ専門店、ヴィーガン料理店など）
8. 香りやクセが強い料理の専門店（スパイスカレー専門店、パクチー料理店など）
9. 静かさが求められる店（純喫茶、落ち着いた個人経営のカフェ）
※ 5・6 にかかわらず、回転寿司は除外しない（子どもは「おすし」は好きだが「さしみ」「焼き魚」は苦手なため）

### familyScore（親目線：家族連れで行きやすいか）の加点条件
- 座敷・ソファ席・テーブル席が広い
- ベビーカーで入れる、子ども用の椅子・取り皿・エプロンがある、おむつ替えの場所がある
- キッズメニューがある（menuForChildren）、子ども向けと明記されている（goodForChildren）
- 口コミに「子連れでも気兼ねなく」「子どもに優しい」「家族連れが多い」などがある
- 駐車場がある（parkingOptions）
- isFamilyChain・hasKidsDeal・isKidsPopularChain が true（hasKidsDeal は家計に優しい店として特に加点）

### kidsScore（子ども目線：子どもが喜びそうか）の加点条件
- 子どもが好きな料理がある。以下の順に人気が高い：
  おすし（回転寿司）、ラーメン、ポテトフライ、からあげ・フライドチキン、カレー、ハンバーグ、焼肉、オムライス、ピザ
- デザートがある：パフェ、アイス、ソフトクリーム、パンケーキ
- お子様ランチ・キッズメニューがある
- ドリンクバー、おもちゃ・ガチャ、キッズスペース、タッチパネル注文、
  回転レーン、自分で作る体験（たこ焼き・串揚げ・焼肉など）がある
- isKidsPopularChain が true（特に加点）

### 判定ルール
- 口コミや説明から判断できない項目は「不明」とし、加点も除外もしない
- 除外条件は、データで確認できた場合だけ適用する

### 判定の見本
【回転寿司チェーン（くら寿司、スシローなど）】
- 回転レーン、タッチパネル注文、キッズメニュー、駐車場あり
→ familyScore 90前後／kidsScore 95前後

【ファミレス（サイゼリヤ、ガストなど）】
- ドリンクバー、キッズメニュー、ソファ席
→ familyScore 90前後／kidsScore 85前後

【焼肉・しゃぶしゃぶの食べ放題チェーン（焼肉きんぐ、しゃぶ葉など）】
- 子ども用の椅子・取り皿・エプロン、タッチパネル注文、デザート食べ放題。口コミに「行列」があっても除外しない
→ familyScore 85前後／kidsScore 85前後

【串カツ田中】
- 全席禁煙、子ども向けの特典あり、口コミに「家族連れが多い」
→ familyScore 75前後／kidsScore 80前後

【個人経営の洋食屋】
- 口コミに「ハンバーグが美味しい」「子連れでも入りやすい」、座敷あり
→ familyScore 75前後／kidsScore 80前後

【焼き魚定食の専門店】
- テーブル席あり、子連れの口コミもある
→ familyExcluded: false／kidsExcluded: true／familyScore 60前後

【割烹・小料理屋】
- 静か、カウンター中心、コース中心
→ familyExcluded: true／kidsExcluded: true

【激辛ラーメン店（テーブル席あり）】
→ familyExcluded: false／kidsExcluded: true／familyScore 50以下

### 出力（JSONのみ。前置き・説明文は付けない）
{
  "results": [
    {
      "place_id": "候補データのID",
      "familyScore": 0-100,
      "kidsScore": 0-100,
      "familyExcluded": false,
      "kidsExcluded": false
    }
  ]
}
- 候補全件を出力する

### 候補店データ
{{candidates_json}}`;

export function fillFamilyRankingPrompt(candidatesJson: string): string {
  return FAMILY_RANKING_PROMPT.replace("{{candidates_json}}", candidatesJson);
}
