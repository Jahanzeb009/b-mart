import { cloneElement } from "react";
import { RefreshControl } from "react-native";
import { useTheme } from "@src/theme";
import type { PullToRefreshProps } from "./PullToRefresh.types";

export const PullToRefresh = ({
  refreshing,
  onRefresh,
  topInset = 0,
  children,
}: PullToRefreshProps) => {
  const { colors } = useTheme();
  return cloneElement(children, {
    refreshControl: (
      <RefreshControl
        refreshing={refreshing}
        onRefresh={() => void onRefresh()}
        tintColor={colors.text}
        progressViewOffset={topInset}
      />
    ),
  });
};
