"use client";

import type { Store } from "@/types/store";
import { useAccount } from "@/hooks/useAccount";
import { useTravelMinutes } from "@/hooks/useTravelTime";
import { travelLabel, travelText } from "@/lib/meshi/derived";
import { useSeniorMode } from "@/hooks/useDisplayMode";
import { plainTravel } from "@/lib/meshi/display";
import { Furi } from "@/components/Furi";

/**
 * "徒歩約12分" / "車約1時間5分" for a store, in the travel mode from settings.
 * Uses Google's real-road time once it arrives; until then (or if Google can't
 * route it) shows the straight-line estimate.
 */
export function TravelTime({ store }: { store: Pick<Store, "placeId" | "walkMinutes"> }) {
  const { travelMode } = useAccount().settings;
  const routed = useTravelMinutes(store.placeId, travelMode);
  const senior = useSeniorMode();
  const label =
    typeof routed === "number"
      ? travelLabel(routed, travelMode)
      : travelText(store.walkMinutes, travelMode);
  // シニアモードは「歩いて約5分」のように文章で読める書き方にする
  return (
    <Furi>
      <>{senior ? plainTravel(label) : label}</>
    </Furi>
  );
}
