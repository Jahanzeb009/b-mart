import { useTheme } from "@src/theme";
import { router, Stack } from "expo-router";
import { useEffect, useState } from "react";
import { useAppDock } from "@src/dock";
import { useHeaderInset } from "@src/hooks/useHeaderInset";
import { Alert, View } from "react-native";
import { LogOut, Timer, UserCircle2 } from "lucide-react-native";
import CustomButton from "@components/CustomButton";
import { Text } from "@components/ui/text";
import { Heading } from "@components/ui/heading";
import { ensureSession, supabase } from "@src/network/supabase";
import { getFcmToken, unregisterDeviceToken } from "@src/network/fcm";
import {
  KHATA_UNDO_MAX_SEC,
  KHATA_UNDO_MIN_SEC,
  KHATA_UNDO_STEP_SEC,
  useKhataUndoDelay,
} from "@src/hooks/useKhataUndoDelay";
import Slider from "@/src/components/Slider";

const EMAIL_DOMAIN = "@bmart.com";

const Profile = () => {
  const { colors } = useTheme();
  const { seconds, setDelaySeconds } = useKhataUndoDelay();

  const [email, setEmail] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    ensureSession().then((session) => {
      setEmail(session?.user?.email ?? null);
    });
  }, []);

  const username = email?.endsWith(EMAIL_DOMAIN)
    ? email.slice(0, -EMAIL_DOMAIN.length)
    : email;

  const headerInset = useHeaderInset();
  const { height: dockHeight } = useAppDock({
    mode: "tabs-only",
    active: "profile",
  });

  const onSignOut = () => {
    Alert.alert("Sign out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign out",
        style: "destructive",
        onPress: async () => {
          setLoading(true);
          const session = await ensureSession();
          const userId = session?.user?.id;
          if (userId) {
            const token = await getFcmToken();
            await unregisterDeviceToken(userId, token);
          }
          const { error } = await supabase.auth.signOut();
          setLoading(false);
          if (error) {
            Alert.alert("Sign out failed", error.message);
            return;
          }
          router.replace("/login");
        },
      },
    ]);
  };

  return (
    <>
      <Stack.Screen
        options={{ title: "Profile", headerTitleAlign: "center" }}
      />
      <View
        style={{
          flex: 1,
          backgroundColor: colors.background,
          padding: 24,
          paddingTop: 24 + headerInset,
          paddingBottom: 24 + dockHeight,
        }}
      >
        <View
          style={{
            alignItems: "center",
            paddingVertical: 32,
            backgroundColor: colors.card,
            borderRadius: 16,
            marginBottom: 24,
          }}
        >
          <UserCircle2 size={72} color={colors.primary} strokeWidth={1.5} />
          <Heading size="xl" style={{ color: colors.text, marginTop: 12 }}>
            {username ?? "—"}
          </Heading>
          <Text size="sm" style={{ color: colors.text + "80", marginTop: 4 }}>
            v1.2
          </Text>
        </View>

        <View
          style={{
            backgroundColor: colors.card,
            borderRadius: 16,
            padding: 16,
            marginBottom: 24,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 8,
            }}
          >
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
            >
              <Timer size={18} color={colors.primary} />
              <Text size="md" bold style={{ color: colors.text }}>
                Khata undo delay
              </Text>
            </View>
            <Text size="md" bold style={{ color: colors.primary }}>
              {seconds}s
            </Text>
          </View>
          <Text
            size="xs"
            style={{ color: colors.text + "80", marginBottom: 12 }}
          >
            After you tap the tick, wait this long before the change is saved.
          </Text>
          <Slider
            minimumValue={KHATA_UNDO_MIN_SEC}
            maximumValue={KHATA_UNDO_MAX_SEC}
            step={KHATA_UNDO_STEP_SEC}
            value={seconds}
            onValueChange={(value) => setDelaySeconds(value, false)}
            onSlidingComplete={(value) => setDelaySeconds(value, true)}
            minimumTrackTintColor={colors.primary}
            maximumTrackTintColor={colors.border}
            thumbTintColor={colors.primary}
          />
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              marginTop: 4,
            }}
          >
            <Text size="xs" style={{ color: colors.text + "60" }}>
              {KHATA_UNDO_MIN_SEC}s
            </Text>
            <Text size="xs" style={{ color: colors.text + "60" }}>
              {KHATA_UNDO_MAX_SEC}s
            </Text>
          </View>
        </View>

        <CustomButton
          onPress={onSignOut}
          loading={loading}
          style={{
            backgroundColor: "#ef4444",
            borderRadius: 12,
            height: 52,
          }}
          label="Sign out"
          icon={<LogOut size={20} color="white" />}
        />
      </View>
    </>
  );
};

export default Profile;
