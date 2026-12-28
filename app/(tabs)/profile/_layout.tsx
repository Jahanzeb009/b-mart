import { Stack } from "expo-router";
import { tabStackOptions } from "@src/navigation/tabStackOptions";

export default function ProfileStack() {
  return <Stack screenOptions={tabStackOptions} />;
}
