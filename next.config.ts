import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 開発中(npm run dev)に、同じ Wi-Fi のスマホからこのパソコンのアドレスで開けるようにする。
  // 許可しないと、画面を動かすプログラムが届かず真っ白になる。本番には影響しない。
  // パソコンのアドレスが変わったら(別の Wi-Fi など)、ここも合わせて変える。
  allowedDevOrigins: ["192.168.3.104", "10.6.3.23"],
};

export default nextConfig;
