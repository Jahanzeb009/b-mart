import { ProductCategoryTypes } from "@types";
import { useTheme } from "@src/theme";
import { forwardRef, memo, useMemo } from "react";
import { FlatList } from "react-native";
import { RectButton } from "react-native-gesture-handler";
import { Text } from "./ui/text";
import { Box } from "./ui/box";

const ALL_CATEGORY: ProductCategoryTypes = { id: "", name: "all" };

/** Memoised: a tap changes two chips, so the others don't render again. */
const CategoryChip = memo(
  ({
    item,
    isSelected,
    onPress,
  }: {
    item: ProductCategoryTypes;
    isSelected: boolean;
    onPress: (item: ProductCategoryTypes) => void;
  }) => {
    const { colors } = useTheme();

    return (
      <RectButton style={{ borderRadius: 100 }} onPress={() => onPress(item)}>
        <Box
          className="rounded-full px-4 py-2"
          style={{
            backgroundColor: isSelected ? colors.primary : colors.card,
            borderWidth: 1,
            borderColor: isSelected ? colors.primary : colors.border,
          }}
        >
          <Text
            className="text-sm font-medium capitalize"
            style={{ color: isSelected ? "#fff" : colors.text }}
          >
            {item.name}
          </Text>
        </Box>
      </RectButton>
    );
  },
);

CategoryChip.displayName = "CategoryChip";

export const ChipsContainer = forwardRef<
  FlatList,
  {
    categories: ProductCategoryTypes[];
    onPress: (item: ProductCategoryTypes) => void;
    selectedCategory: ProductCategoryTypes;
    productCounts?: Record<string, number>;
  }
>(({ categories, onPress, selectedCategory, productCounts }, ref) => {
  const sortedCategories = useMemo(() => {
    const filtered = categories?.filter((c) => c.name !== "all") ?? [];
    return [ALL_CATEGORY, ...filtered];
  }, [categories]);

  return (
    <FlatList
      horizontal
      ref={ref}
      data={sortedCategories}
      showsHorizontalScrollIndicator={false}
      // `scrollToIndex` can only reach chips that have been rendered.
      initialNumToRender={sortedCategories.length}
      keyExtractor={(item) => item.id || "all"}
      contentContainerStyle={{
        gap: 8,
        paddingHorizontal: 15,
        paddingVertical: 4,
      }}
      renderItem={({ item }) => {
        const isSelected =
          item.name === "all"
            ? selectedCategory.name === "all"
            : selectedCategory?.id === item.id;

        return (
          <CategoryChip item={item} isSelected={isSelected} onPress={onPress} />
        );
      }}
    />
  );
});
