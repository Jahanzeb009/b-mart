import { ProductCategoryTypes, ProductTypes } from "@types";
import { formatCurrency } from "@utils";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { FONT, useTheme } from "@src/theme";
import {
  getProductImage,
  rememberProductImage,
} from "@src/helper/productImages";
import { Image } from "expo-image";
import { router } from "expo-router";
import { memo, useEffect } from "react";
import * as Haptics from "expo-haptics";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";

const getMarginPercent = (invoice: number, mrp: number) => {
  if (!invoice || !mrp || invoice <= 0) return 0;
  return Math.round(((mrp - invoice) / invoice) * 100);
};

const getBadgeColor = (percent: number) =>
  percent >= 10 ? "#16a34a" : percent >= 5 ? "#ca8a04" : "#ea580c";

const NO_IMAGE = require("../../assets/images/icon_grey.png");

/** The web grid is responsive; native columns come from the list. */
const WEB_COLUMNS =
  Platform.OS === "web" ? "lg:w-1/5 md:w-1/4 sm:w-1/3 w-1/2" : undefined;

/**
 * Plain views and static styles on purpose: this is mounted and re-used while
 * the list scrolls, and every styled wrapper costs time in each card.
 */
export const ProductRenderItem = memo(
  ({
    item,
    onLongPress,
    isEditingMode,
    onPress,
    isSelected,
    categories = [],
  }: {
    item: ProductTypes;
    isEditingMode: boolean;
    onLongPress: (item: ProductTypes) => void;
    onPress: (id: string) => void;
    isSelected: boolean;
    categories?: ProductCategoryTypes[];
  }) => {
    const { dark, colors } = useTheme();

    const invoice = +item.invoice;
    const mrp = +item.mrp;
    const margin = Math.abs(mrp - invoice);
    const marginPercent = getMarginPercent(invoice, mrp);
    const category = categories?.find((c) => c.id === item.category_id);
    const photo = item.image ? getProductImage(item.image) : null;

    useEffect(() => {
      if (item.image) rememberProductImage(item.image);
    }, [item.image]);

    const text = { color: colors.text };
    const label = { color: colors.text + "70" };

    const handlePress = () => {
      if (isEditingMode) {
        onPress?.(item.id);
        return;
      }
      Haptics.selectionAsync();
      router.navigate({
        pathname: "/(product)/details",
        // @ts-ignore
        params: {
          ...item,
          ...(item.extra_attachments
            ? { extra_attachments: JSON.stringify(item.extra_attachments) }
            : {}),
          categories: JSON.stringify(categories),
          updated_at: item.updated_at,
        },
      });
    };

    const card = (
      <Pressable
        onLongPress={() => onLongPress(item)}
        onPress={handlePress}
        style={[
          styles.card,
          { borderColor: colors.border, backgroundColor: colors.card },
        ]}
      >
        <View>
          <Image
            source={photo ? photo.source : NO_IMAGE}
            placeholder={photo?.placeholder}
            placeholderContentFit="cover"
            contentFit="cover"
            // Clears the previous product's photo when the card is re-used.
            recyclingKey={item.id}
            cachePolicy="memory-disk"
            onError={(e) => console.log("image error -> ", e.error)}
            alt={item.name}
            style={[styles.image, { backgroundColor: colors.border }]}
          />

          {marginPercent > 0 && (
            <View
              style={[
                styles.badge,
                { backgroundColor: getBadgeColor(marginPercent) },
              ]}
            >
              <Text style={styles.badgeText}>+{marginPercent}%</Text>
            </View>
          )}

          {category && (
            <View
              style={[
                styles.category,
                { backgroundColor: dark ? "#000b" : "#fffb" },
              ]}
            >
              <Text style={[styles.categoryText, text]}>{category.name}</Text>
            </View>
          )}
        </View>

        <View style={styles.info}>
          <Text style={[styles.name, text]} numberOfLines={1}>
            {item.name}
          </Text>

          <View style={styles.prices}>
            <View>
              <Text style={[styles.label, label]}>Invoice</Text>
              <Text style={[styles.price, text]}>
                {formatCurrency(invoice)}
              </Text>
            </View>
            <View
              style={[styles.separator, { backgroundColor: colors.border }]}
            />
            <View style={styles.mrp}>
              <Text style={[styles.label, label]}>MRP</Text>
              <Text style={[styles.price, text]}>{formatCurrency(mrp)}</Text>
            </View>
          </View>

          {margin > 0 && (
            <View style={styles.profit}>
              <Text style={styles.profitText}>
                Profit: {formatCurrency(margin)}
              </Text>
            </View>
          )}
        </View>

        {isEditingMode && (
          <View
            style={[
              styles.overlay,
              {
                backgroundColor: isSelected
                  ? dark
                    ? "#409cff25"
                    : "#007aff18"
                  : dark
                    ? "#0008"
                    : "#fff8",
                borderWidth: isSelected ? 2 : 0,
                borderColor: colors.primary,
              },
            ]}
          >
            <View
              style={[
                styles.check,
                {
                  backgroundColor: isSelected
                    ? colors.primary
                    : dark
                      ? "#0008"
                      : "#fff8",
                  borderWidth: isSelected ? 0 : 2,
                  borderColor: isSelected ? "transparent" : colors.text + "50",
                },
              ]}
            >
              {isSelected && (
                <MaterialCommunityIcons size={16} color="#fff" name="check" />
              )}
            </View>
          </View>
        )}
      </Pressable>
    );

    return WEB_COLUMNS ? <View className={WEB_COLUMNS}>{card}</View> : card;
  },
);

ProductRenderItem.displayName = "ProductRenderItem";

/** The app's rem, as in the NativeWind classes used elsewhere. */
const REM = Platform.OS === "web" ? 16 : 14;

const styles = StyleSheet.create({
  card: {
    margin: 5,
    borderWidth: 1,
    borderRadius: 0.75 * REM,
    overflow: "hidden",
  },
  image: { width: "100%", aspectRatio: 1 },
  badge: {
    position: "absolute",
    top: 0.5 * REM,
    right: 0.5 * REM,
    borderRadius: 999,
    paddingHorizontal: 0.5 * REM,
    paddingVertical: 0.125 * REM,
  },
  badgeText: {
    color: "#fff",
    fontFamily: FONT.regular,
    fontWeight: "700",
    fontSize: 0.75 * REM,
    lineHeight: 1 * REM,
  },
  category: {
    position: "absolute",
    bottom: 0.5 * REM,
    left: 0.5 * REM,
    borderRadius: 999,
    paddingHorizontal: 0.625 * REM,
    paddingVertical: 0.125 * REM,
  },
  categoryText: {
    fontFamily: FONT.regular,
    fontWeight: "500",
    fontSize: 10,
    textTransform: "capitalize",
  },
  info: { padding: 0.75 * REM, gap: 0.5 * REM },
  name: {
    fontFamily: FONT.bold,
    fontWeight: "700",
    fontSize: 1 * REM,
    lineHeight: 1.5 * REM,
  },
  prices: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  mrp: { alignItems: "flex-end" },
  label: { fontFamily: FONT.regular, fontSize: 10 },
  price: {
    fontFamily: FONT.regular,
    fontWeight: "600",
    fontSize: 0.875 * REM,
    lineHeight: 1.25 * REM,
  },
  separator: { width: 1, height: 20 },
  profit: {
    borderRadius: 0.5 * REM,
    borderWidth: 1,
    borderColor: "#22c55e",
    backgroundColor: "#22c55e30",
    paddingHorizontal: 0.5 * REM,
    paddingVertical: 0.375 * REM,
  },
  profitText: {
    color: "#22c55e",
    fontFamily: FONT.regular,
    fontWeight: "600",
    fontSize: 0.75 * REM,
    lineHeight: 1 * REM,
    textAlign: "center",
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    padding: 0.625 * REM,
    alignItems: "flex-end",
    borderRadius: 12,
    pointerEvents: "none",
  },
  check: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
});
