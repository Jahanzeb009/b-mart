import { Stack } from "expo-router";
import { tabStackOptions } from "@src/navigation/tabStackOptions";

export default function HomeStack() {
  return <Stack screenOptions={tabStackOptions} />;
}
