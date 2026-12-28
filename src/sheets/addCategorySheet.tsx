import { useEffect, useRef, useState } from "react";
import { TextInputInstance, View } from "react-native";
import CustomInput from "@components/CustomInput";
import CustomButton from "@components/CustomButton";
import type { SheetProps } from "./SheetManager";
import { AUTO_FOCUS_ON_OPEN, focusAfterOpen } from "./focusAfterOpen";

const AddCategorySheet = ({ close }: SheetProps<"add-category-sheet">) => {
  const [categoryName, setCategoryName] = useState("");
  const inputRef = useRef<TextInputInstance>(null);

  useEffect(() => focusAfterOpen(() => inputRef.current), []);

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
