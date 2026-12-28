import { useSyncExternalStore } from "react";
import type { KhataItemTypes, ProductCategoryTypes } from "../types";

/** What each sheet is opened with, and what it hands back when it closes. */
export type SheetDefinitions = {
  "add-category-sheet": { payload: undefined; result: string };
  "add-khata-sheet": {
    payload: { item?: KhataItemTypes; uniqueCustNames: string[] };
    result: undefined;
  };
  "show-all-categories-sheet": {
    payload: {
      categories: ProductCategoryTypes[];
      selectedCategory: ProductCategoryTypes;
      onPress: (index: number) => void;
    };
    result: ProductCategoryTypes;
  };
};

export type SheetId = keyof SheetDefinitions;
type Payload<K extends SheetId> = SheetDefinitions[K]["payload"];
type Result<K extends SheetId> = SheetDefinitions[K]["result"];

export type SheetProps<K extends SheetId> = {
  /** False while the sheet is mounted ahead of time, hidden. */
  isOpen: boolean;
  payload: Payload<K>;
  /** Closes this sheet. `show()` resolves with `result` once it is off screen. */
  close: (result?: Result<K>) => void;
};

export type SheetRequest = {
  key: number;
  id: SheetId;
  payload: unknown;
  result?: unknown;
  /** Set once the sheet has asked to close, while its exit animation runs. */
  closing?: boolean;
  resolve: (result: any) => void;
};

let nextKey = 0;
let active: SheetRequest | null = null;
let queued: SheetRequest | null = null;
let prepared = false;
const listeners = new Set<() => void>();

const setActive = (next: SheetRequest | null) => {
  active = next;
  listeners.forEach((listener) => listener());
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

type ShowArgs<K extends SheetId> =
  Payload<K> extends undefined ? [] : [options: { payload: Payload<K> }];

export const SheetManager = {
  /** Mounts the blank khata form ahead of time, so it opens at once. */
  prepare() {
    if (prepared) return;
    prepared = true;
    listeners.forEach((listener) => listener());
  },

  /**
   * Opens a sheet. Resolves when it has fully closed, with the value the sheet
   * passed to `close`, or `undefined` if the user dismissed it.
   *
   * A second call while a sheet is open is ignored (double taps). One made
   * during the exit animation opens as soon as that finishes.
   */
  show<K extends SheetId>(
    id: K,
    ...[options]: ShowArgs<K>
  ): Promise<Result<K> | undefined> {
    return new Promise((resolve) => {
      if (active && (!active.closing || queued)) {
        resolve(undefined);
        return;
      }
      const request: SheetRequest = {
        key: ++nextKey,
        id,
        payload: options?.payload,
        resolve,
      };
      if (active) queued = request;
      else setActive(request);
    });
  },
};

/** Records the value `show()` resolves with, before the exit animation runs. */
export const beginClose = (request: SheetRequest, result: unknown) => {
  request.result = result;
  request.closing = true;
};

/** Called by the host when the native sheet has finished closing. */
export const finishSheet = (request: SheetRequest) => {
  if (active !== request) return;
  const next = queued;
  queued = null;
  setActive(next);
  request.resolve(request.result);
};

export const useActiveSheet = () =>
  useSyncExternalStore(
    subscribe,
    () => active,
    () => null,
  );

export const useSheetsPrepared = () =>
  useSyncExternalStore(
    subscribe,
    () => prepared,
    () => false,
  );
