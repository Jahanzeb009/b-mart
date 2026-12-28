import { useEffect, useState } from "react";
import {
  AndroidSoftInputModes,
  KeyboardController,
} from "react-native-keyboard-controller";
import AddCategorySheet from "./addCategorySheet";
import AddKhataSheet from "./addKhataSheet";
import { KeyboardSheet } from "./KeyboardSheet";
import {
  useSheetsPrepared,
  type SheetDefinitions,
  type SheetId,
  type SheetRequest,
} from "./SheetManager";

type KhataPayload = SheetDefinitions["add-khata-sheet"]["payload"];

const BLANK_KHATA: KhataPayload = { uniqueCustNames: [] };

/** Sheets with a text field, which open together with the keyboard. */
export const isKeyboardSheet = (id: SheetId) =>
  id === "add-khata-sheet" || id === "add-category-sheet";

/**
 * Android only. The blank khata form waits below the screen once the Khata tab
 * has been opened; the others depend on what was tapped, so they mount then.
 */
export const KeyboardSheets = ({
  request,
}: {
  request: SheetRequest | null;
}) => {
  const isKhata = request?.id === "add-khata-sheet";
  const khata = isKhata ? (request.payload as KhataPayload) : null;
  const isNewKhata = !!khata && !khata.item;
  const prepared = useSheetsPrepared();

  // A new key per use, so the next form starts out blank.
  const newRequest = isNewKhata ? request : null;
  const [form, setForm] = useState({ key: 0, request: newRequest });
  if (form.request !== newRequest) {
    setForm({
      key: form.request ? form.key + 1 : form.key,
      request: newRequest,
    });
  }

  // The app's default mode slides the whole window up for a low field. Add
  // Product, where the category sheet opens, already sets this for itself.
  useEffect(() => {
    if (!isKhata) return;
    KeyboardController.setInputMode(
      AndroidSoftInputModes.SOFT_INPUT_ADJUST_RESIZE,
    );
    return () => KeyboardController.setDefaultMode();
  }, [isKhata]);

  return (
    <>
      {(prepared || isNewKhata) && (
        <KeyboardSheet request={newRequest}>
          {(close) => (
            <AddKhataSheet
              key={form.key}
              isOpen={isNewKhata}
              payload={khata && isNewKhata ? khata : BLANK_KHATA}
              close={close}
            />
          )}
        </KeyboardSheet>
      )}

      {request && !isNewKhata && (
        <KeyboardSheet key={request.key} request={request}>
          {(close) =>
            khata ? (
              <AddKhataSheet isOpen payload={khata} close={close} />
            ) : (
              <AddCategorySheet isOpen payload={undefined} close={close} />
            )
          }
        </KeyboardSheet>
      )}
    </>
  );
};
