import { Tabs } from "expo-router";

export default function TabLayout() {
  return (
    <Tabs
      tabBar={() => null}
      detachInactiveScreens={false}
      screenOptions={{
        headerShown: false,
        freezeOnBlur: false,
        lazy: false,
        animation: "none",
      }}
    >
      <Tabs.Screen name="(home)" />
      <Tabs.Screen name="khata" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}
