import { BottomSheetScrollView } from "@expo/ui/community/bottom-sheet";
import { Chip } from "react-native-paper";
import { selectionAsync } from "expo-haptics";
import { Text } from "@components/ui/text";
import { Box } from "@components/ui/box";
import { useTheme } from "@src/theme";
import type { SheetProps } from "./SheetManager";

const ShowAllCategoriesSheet = ({
  payload,
  close,
}: SheetProps<"show-all-categories-sheet">) => {
  const { colors } = useTheme();

  return (
    <BottomSheetScrollView
      nestedScrollEnabled
      contentContainerStyle={{ padding: 20, gap: 20 }}
    >
      <Text style={{ color: colors.text, fontWeight: "bold" }} size="2xl">
        Select Category
      </Text>

      <Box className="flex-row gap-4 flex-wrap">
        {payload.categories.map((item, i) => {
          const isSelectedChip = payload.selectedCategory?.id === item.id;
          return (
            <Chip
              key={item.id || item.name}
              textStyle={{ textTransform: "capitalize" }}
              onPress={() => {
                selectionAsync();
                close(item);
                payload.onPress(i);
              }}
              style={{
                borderWidth: 1,
                borderColor: isSelectedChip ? colors.primary : colors.border,
              }}
              theme={{
                roundness: 5,
                colors: {
                  secondaryContainer: isSelectedChip
                    ? colors.primary
                    : colors.card,
                  onSecondaryContainer: isSelectedChip ? "white" : colors.text,
                },
              }}
            >
              {item.name}
            </Chip>
          );
        })}
      </Box>
    </BottomSheetScrollView>
  );
};

export default ShowAllCategoriesSheet;
