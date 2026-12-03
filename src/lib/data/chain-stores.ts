// 直観メシ チェーン店マスタ（自動生成: build_chains.py）。直すときは chains.txt を編集して再生成する
export type ChainStore = {
  name: string;
  category: string;
  region: string;
  /** prefix=店名の先頭で一致し、直後が空白・括弧か終わり / contains=店名のどこかに含まれれば一致 */
  match: "prefix" | "contains";
  /** normalizeStoreName() 済みの照合用文字列 */
  patterns: string[];
};

export const CHAIN_STORES: ChainStore[] = [
  {
    "name": "すき家",
    "category": "牛丼・丼",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "sukiya",
      "すき家"
    ]
  },
  {
    "name": "吉野家",
    "category": "牛丼・丼",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "yoshinoya",
      "吉野家"
    ]
  },
  {
    "name": "松屋",
    "category": "牛丼・丼",
    "region": "全国",
    "match": "prefix",
    "patterns": [
      "matsuya",
      "松屋"
    ]
  },
  {
    "name": "なか卯",
    "category": "牛丼・丼",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "nakau",
      "なか卯"
    ]
  },
  {
    "name": "天丼てんや",
    "category": "牛丼・丼",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "天丼てんや"
    ]
  },
  {
    "name": "伝説のすた丼屋",
    "category": "牛丼・丼",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "sutadon",
      "すた丼"
    ]
  },
  {
    "name": "松のや",
    "category": "とんかつ・定食",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "matsunoya",
      "松のや",
      "松乃家"
    ]
  },
  {
    "name": "かつや",
    "category": "とんかつ・定食",
    "region": "全国",
    "match": "prefix",
    "patterns": [
      "katsuya",
      "かつや"
    ]
  },
  {
    "name": "とんかつ新宿さぼてん",
    "category": "とんかつ・定食",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "saboten",
      "さぼてん"
    ]
  },
  {
    "name": "やよい軒",
    "category": "とんかつ・定食",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "yayoiken",
      "やよい軒"
    ]
  },
  {
    "name": "大戸屋",
    "category": "とんかつ・定食",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "ohtoya",
      "ootoya",
      "大戸屋"
    ]
  },
  {
    "name": "丸亀製麺",
    "category": "うどん・そば",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "marugame",
      "丸亀製麺"
    ]
  },
  {
    "name": "はなまるうどん",
    "category": "うどん・そば",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "hanamaruudon",
      "はなまるうどん"
    ]
  },
  {
    "name": "資さんうどん",
    "category": "うどん・そば",
    "region": "九州中心",
    "match": "contains",
    "patterns": [
      "sukesan",
      "資さんうどん"
    ]
  },
  {
    "name": "名代 富士そば",
    "category": "うどん・そば",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "fujisoba",
      "富士そば"
    ]
  },
  {
    "name": "ゆで太郎",
    "category": "うどん・そば",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "yudetaro",
      "ゆで太郎"
    ]
  },
  {
    "name": "杵屋",
    "category": "うどん・そば",
    "region": "全国",
    "match": "prefix",
    "patterns": [
      "kineya",
      "杵屋"
    ]
  },
  {
    "name": "スシロー",
    "category": "回転寿司",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "sushiro",
      "スシロー"
    ]
  },
  {
    "name": "はま寿司",
    "category": "回転寿司",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "hamasushi",
      "hamazushi",
      "はま寿司"
    ]
  },
  {
    "name": "くら寿司",
    "category": "回転寿司",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "kurasushi",
      "kurazushi",
      "くら寿司",
      "無添くら寿司"
    ]
  },
  {
    "name": "かっぱ寿司",
    "category": "回転寿司",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "kappasushi",
      "kappazushi",
      "かっぱ寿司"
    ]
  },
  {
    "name": "元気寿司",
    "category": "回転寿司",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "genkisushi",
      "元気寿司"
    ]
  },
  {
    "name": "魚べい",
    "category": "回転寿司",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "uobei",
      "魚べい"
    ]
  },
  {
    "name": "がってん寿司",
    "category": "回転寿司",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "gattensushi",
      "がってん寿司"
    ]
  },
  {
    "name": "すし銚子丸",
    "category": "回転寿司",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "choshimaru",
      "銚子丸"
    ]
  },
  {
    "name": "回転寿司みさき",
    "category": "回転寿司",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "回転寿司みさき"
    ]
  },
  {
    "name": "魚屋路",
    "category": "回転寿司",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "魚屋路"
    ]
  },
  {
    "name": "ガスト",
    "category": "ファミレス",
    "region": "全国",
    "match": "prefix",
    "patterns": [
      "gusto",
      "ガスト"
    ]
  },
  {
    "name": "ステーキガスト",
    "category": "ファミレス",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "ステーキガスト"
    ]
  },
  {
    "name": "から好し",
    "category": "ファミレス",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "から好し"
    ]
  },
  {
    "name": "サイゼリヤ",
    "category": "ファミレス",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "saizeriya",
      "サイゼリヤ"
    ]
  },
  {
    "name": "ジョイフル",
    "category": "ファミレス",
    "region": "九州中心",
    "match": "contains",
    "patterns": [
      "joyfull",
      "ジョイフル"
    ]
  },
  {
    "name": "ココス",
    "category": "ファミレス",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "cocos",
      "ココス"
    ]
  },
  {
    "name": "バーミヤン",
    "category": "ファミレス",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "bamiyan",
      "バーミヤン"
    ]
  },
  {
    "name": "ジョリーパスタ",
    "category": "ファミレス",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "jollypasta",
      "ジョリーパスタ"
    ]
  },
  {
    "name": "デニーズ",
    "category": "ファミレス",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "dennys",
      "デニーズ"
    ]
  },
  {
    "name": "ロイヤルホスト",
    "category": "ファミレス",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "royalhost",
      "ロイヤルホスト"
    ]
  },
  {
    "name": "ジョナサン",
    "category": "ファミレス",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "jonathans",
      "ジョナサン"
    ]
  },
  {
    "name": "和食さと",
    "category": "ファミレス",
    "region": "関西中心",
    "match": "contains",
    "patterns": [
      "和食さと"
    ]
  },
  {
    "name": "夢庵",
    "category": "ファミレス",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "yumean",
      "夢庵"
    ]
  },
  {
    "name": "藍屋",
    "category": "ファミレス",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "藍屋"
    ]
  },
  {
    "name": "華屋与兵衛",
    "category": "ファミレス",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "華屋与兵衛"
    ]
  },
  {
    "name": "ビッグボーイ",
    "category": "ファミレス",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "bigboy",
      "ビッグボーイ"
    ]
  },
  {
    "name": "フォルクス",
    "category": "ファミレス",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "volks",
      "フォルクス"
    ]
  },
  {
    "name": "むさしの森珈琲",
    "category": "カフェ",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "むさしの森珈琲"
    ]
  },
  {
    "name": "カレーハウスCoCo壱番屋",
    "category": "洋食・カレー",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "cocoichibanya",
      "coco壱",
      "coco壱番屋",
      "ココイチ",
      "ココ壱番屋"
    ]
  },
  {
    "name": "ハンバーグレストラン びっくりドンキー",
    "category": "洋食・カレー",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "bikkuridonkey",
      "びっくりドンキー"
    ]
  },
  {
    "name": "洋麺屋五右衛門",
    "category": "洋食・カレー",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "洋麺屋五右衛門"
    ]
  },
  {
    "name": "ペッパーランチ",
    "category": "洋食・カレー",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "pepperlunch",
      "ペッパーランチ"
    ]
  },
  {
    "name": "鎌倉パスタ",
    "category": "洋食・カレー",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "鎌倉パスタ"
    ]
  },
  {
    "name": "いきなり！ステーキ",
    "category": "洋食・カレー",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "ikinaristeak",
      "いきなりステーキ"
    ]
  },
  {
    "name": "マイカリー食堂",
    "category": "洋食・カレー",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "マイカリー食堂"
    ]
  },
  {
    "name": "ブロンコビリー",
    "category": "洋食・カレー",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "broncobilly",
      "ブロンコビリー"
    ]
  },
  {
    "name": "ステーキ宮",
    "category": "洋食・カレー",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "ステーキ宮"
    ]
  },
  {
    "name": "ゴーゴーカレー",
    "category": "洋食・カレー",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "gogocurry",
      "ゴーゴーカレー"
    ]
  },
  {
    "name": "ポムの樹",
    "category": "洋食・カレー",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "ポムの樹"
    ]
  },
  {
    "name": "カプリチョーザ",
    "category": "洋食・カレー",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "capricciosa",
      "カプリチョーザ"
    ]
  },
  {
    "name": "餃子の王将",
    "category": "ラーメン・中華",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "gyozanoohsho",
      "餃子の王将"
    ]
  },
  {
    "name": "大阪王将",
    "category": "ラーメン・中華",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "osakaohsho",
      "大阪王将"
    ]
  },
  {
    "name": "リンガーハット",
    "category": "ラーメン・中華",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "ringerhut",
      "リンガーハット"
    ]
  },
  {
    "name": "日高屋",
    "category": "ラーメン・中華",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "hidakaya",
      "日高屋",
      "熱烈中華食堂日高屋"
    ]
  },
  {
    "name": "幸楽苑",
    "category": "ラーメン・中華",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "kourakuen",
      "幸楽苑"
    ]
  },
  {
    "name": "スガキヤ",
    "category": "ラーメン・中華",
    "region": "東海中心",
    "match": "contains",
    "patterns": [
      "sugakiya",
      "スガキヤ",
      "寿がきや"
    ]
  },
  {
    "name": "来来亭",
    "category": "ラーメン・中華",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "rairaitei",
      "来来亭"
    ]
  },
  {
    "name": "丸源ラーメン",
    "category": "ラーメン・中華",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "丸源ラーメン"
    ]
  },
  {
    "name": "天下一品",
    "category": "ラーメン・中華",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "tenkaippin",
      "天下一品"
    ]
  },
  {
    "name": "田所商店",
    "category": "ラーメン・中華",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "田所商店",
      "麺場田所商店"
    ]
  },
  {
    "name": "ラーメン山岡家",
    "category": "ラーメン・中華",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "yamaokaya",
      "山岡家"
    ]
  },
  {
    "name": "らあめん花月嵐",
    "category": "ラーメン・中華",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "kagetsuarashi",
      "花月嵐"
    ]
  },
  {
    "name": "一蘭",
    "category": "ラーメン・中華",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "ichiran",
      "一蘭"
    ]
  },
  {
    "name": "一風堂",
    "category": "ラーメン・中華",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "ippudo",
      "一風堂"
    ]
  },
  {
    "name": "魁力屋",
    "category": "ラーメン・中華",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "kairikiya",
      "魁力屋"
    ]
  },
  {
    "name": "横浜家系ラーメン 町田商店",
    "category": "ラーメン・中華",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "町田商店"
    ]
  },
  {
    "name": "8番らーめん",
    "category": "ラーメン・中華",
    "region": "北陸中心",
    "match": "contains",
    "patterns": [
      "8ban",
      "8番らーめん",
      "8番ラーメン"
    ]
  },
  {
    "name": "肉汁餃子のダンダダン",
    "category": "ラーメン・中華",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "ダンダダン"
    ]
  },
  {
    "name": "牛角",
    "category": "焼肉・鍋",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "gyukaku",
      "牛角"
    ]
  },
  {
    "name": "焼肉きんぐ",
    "category": "焼肉・鍋",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "yakinikuking",
      "焼肉きんぐ"
    ]
  },
  {
    "name": "七輪焼肉安安",
    "category": "焼肉・鍋",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "七輪焼肉安安",
      "安安"
    ]
  },
  {
    "name": "安楽亭",
    "category": "焼肉・鍋",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "安楽亭"
    ]
  },
  {
    "name": "牛繁",
    "category": "焼肉・鍋",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "牛繁"
    ]
  },
  {
    "name": "焼肉ときわ亭",
    "category": "焼肉・鍋",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "ときわ亭"
    ]
  },
  {
    "name": "ワンカルビ",
    "category": "焼肉・鍋",
    "region": "関西中心",
    "match": "contains",
    "patterns": [
      "ワンカルビ"
    ]
  },
  {
    "name": "熟成焼肉いちばん",
    "category": "焼肉・鍋",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "熟成焼肉いちばん"
    ]
  },
  {
    "name": "あみやき亭",
    "category": "焼肉・鍋",
    "region": "東海中心",
    "match": "contains",
    "patterns": [
      "あみやき亭"
    ]
  },
  {
    "name": "大阪焼肉・ホルモン ふたご",
    "category": "焼肉・鍋",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "ホルモンふたご",
      "焼肉ふたご"
    ]
  },
  {
    "name": "焼肉ライク",
    "category": "焼肉・鍋",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "yakinikulike",
      "焼肉ライク"
    ]
  },
  {
    "name": "しゃぶ葉",
    "category": "焼肉・鍋",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "shabuyo",
      "しゃぶ葉"
    ]
  },
  {
    "name": "しゃぶしゃぶ温野菜",
    "category": "焼肉・鍋",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "onyasai",
      "温野菜"
    ]
  },
  {
    "name": "木曽路",
    "category": "焼肉・鍋",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "kisoji",
      "木曽路"
    ]
  },
  {
    "name": "マクドナルド",
    "category": "ファストフード",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "mcdonalds",
      "マクドナルド"
    ]
  },
  {
    "name": "モスバーガー",
    "category": "ファストフード",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "mosburger",
      "モスバーガー"
    ]
  },
  {
    "name": "ケンタッキーフライドチキン",
    "category": "ファストフード",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "kentucky",
      "kfc",
      "ケンタッキー"
    ]
  },
  {
    "name": "バーガーキング",
    "category": "ファストフード",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "burgerking",
      "バーガーキング"
    ]
  },
  {
    "name": "ゼッテリア（旧ロッテリア）",
    "category": "ファストフード",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "lotteria",
      "zetteria",
      "ゼッテリア",
      "ロッテリア"
    ]
  },
  {
    "name": "フレッシュネスバーガー",
    "category": "ファストフード",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "freshnessburger",
      "フレッシュネスバーガー"
    ]
  },
  {
    "name": "サブウェイ",
    "category": "ファストフード",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "subway",
      "サブウェイ"
    ]
  },
  {
    "name": "からやま",
    "category": "ファストフード",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "からやま"
    ]
  },
  {
    "name": "築地銀だこ",
    "category": "ファストフード",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "gindaco",
      "銀だこ"
    ]
  },
  {
    "name": "ドミノ・ピザ",
    "category": "ピザ・弁当",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "dominos",
      "ドミノピザ"
    ]
  },
  {
    "name": "ピザハット",
    "category": "ピザ・弁当",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "pizzahut",
      "ピザハット"
    ]
  },
  {
    "name": "ピザーラ",
    "category": "ピザ・弁当",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "pizzala",
      "ピザーラ"
    ]
  },
  {
    "name": "ほっともっと",
    "category": "ピザ・弁当",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "hottomotto",
      "ほっともっと"
    ]
  },
  {
    "name": "ほっかほっか亭",
    "category": "ピザ・弁当",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "ほっかほっか亭"
    ]
  },
  {
    "name": "キッチンオリジン",
    "category": "ピザ・弁当",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "オリジン弁当",
      "キッチンオリジン"
    ]
  },
  {
    "name": "スターバックス コーヒー",
    "category": "カフェ",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "starbucks",
      "スタバ",
      "スターバックス"
    ]
  },
  {
    "name": "ドトールコーヒーショップ",
    "category": "カフェ",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "doutor",
      "ドトール"
    ]
  },
  {
    "name": "コメダ珈琲店",
    "category": "カフェ",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "komeda",
      "コメダ"
    ]
  },
  {
    "name": "タリーズコーヒー",
    "category": "カフェ",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "tullys",
      "タリーズ"
    ]
  },
  {
    "name": "星乃珈琲店",
    "category": "カフェ",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "星乃珈琲"
    ]
  },
  {
    "name": "サンマルクカフェ",
    "category": "カフェ",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "saintmarccafe",
      "stmarccafe",
      "サンマルクカフェ"
    ]
  },
  {
    "name": "珈琲館",
    "category": "カフェ",
    "region": "全国",
    "match": "prefix",
    "patterns": [
      "珈琲館"
    ]
  },
  {
    "name": "PRONTO",
    "category": "カフェ",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "pronto",
      "プロント"
    ]
  },
  {
    "name": "カフェ・ド・クリエ",
    "category": "カフェ",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "cafedecrie",
      "カフェドクリエ"
    ]
  },
  {
    "name": "カフェ・ベローチェ",
    "category": "カフェ",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "veloce",
      "ベローチェ"
    ]
  },
  {
    "name": "エクセルシオール カフェ",
    "category": "カフェ",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "excelsior",
      "エクセルシオール"
    ]
  },
  {
    "name": "上島珈琲店",
    "category": "カフェ",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "上島珈琲店"
    ]
  },
  {
    "name": "ゴンチャ",
    "category": "カフェ",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "gongcha",
      "ゴンチャ",
      "貢茶"
    ]
  },
  {
    "name": "ミスタードーナツ",
    "category": "カフェ",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "misterdonut",
      "ミスタードーナツ",
      "ミスド"
    ]
  },
  {
    "name": "サーティワン アイスクリーム",
    "category": "カフェ",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "31icecream",
      "baskinrobbins",
      "サーティワン"
    ]
  },
  {
    "name": "快活CLUB",
    "category": "カフェ",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "快活club",
      "快活クラブ"
    ]
  },
  {
    "name": "鳥貴族",
    "category": "居酒屋",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "torikizoku",
      "鳥貴族"
    ]
  },
  {
    "name": "やきとり大吉",
    "category": "居酒屋",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "やきとり大吉"
    ]
  },
  {
    "name": "職人握り寿司居酒屋 や台ずし",
    "category": "居酒屋",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "や台ずし",
      "や台寿司"
    ]
  },
  {
    "name": "串カツ田中",
    "category": "居酒屋",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "串カツ田中"
    ]
  },
  {
    "name": "魚民",
    "category": "居酒屋",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "魚民"
    ]
  },
  {
    "name": "白木屋",
    "category": "居酒屋",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "白木屋"
    ]
  },
  {
    "name": "笑笑",
    "category": "居酒屋",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "笑笑"
    ]
  },
  {
    "name": "山内農場",
    "category": "居酒屋",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "山内農場"
    ]
  },
  {
    "name": "千年の宴",
    "category": "居酒屋",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "千年の宴"
    ]
  },
  {
    "name": "養老乃瀧",
    "category": "居酒屋",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "養老乃瀧"
    ]
  },
  {
    "name": "八剣伝",
    "category": "居酒屋",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "八剣伝"
    ]
  },
  {
    "name": "目利きの銀次",
    "category": "居酒屋",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "目利きの銀次"
    ]
  },
  {
    "name": "くいもの屋わん",
    "category": "居酒屋",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "くいもの屋わん"
    ]
  },
  {
    "name": "ミライザカ",
    "category": "居酒屋",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "ミライザカ"
    ]
  },
  {
    "name": "三代目鳥メロ",
    "category": "居酒屋",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "鳥メロ"
    ]
  },
  {
    "name": "磯丸水産",
    "category": "居酒屋",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "磯丸水産"
    ]
  },
  {
    "name": "塚田農場",
    "category": "居酒屋",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "塚田農場"
    ]
  },
  {
    "name": "はなの舞",
    "category": "居酒屋",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "はなの舞"
    ]
  },
  {
    "name": "庄や",
    "category": "居酒屋",
    "region": "全国",
    "match": "prefix",
    "patterns": [
      "庄や"
    ]
  },
  {
    "name": "日本海庄や",
    "category": "居酒屋",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "日本海庄や"
    ]
  },
  {
    "name": "土間土間",
    "category": "居酒屋",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "土間土間"
    ]
  },
  {
    "name": "金の蔵",
    "category": "居酒屋",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "金の蔵"
    ]
  },
  {
    "name": "甘太郎",
    "category": "居酒屋",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "甘太郎"
    ]
  },
  {
    "name": "テング酒場",
    "category": "居酒屋",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "テング酒場"
    ]
  },
  {
    "name": "一軒め酒場",
    "category": "居酒屋",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "一軒め酒場"
    ]
  },
  {
    "name": "赤から",
    "category": "居酒屋",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "赤から"
    ]
  },
  {
    "name": "世界の山ちゃん",
    "category": "居酒屋",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "世界の山ちゃん"
    ]
  },
  {
    "name": "焼鳥 秋吉",
    "category": "居酒屋",
    "region": "北陸・関西中心",
    "match": "prefix",
    "patterns": [
      "秋吉"
    ]
  },
  {
    "name": "ヨーロッパ軒",
    "category": "地域チェーン",
    "region": "福井",
    "match": "contains",
    "patterns": [
      "ヨーロッパ軒"
    ]
  },
  {
    "name": "韓丼",
    "category": "牛丼・丼",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "韓丼"
    ]
  },
  {
    "name": "名代 宇奈とと",
    "category": "牛丼・丼",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "宇奈とと"
    ]
  },
  {
    "name": "とんかつ和幸",
    "category": "とんかつ・定食",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "とんかつ和幸"
    ]
  },
  {
    "name": "とんかつ濵かつ",
    "category": "とんかつ・定食",
    "region": "九州中心",
    "match": "contains",
    "patterns": [
      "とんかつ浜勝",
      "浜かつ",
      "濵かつ"
    ]
  },
  {
    "name": "宮本むなし",
    "category": "とんかつ・定食",
    "region": "関西中心",
    "match": "contains",
    "patterns": [
      "宮本むなし"
    ]
  },
  {
    "name": "まいどおおきに食堂",
    "category": "とんかつ・定食",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "まいどおおきに"
    ]
  },
  {
    "name": "山田うどん食堂",
    "category": "うどん・そば",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "山田うどん"
    ]
  },
  {
    "name": "小諸そば",
    "category": "うどん・そば",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "小諸そば"
    ]
  },
  {
    "name": "箱根そば",
    "category": "うどん・そば",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "箱根そば"
    ]
  },
  {
    "name": "味の民芸",
    "category": "うどん・そば",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "味の民芸"
    ]
  },
  {
    "name": "得得",
    "category": "うどん・そば",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "得得"
    ]
  },
  {
    "name": "家族亭",
    "category": "うどん・そば",
    "region": "関西中心",
    "match": "contains",
    "patterns": [
      "家族亭"
    ]
  },
  {
    "name": "和食麺処サガミ",
    "category": "うどん・そば",
    "region": "東海中心",
    "match": "contains",
    "patterns": [
      "サガミ",
      "和食麺処サガミ"
    ]
  },
  {
    "name": "海鮮三崎港",
    "category": "回転寿司",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "海鮮三崎港"
    ]
  },
  {
    "name": "魚魚丸",
    "category": "回転寿司",
    "region": "東海中心",
    "match": "contains",
    "patterns": [
      "魚魚丸"
    ]
  },
  {
    "name": "平禄寿司",
    "category": "回転寿司",
    "region": "東日本中心",
    "match": "contains",
    "patterns": [
      "平禄寿司"
    ]
  },
  {
    "name": "回転寿司 根室花まる",
    "category": "回転寿司",
    "region": "北海道中心",
    "match": "contains",
    "patterns": [
      "根室花まる",
      "花まる寿司"
    ]
  },
  {
    "name": "回転寿司トリトン",
    "category": "回転寿司",
    "region": "北海道中心",
    "match": "contains",
    "patterns": [
      "回転寿司トリトン"
    ]
  },
  {
    "name": "金沢まいもん寿司",
    "category": "回転寿司",
    "region": "北陸・首都圏",
    "match": "contains",
    "patterns": [
      "まいもん寿司",
      "金沢まいもん寿司"
    ]
  },
  {
    "name": "にぎりの徳兵衛",
    "category": "回転寿司",
    "region": "東海中心",
    "match": "contains",
    "patterns": [
      "にぎりの徳兵衛"
    ]
  },
  {
    "name": "魚がし日本一",
    "category": "回転寿司",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "魚がし日本一"
    ]
  },
  {
    "name": "美登利寿司",
    "category": "回転寿司",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "活美登利",
      "美登利寿司"
    ]
  },
  {
    "name": "グラッチェガーデンズ",
    "category": "ファミレス",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "グラッチェガーデンズ"
    ]
  },
  {
    "name": "和食処とんでん",
    "category": "ファミレス",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "とんでん"
    ]
  },
  {
    "name": "ステーキのどん",
    "category": "洋食・カレー",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "ステーキのどん"
    ]
  },
  {
    "name": "やっぱりステーキ",
    "category": "洋食・カレー",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "やっぱりステーキ"
    ]
  },
  {
    "name": "ステーキハンバーグ&サラダバー けん",
    "category": "洋食・カレー",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "ステーキけん"
    ]
  },
  {
    "name": "ステーキのあさくま",
    "category": "洋食・カレー",
    "region": "東海中心",
    "match": "contains",
    "patterns": [
      "あさくま"
    ]
  },
  {
    "name": "ポポラマーマ",
    "category": "洋食・カレー",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "ポポラマーマ"
    ]
  },
  {
    "name": "ピエトロ",
    "category": "洋食・カレー",
    "region": "九州中心",
    "match": "contains",
    "patterns": [
      "pietro",
      "ピエトロ"
    ]
  },
  {
    "name": "日乃屋カレー",
    "category": "洋食・カレー",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "日乃屋カレー"
    ]
  },
  {
    "name": "ベーカリーレストラン サンマルク",
    "category": "洋食・カレー",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "ベーカリーレストランサンマルク"
    ]
  },
  {
    "name": "くるまやラーメン",
    "category": "ラーメン・中華",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "くるまやラーメン"
    ]
  },
  {
    "name": "どさん子",
    "category": "ラーメン・中華",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "どさん子"
    ]
  },
  {
    "name": "ずんどう屋",
    "category": "ラーメン・中華",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "ずんどう屋"
    ]
  },
  {
    "name": "らーめん山頭火",
    "category": "ラーメン・中華",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "山頭火"
    ]
  },
  {
    "name": "ラーメン横綱",
    "category": "ラーメン・中華",
    "region": "関西・東海中心",
    "match": "contains",
    "patterns": [
      "ラーメン横綱"
    ]
  },
  {
    "name": "喜多方ラーメン坂内",
    "category": "ラーメン・中華",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "喜多方ラーメン坂内",
      "坂内食堂"
    ]
  },
  {
    "name": "ラーメンまこと屋",
    "category": "ラーメン・中華",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "まこと屋"
    ]
  },
  {
    "name": "どうとんぼり神座",
    "category": "ラーメン・中華",
    "region": "関西中心",
    "match": "contains",
    "patterns": [
      "どうとんぼり神座",
      "神座ラーメン"
    ]
  },
  {
    "name": "ばんから",
    "category": "ラーメン・中華",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "ばんから"
    ]
  },
  {
    "name": "蒙古タンメン中本",
    "category": "ラーメン・中華",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "蒙古タンメン中本"
    ]
  },
  {
    "name": "ラーメン二郎",
    "category": "ラーメン・中華",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "ラーメン二郎"
    ]
  },
  {
    "name": "豚山",
    "category": "ラーメン・中華",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "豚山"
    ]
  },
  {
    "name": "一刻魁堂",
    "category": "ラーメン・中華",
    "region": "東海中心",
    "match": "contains",
    "patterns": [
      "一刻魁堂"
    ]
  },
  {
    "name": "れんげ食堂Toshu",
    "category": "ラーメン・中華",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "れんげ食堂"
    ]
  },
  {
    "name": "ぎょうざの満洲",
    "category": "ラーメン・中華",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "ぎょうざの満洲"
    ]
  },
  {
    "name": "紅虎餃子房",
    "category": "ラーメン・中華",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "紅虎餃子房"
    ]
  },
  {
    "name": "長崎ちゃんめん",
    "category": "ラーメン・中華",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "長崎ちゃんめん"
    ]
  },
  {
    "name": "焼肉の和民",
    "category": "焼肉・鍋",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "焼肉の和民"
    ]
  },
  {
    "name": "肉匠坂井",
    "category": "焼肉・鍋",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "肉匠坂井"
    ]
  },
  {
    "name": "焼肉なべしま",
    "category": "焼肉・鍋",
    "region": "九州中心",
    "match": "contains",
    "patterns": [
      "焼肉なべしま"
    ]
  },
  {
    "name": "叙々苑",
    "category": "焼肉・鍋",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "叙々苑"
    ]
  },
  {
    "name": "じゅうじゅうカルビ",
    "category": "焼肉・鍋",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "じゅうじゅうカルビ"
    ]
  },
  {
    "name": "すたみな太郎",
    "category": "焼肉・鍋",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "すたみな太郎"
    ]
  },
  {
    "name": "しゃぶしゃぶ どん亭",
    "category": "焼肉・鍋",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "しゃぶしゃぶどん亭"
    ]
  },
  {
    "name": "ゆず庵",
    "category": "焼肉・鍋",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "ゆず庵"
    ]
  },
  {
    "name": "お好み焼本舗",
    "category": "お好み焼き",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "お好み焼本舗"
    ]
  },
  {
    "name": "道とん堀",
    "category": "お好み焼き",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "道とん堀"
    ]
  },
  {
    "name": "千房",
    "category": "お好み焼き",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "千房"
    ]
  },
  {
    "name": "ぼてぢゅう",
    "category": "お好み焼き",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "ぼてぢゅう"
    ]
  },
  {
    "name": "ウェンディーズ・ファーストキッチン",
    "category": "ファストフード",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "wendys",
      "ウェンディーズ",
      "ファーストキッチン"
    ]
  },
  {
    "name": "ドムドムハンバーガー",
    "category": "ファストフード",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "ドムドム"
    ]
  },
  {
    "name": "ラッキーピエロ",
    "category": "ファストフード",
    "region": "北海道(函館)",
    "match": "contains",
    "patterns": [
      "ラッキーピエロ"
    ]
  },
  {
    "name": "A&W",
    "category": "ファストフード",
    "region": "沖縄",
    "match": "contains",
    "patterns": [
      "a&w",
      "エイアンドダブリュ"
    ]
  },
  {
    "name": "シェーキーズ",
    "category": "ピザ・弁当",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "shakeys",
      "シェーキーズ"
    ]
  },
  {
    "name": "ナポリの窯",
    "category": "ピザ・弁当",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "ナポリの窯"
    ]
  },
  {
    "name": "ストロベリーコーンズ",
    "category": "ピザ・弁当",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "ストロベリーコーンズ"
    ]
  },
  {
    "name": "本家かまどや",
    "category": "ピザ・弁当",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "本家かまどや"
    ]
  },
  {
    "name": "クリスピー・クリーム・ドーナツ",
    "category": "カフェ",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "krispykreme",
      "クリスピークリーム"
    ]
  },
  {
    "name": "コールド・ストーン・クリーマリー",
    "category": "カフェ",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "coldstone",
      "コールドストーン"
    ]
  },
  {
    "name": "喫茶室ルノアール",
    "category": "カフェ",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "ルノアール"
    ]
  },
  {
    "name": "椿屋珈琲",
    "category": "カフェ",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "椿屋珈琲"
    ]
  },
  {
    "name": "倉式珈琲店",
    "category": "カフェ",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "倉式珈琲"
    ]
  },
  {
    "name": "高倉町珈琲",
    "category": "カフェ",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "高倉町珈琲"
    ]
  },
  {
    "name": "さかい珈琲",
    "category": "カフェ",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "さかい珈琲"
    ]
  },
  {
    "name": "元町珈琲",
    "category": "カフェ",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "元町珈琲"
    ]
  },
  {
    "name": "ミヤマ珈琲",
    "category": "カフェ",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "ミヤマ珈琲"
    ]
  },
  {
    "name": "イタリアン・トマト カフェジュニア",
    "category": "カフェ",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "イタリアントマト"
    ]
  },
  {
    "name": "春水堂",
    "category": "カフェ",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "春水堂"
    ]
  },
  {
    "name": "CoCo都可",
    "category": "カフェ",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "coco都可"
    ]
  },
  {
    "name": "THE ALLEY",
    "category": "カフェ",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "thealley"
    ]
  },
  {
    "name": "nana's green tea",
    "category": "カフェ",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "nanasgreentea",
      "ナナズグリーンティー"
    ]
  },
  {
    "name": "つぼ八",
    "category": "居酒屋",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "つぼ八"
    ]
  },
  {
    "name": "村さ来",
    "category": "居酒屋",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "村さ来"
    ]
  },
  {
    "name": "坐・和民",
    "category": "居酒屋",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "坐和民"
    ]
  },
  {
    "name": "とりいちず",
    "category": "居酒屋",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "とりいちず"
    ]
  },
  {
    "name": "ジャンボ酒場",
    "category": "居酒屋",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "ジャンボ酒場"
    ]
  },
  {
    "name": "大衆酒場ちばチャン",
    "category": "居酒屋",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "ちばチャン"
    ]
  },
  {
    "name": "立呑み晩杯屋",
    "category": "居酒屋",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "晩杯屋"
    ]
  },
  {
    "name": "九州熱中屋",
    "category": "居酒屋",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "九州熱中屋"
    ]
  },
  {
    "name": "にじゅうまる",
    "category": "居酒屋",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "にじゅうまる"
    ]
  },
  {
    "name": "酔っ手羽",
    "category": "居酒屋",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "酔っ手羽"
    ]
  },
  {
    "name": "とりあえず吾平",
    "category": "居酒屋",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "とりあえず吾平"
    ]
  },
  {
    "name": "炉端かば",
    "category": "居酒屋",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "炉端かば"
    ]
  },
  {
    "name": "さかなや道場",
    "category": "居酒屋",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "さかなや道場"
    ]
  },
  {
    "name": "鳥良商店",
    "category": "居酒屋",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "鳥良商店"
    ]
  },
  {
    "name": "串家物語",
    "category": "居酒屋",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "串家物語"
    ]
  },
  {
    "name": "てけてけ",
    "category": "居酒屋",
    "region": "首都圏中心",
    "match": "contains",
    "patterns": [
      "てけてけ"
    ]
  },
  {
    "name": "筑前屋",
    "category": "居酒屋",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "筑前屋"
    ]
  },
  {
    "name": "備長扇屋",
    "category": "居酒屋",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "やきとり扇屋",
      "備長扇屋"
    ]
  },
  {
    "name": "とりでん",
    "category": "居酒屋",
    "region": "全国",
    "match": "contains",
    "patterns": [
      "とりでん"
    ]
  }
];

/** 全角半角・大文字小文字・空白や記号の違いを吸収する */
export function normalizeStoreName(s: string): string {
  return s.normalize("NFKC").toLowerCase().replace(/[\s・!！'’`\-‐－.]/g, "");
}

const SEP = /[\s(（\[［/／・]/;

function prefixHit(storeName: string, p: string): boolean {
  const raw = storeName.normalize("NFKC").toLowerCase().trim();
  if (!normalizeStoreName(raw).startsWith(p)) return false;
  let i = 0, k = 0;
  while (i < raw.length && k < p.length) {
    if (normalizeStoreName(raw[i]) === "") { i++; continue; }
    i++; k++;
  }
  return i >= raw.length || SEP.test(raw[i]);
}

/** 店名がチェーン店なら該当チェーンを返す。該当しなければ null */
export function findChain(storeName: string): ChainStore | null {
  const n = normalizeStoreName(storeName);
  for (const c of CHAIN_STORES) {
    for (const p of c.patterns) {
      if (c.match === "prefix" ? prefixHit(storeName, p) : n.includes(p)) return c;
    }
  }
  return null;
}
