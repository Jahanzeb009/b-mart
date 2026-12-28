import { Stack } from "expo-router";
import { tabStackOptions } from "@src/navigation/tabStackOptions";

export default function KhataStack() {
  return <Stack screenOptions={tabStackOptions} />;
}
