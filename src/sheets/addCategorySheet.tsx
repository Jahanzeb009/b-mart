import { useLayoutEffect, useRef, useState } from "react";
import { TextInputInstance, View } from "react-native";
import CustomInput from "@components/CustomInput";
import CustomButton from "@components/CustomButton";
import type { SheetProps } from "./SheetManager";
import { AUTO_FOCUS_ON_OPEN, focusOnOpen } from "./focusOnOpen";

const AddCategorySheet = ({
  isOpen,
  close,
}: SheetProps<"add-category-sheet">) => {
  const [categoryName, setCategoryName] = useState("");
  const inputRef = useRef<TextInputInstance>(null);

  useLayoutEffect(() => {
    if (AUTO_FOCUS_ON_OPEN || !isOpen) return;
    return focusOnOpen(() => inputRef.current);
  }, [isOpen]);

  return (
    <View style={{ padding: 15, gap: 15 }}>
      <CustomInput
        // @ts-ignore CustomInput types `ref` as the instance itself
        ref={inputRef}
        autoFocus={AUTO_FOCUS_ON_OPEN}
        label="Category Name"
        placeholder="Enter category name"
        value={categoryName}
        onChangeText={(value) => setCategoryName(value.toLowerCase())}
        returnKeyType="done"
        onSubmitEditing={() => close(categoryName)}
      />
      <CustomButton label="Save" onPress={() => close(categoryName)} />
    </View>
  );
};

export default AddCategorySheet;
