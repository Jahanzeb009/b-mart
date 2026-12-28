import type { ReactElement } from "react";
import type { ScrollViewProps } from "react-native";

export type PullToRefreshProps = {
  refreshing: boolean;
  onRefresh: () => unknown;
  /** Height of a see-through header above the list (iOS); moves the spinner below it. */
  topInset?: number;
  /** The list or scroll view to pull down. */
  children: ReactElement<ScrollViewProps>;
};
