import type { ReactElement } from "react";
import type { ScrollViewProps } from "react-native";

export type PullToRefreshProps = {
  refreshing: boolean;
  onRefresh: () => unknown;
  /** The list or scroll view to pull down. */
  children: ReactElement<ScrollViewProps>;
};
