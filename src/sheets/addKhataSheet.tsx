import { useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  FlatList,
  Pressable,
  ScrollView,
  ScrollViewInstance,
  TextInputInstance,
  useWindowDimensions,
  View,
} from "react-native";
import { FileText, User } from "lucide-react-native";
import { useTheme } from "@src/theme";
import { Heading } from "../components/ui/heading";
import { VStack } from "../components/ui/vstack";
import { HStack } from "../components/ui/hstack";
import { Text } from "../components/ui/text";
import CustomInput from "../components/CustomInput";
import CustomButton from "../components/CustomButton";
import CalcGhostText, { CALC_FONT } from "../components/Khata/CalcGhostText";
import { formatAmount, parseKhata } from "../helper";
import { sendKhataPush } from "../network/push";
import { createKhata, updateKhata } from "../network";
import { ensureSession } from "../network/supabase";
import { formatCurrency } from "../utils";
import type { SheetProps } from "./SheetManager";
import { AUTO_FOCUS_ON_OPEN, focusOnOpen } from "./focusOnOpen";

/**
 * Share of the screen the fields may take before they scroll. Leaves room for
 * the title, the buttons and the keyboard, so Save is always reachable.
 */
const MAX_FIELDS_HEIGHT = 0.36;

const AddKhataSheet = ({
  isOpen,
  payload,
  close,
}: SheetProps<"add-khata-sheet">) => {
  const { colors } = useTheme();
  const { height: windowHeight } = useWindowDimensions();

  const { uniqueCustNames, item: editingItem } = payload;
  const isEditMode = !!editingItem;

  const [isCustInputFocused, setIsCustInputFocused] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [userInput, setUserInput] = useState({
    cust_name: editingItem?.cust_name ?? "",
    description: editingItem?.description ?? "",
  });

  const breakdown = useMemo(
    () => parseKhata(userInput.description),
    [userInput.description],
  );
  const totalAmount = formatAmount(breakdown.total);

  const inputRefs = useRef<Record<string, any>>({});
  const scrollRef = useRef<ScrollViewInstance>(null);
  const caretAtEnd = useRef(false);
  const contentHeight = useRef(0);

  const setInputRef = (name: string) => (ref: TextInputInstance) => {
    inputRefs.current[name] = ref;
  };

  useLayoutEffect(() => {
    if (AUTO_FOCUS_ON_OPEN || !isOpen) return;
    return focusOnOpen(
      () => inputRefs.current[isEditMode ? "cust_desc" : "cust_name"],
    );
  }, [isOpen, isEditMode]);

  const suggestions = isCustInputFocused
    ? uniqueCustNames.filter((n) =>
        n.toLowerCase().includes(userInput.cust_name.toLowerCase()),
      )
    : [];

  const handleSave = async () => {
    const { cust_name, description } = userInput;

    if (!cust_name.trim()) return;

    setIsSaving(true);
    try {
      const session = await ensureSession();
      const userId = session?.user?.id;
      if (!userId) {
        Alert.alert(
          "Authentication Error!",
          "Session expired, Please login again!",
        );
        return;
      }

      if (isEditMode && editingItem) {
        const result = await updateKhata({
          id: editingItem.id,
          cust_name: cust_name.trim(),
          description: description.trim(),
          updated_by: userId,
        });
        if (result) {
          close();
        }
      } else {
        const result = await createKhata({
          cust_name: cust_name.trim(),
          description: description.trim(),
          created_by: userId,
        });
        if (result) {
          sendKhataPush({
            cust_name: result.cust_name,
            description: result.description,
          });
          close();
        }
      }
    } catch (e) {
      console.error("Error saving khata:", e);
    } finally {
      setIsSaving(false);
    }
  };

  const handleUserInput = (key: keyof typeof userInput) => (value: any) => {
    setUserInput((pre) => ({ ...pre, [key]: value }));
  };

  return (
    <View style={{ paddingHorizontal: 15, paddingBottom: 12 }}>
      <HStack className="justify-between items-center">
        <Heading size="xl" style={{ color: colors.text }}>
          {isEditMode ? "Update Khata Entry" : "New Khata Entry"}
        </Heading>
        <Heading
          size="2xl"
          style={{
            color: colors.primary,
            opacity: +totalAmount !== 0 ? 1 : 0,
          }}
        >
          {formatCurrency(+totalAmount, true)}
        </Heading>
      </HStack>

      <ScrollView
        ref={scrollRef}
        nestedScrollEnabled
        style={{ maxHeight: windowHeight * MAX_FIELDS_HEIGHT, marginTop: 12 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        // Keep the line being typed visible as the description grows.
        onContentSizeChange={(_, height) => {
          if (height > contentHeight.current && caretAtEnd.current) {
            scrollRef.current?.scrollToEnd({ animated: true });
          }
          contentHeight.current = height;
        }}
      >
        <VStack className="gap-2">
          <CustomInput
            // @ts-ignore CustomInput types `ref` as the instance itself
            ref={setInputRef("cust_name")}
            autoFocus={AUTO_FOCUS_ON_OPEN && !isEditMode}
            label="Customer Name"
            onFocus={() => setIsCustInputFocused(true)}
            onBlur={() => setIsCustInputFocused(false)}
            placeholder="Enter customer name"
            value={userInput.cust_name}
            leftIcon={<User color={colors.text} />}
            onChangeText={handleUserInput("cust_name")}
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => inputRefs.current.cust_desc?.focus()}
          />

          {suggestions.length > 0 && (
            <FlatList
              horizontal
              data={suggestions}
              keyExtractor={(name) => name}
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ gap: 6 }}
              renderItem={({ item: name }) => (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => handleUserInput("cust_name")(name)}
                  // NativeWind drops function styles, so press feedback is a class.
                  className="active:opacity-60"
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                    borderRadius: 100,
                    backgroundColor: colors.card,
                    borderWidth: 1,
                    borderColor: colors.border,
                  }}
                >
                  <Text style={{ color: colors.text }}>{name}</Text>
                </Pressable>
              )}
            />
          )}

          <CustomInput
            // @ts-ignore CustomInput types `ref` as the instance itself
            ref={setInputRef("cust_desc")}
            autoFocus={AUTO_FOCUS_ON_OPEN && isEditMode}
            label="Description"
            multiline
            scrollEnabled={false}
            allowFontScaling={false}
            textAlignVertical="top"
            style={{ minHeight: 100, ...CALC_FONT }}
            containerStyle={{ alignItems: "flex-start" }}
            placeholder={
              "Items, notes, or details...\nuse * to calculate, e.g. soap *2x50"
            }
            value={userInput.description}
            overlay={<CalcGhostText lines={breakdown.lines} />}
            leftIcon={
              <FileText color={colors.text} style={{ marginTop: 15 }} />
            }
            onChangeText={handleUserInput("description")}
            onBlur={() => {
              caretAtEnd.current = false;
            }}
            onSelectionChange={({ nativeEvent: { selection } }) => {
              caretAtEnd.current =
                selection.end >= userInput.description.length;
            }}
          />
        </VStack>
      </ScrollView>

      <HStack className="justify-end gap-3 mt-3">
        <CustomButton
          label="Cancel"
          variant="outline"
          onPress={() => close()}
          textStyle={{ color: colors.text }}
        />
        <CustomButton
          label={isEditMode ? "Update Entry" : "Save Entry"}
          onPress={handleSave}
          loading={isSaving}
          disabled={
            !userInput.cust_name.trim() || !userInput.description.trim()
          }
        />
      </HStack>
    </View>
  );
};

export default AddKhataSheet;
