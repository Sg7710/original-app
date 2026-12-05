/**
 * 見えにくい方モードの「写真の色補正」(色覚の特性に合わせて、料理写真の赤と緑などの差を見分けやすくする)。
 * 写真そのものは保存も変更もしない。画面に出すときに SVG の feColorMatrix でかけるだけ
 * (@/components/PhotoColorFilter)。
 *
 * 手法: Daltonization(色覚シミュレーションで見えなくなる色の差を、見える方向へ移す)
 *   補正後 = 元の色 + S × (元の色 − シミュレーションした色)
 *   = (I + S × (I − M)) × 元の色   … 1つの行列にまとめて feColorMatrix に渡す
 *
 * - M(色覚のシミュレーション): Machado, Oliveira & Fernandes (2009)
 *   "A Physiologically-based Model for Simulation of Color Vision Deficiency",
 *   IEEE Transactions on Visualization and Computer Graphics 15(6), 1291–1298.
 *   数値は Machado (2010) の学位論文で公開された計算済みの行列
 *   (http://www.lume.ufrgs.br/handle/10183/26950)。colour-science 0.4.6 の
 *   colour/blindness/datasets/machado2010.py(CVD_MATRICES_MACHADO2010)から、そのまま写した。
 *   リニア RGB 用の行列なので、feColorMatrix は color-interpolation-filters="linearRGB" でかける。
 * - S(見えない差を移す先): Fidaner, Lin & Ozguven (2005) "Analysis of Color Blindness"
 *   (Stanford University, EE368)の Daltonization の誤差修正行列。
 *   P型・D型は、見えにくい赤・緑の差を明るさと青の方向へ、T型は青の差を赤・緑の方向へ移す。
 *
 * 補正の強さ(弱・中・強)は、Machado の表の重さ(severity)0.4・0.7・1.0 の行列を選ぶことで変える
 * (独自の係数は作らない)。「分からない」は、P型とD型の補正の行列の平均。
 */

export type CvdType = "protan" | "deutan" | "tritan" | "unknown";
export type CvdStrength = "weak" | "medium" | "strong";

export const CVD_TYPES: { id: CvdType; label: string; note: string }[] = [
  { id: "protan", label: "P型", note: "赤が見えにくい" },
  { id: "deutan", label: "D型", note: "緑が見えにくい" },
  { id: "tritan", label: "T型", note: "青が見えにくい" },
  { id: "unknown", label: "分からない", note: "P型とD型の両方に効く補正" },
];

export const CVD_STRENGTHS: { id: CvdStrength; label: string }[] = [
  { id: "weak", label: "弱" },
  { id: "medium", label: "中" },
  { id: "strong", label: "強" },
];

type M3 = [[number, number, number], [number, number, number], [number, number, number]];

/** Machado (2010) の計算済みの行列(リニア RGB)。重さ 0.4 / 0.7 / 1.0 だけ */
const MACHADO: Record<"protan" | "deutan" | "tritan", Record<CvdStrength, M3>> = {
  protan: {
    weak: [
      [0.539009, 0.579343, -0.118352],
      [0.082546, 0.866121, 0.051332],
      [-0.007136, -0.011959, 1.019095],
    ],
    medium: [
      [0.319627, 0.849633, -0.169261],
      [0.106241, 0.815969, 0.07779],
      [-0.007025, -0.028051, 1.035076],
    ],
    strong: [
      [0.152286, 1.052583, -0.204868],
      [0.114503, 0.786281, 0.099216],
      [-0.003882, -0.048116, 1.051998],
    ],
  },
  deutan: {
    weak: [
      [0.605511, 0.52856, -0.134071],
      [0.155318, 0.812366, 0.032316],
      [-0.009376, 0.023176, 0.9862],
    ],
    medium: [
      [0.457771, 0.731899, -0.18967],
      [0.226409, 0.731012, 0.042579],
      [-0.011595, 0.034333, 0.977261],
    ],
    strong: [
      [0.367322, 0.860646, -0.227968],
      [0.280085, 0.672501, 0.047413],
      [-0.01182, 0.04294, 0.968881],
    ],
  },
  tritan: {
    weak: [
      [0.948035, 0.08949, -0.037526],
      [0.014364, 0.946792, 0.038844],
      [0.010853, 0.193991, 0.795156],
    ],
    medium: [
      [1.193214, -0.109812, -0.083402],
      [-0.058496, 0.97941, 0.079086],
      [-0.002346, 0.403492, 0.598854],
    ],
    strong: [
      [1.255528, -0.076749, -0.178779],
      [-0.078411, 0.930809, 0.147602],
      [0.004733, 0.691367, 0.3039],
    ],
  },
};

/** Fidaner ほか (2005) の誤差修正行列 */
const SHIFT_RED_GREEN: M3 = [
  [0, 0, 0],
  [0.7, 1, 0],
  [0.7, 0, 1],
];
const SHIFT_BLUE: M3 = [
  [1, 0, 0.7],
  [0, 1, 0.7],
  [0, 0, 0],
];

const I3: M3 = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

function mul(a: M3, b: M3): M3 {
  return a.map((row) =>
    [0, 1, 2].map((j) => row[0] * b[0][j] + row[1] * b[1][j] + row[2] * b[2][j]),
  ) as M3;
}
function add(a: M3, b: M3): M3 {
  return a.map((row, i) => row.map((v, j) => v + b[i][j])) as M3;
}
function sub(a: M3, b: M3): M3 {
  return a.map((row, i) => row.map((v, j) => v - b[i][j])) as M3;
}

/** 色覚の種類ごとの Daltonization の行列: I + S × (I − M) */
function daltonize(kind: "protan" | "deutan" | "tritan", strength: CvdStrength): M3 {
  const shift = kind === "tritan" ? SHIFT_BLUE : SHIFT_RED_GREEN;
  return add(I3, mul(shift, sub(I3, MACHADO[kind][strength])));
}

/** 補正の行列(3×3、リニア RGB)。「分からない」は P型と D型の平均。 */
export function correctionMatrix(type: CvdType, strength: CvdStrength): M3 {
  if (type !== "unknown") return daltonize(type, strength);
  const p = daltonize("protan", strength);
  const d = daltonize("deutan", strength);
  return p.map((row, i) => row.map((v, j) => (v + d[i][j]) / 2)) as M3;
}

/** シミュレーションの行列(確かめ用。テストで使う) */
export function simulationMatrix(kind: "protan" | "deutan" | "tritan", strength: CvdStrength): M3 {
  return MACHADO[kind][strength];
}

/** feColorMatrix の values(4行5列。透明度はそのまま) */
export function feColorMatrixValues(m: M3): string {
  const r = (v: number) => Number(v.toFixed(6));
  return [
    ...m[0].map(r), 0, 0,
    ...m[1].map(r), 0, 0,
    ...m[2].map(r), 0, 0,
    0, 0, 0, 1, 0,
  ].join(" ");
}
