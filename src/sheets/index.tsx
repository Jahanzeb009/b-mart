import { useRef, type ComponentType } from "react";
import { Platform } from "react-native";
import BottomSheet from "@expo/ui/community/bottom-sheet";
import { useTheme } from "@src/theme";

import AddCategorySheet from "./addCategorySheet";
import AddKhataSheet from "./addKhataSheet";
import { isKeyboardSheet, KeyboardSheets } from "./KeyboardSheets";
import ShowAllCategoriesSheet from "./showAllCategoriesSheet";
import {
  beginClose,
  finishSheet,
  useActiveSheet,
  type SheetId,
  type SheetProps,
  type SheetRequest,
} from "./SheetManager";

export { SheetManager } from "./SheetManager";

type SheetConfig<K extends SheetId> = {
  component: ComponentType<SheetProps<K>>;
  /** Leave out to size the sheet to its content. */
  snapPoints?: string[];
};

const SHEETS: { [K in SheetId]: SheetConfig<K> } = {
  "add-category-sheet": { component: AddCategorySheet },
  "add-khata-sheet": { component: AddKhataSheet },
  "show-all-categories-sheet": {
    component: ShowAllCategoriesSheet,
    snapPoints: ["50%", "90%"],
  },
};

const ActiveSheet = ({ request }: { request: SheetRequest }) => {
  const { colors } = useTheme();
  const sheetRef = useRef<BottomSheet>(null);
  const { component, snapPoints } = SHEETS[request.id];
  // `SheetManager.show` already ties the payload type to the id.
  const Content = component as ComponentType<{
    isOpen: boolean;
    payload: unknown;
    close: (result?: unknown) => void;
  }>;

  const close = (result?: unknown) => {
    beginClose(request, result);
    sheetRef.current?.close();
  };

  return (
    <BottomSheet
      ref={sheetRef}
      snapPoints={snapPoints}
      enablePanDownToClose
      backgroundStyle={{ backgroundColor: colors.background }}
      onClose={() => finishSheet(request)}
    >
      <Content isOpen payload={request.payload} close={close} />
    </BottomSheet>
  );
};

/** Renders whichever sheet is open. Mount once, inside the theme provider. */
export const Sheets = () => {
  const request = useActiveSheet();
  const withKeyboard =
    Platform.OS === "android" && !!request && isKeyboardSheet(request.id);

  return (
    <>
      {Platform.OS === "android" && (
        <KeyboardSheets request={withKeyboard ? request : null} />
      )}
      {request && !withKeyboard && (
        <ActiveSheet key={request.key} request={request} />
      )}
    </>
  );
};
