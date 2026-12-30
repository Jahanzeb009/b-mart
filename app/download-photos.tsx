import { useEffect, useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import CustomButton from "@components/CustomButton";
import { Heading } from "@components/ui/heading";
import { Text } from "@components/ui/text";
import { TABLES } from "@src/network/contants";
import { ensureSession, supabase } from "@src/network/supabase";
import { markPhotosReady, syncProductPhotos } from "@src/helper/productImages";
import { useTheme } from "@src/theme";

/** Shown after login: downloads every product photo once, then opens the app. */
const DownloadPhotos = () => {
  const { colors } = useTheme();
  const [attempt, setAttempt] = useState(0);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [error, setError] = useState<string | null>(null);

  const openApp = async () => {
    await markPhotosReady();
    router.replace("/");
  };

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    const run = async () => {
      await ensureSession();
      const { data, error: loadError } = await supabase
        .from(TABLES.products)
        .select("image, extra_attachments");
      if (signal.aborted) return;
      if (loadError) {
        setError("Could not load the products. Check your internet.");
        return;
      }

      const failed = await syncProductPhotos(data, {
        signal,
        onProgress: (done, total) => {
          if (!signal.aborted) setProgress({ done, total });
        },
      });
      if (signal.aborted) return;
      if (failed) {
        setError(
          `${failed} ${failed === 1 ? "photo" : "photos"} could not be downloaded. Check your internet.`,
        );
        return;
      }
      await openApp();
    };

    run().catch((e) => {
      console.log("download photos error -> ", e);
      if (!signal.aborted) setError("Something went wrong. Please try again.");
    });
    return () => controller.abort();
  }, [attempt]);

  const { done, total } = progress;

  return (
    <View
      className="flex-1 justify-center p-6 w-full max-w-[600px] self-center"
      style={{ backgroundColor: colors.background, gap: 16 }}
    >
      <Heading size="xl" style={{ color: colors.text, textAlign: "center" }}>
        Getting your photos
      </Heading>
      <Text
        size="sm"
        style={{ color: colors.text + "80", textAlign: "center" }}
      >
        {error ??
          "Product photos are saved on this phone once, so the list opens fast."}
      </Text>

      <View
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: total, now: done }}
        style={{
          height: 8,
          borderRadius: 4,
          overflow: "hidden",
          backgroundColor: colors.border,
        }}
      >
        <View
          style={{
            height: "100%",
            borderRadius: 4,
            backgroundColor: colors.primary,
            width: `${total ? (done / total) * 100 : 0}%`,
          }}
        />
      </View>
      <Text
        size="sm"
        style={{ color: colors.text + "80", textAlign: "center" }}
      >
        {total ? `${done} of ${total}` : "Checking photos…"}
      </Text>

      {error && (
        <CustomButton
          label="Try again"
          onPress={() => {
            setError(null);
            setAttempt((n) => n + 1);
          }}
        />
      )}
      <CustomButton
        variant="text"
        label={error ? "Continue anyway" : "Continue in background"}
        onPress={openApp}
      />
    </View>
  );
};

export default DownloadPhotos;
