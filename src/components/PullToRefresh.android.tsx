import { cloneElement, useState } from "react";
import {
  Host,
  PullToRefreshBox,
  RNHostView,
} from "@expo/ui/jetpack-compose";
import { fillMaxSize } from "@expo/ui/jetpack-compose/modifiers";
import { useTheme } from "@src/theme";
import type { PullToRefreshProps } from "./PullToRefresh.types";

/** Long enough for the box to see a refresh that ends at once. */
const MIN_REFRESH_MS = 500;

// React Native's own RefreshControl can only show the old circular spinner.
export const PullToRefresh = ({
  refreshing,
  onRefresh,
  children,
}: PullToRefreshProps) => {
  const { colors, dark } = useTheme();
  // Once pulled, the indicator only leaves after `isRefreshing` has gone true
  // and back to false. A refresh that does nothing would leave it stuck.
  const [pulled, setPulled] = useState(false);

  const handleRefresh = async () => {
    setPulled(true);
    try {
      await Promise.all([
        onRefresh(),
        new Promise((resolve) => setTimeout(resolve, MIN_REFRESH_MS)),
      ]);
    } finally {
      setPulled(false);
    }
  };

  return (
    <Host style={{ flex: 1 }} colorScheme={dark ? "dark" : "light"}>
      <PullToRefreshBox
        isRefreshing={refreshing || pulled}
        onRefresh={handleRefresh}
        contentAlignment="topCenter"
        indicator={{ color: colors.primary, containerColor: colors.card }}
        modifiers={[fillMaxSize()]}
      >
        <RNHostView>
          {cloneElement(children, { nestedScrollEnabled: true })}
        </RNHostView>
      </PullToRefreshBox>
    </Host>
  );
};
