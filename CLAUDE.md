# B Mart

Expo app for a shop: product rate list (invoice price, MRP, margin) and a khata (customer credit) book. Android, iOS and web. README.md has features and setup.

## Rules
- Reply to the user in Roman Urdu.
- The backend is live and there is no staging. Never save, edit or delete data while testing; the user tests saving.
- The GitHub repo is public. Never commit real khata customers or amounts.
- Commit or push only when asked, one kind of change per commit. `test.py` stays out of commits.
- `patches/@expo+ui+*.patch` (`matchContents` in the menu) is the user's own. Run `npx patch-package` after `yarn add/remove`.

## Stack
Expo SDK 58, RN 0.88 (New Architecture), React 19 with React Compiler, Expo Router, NativeWind 4 + gluestack, `@expo/ui`, Reanimated 4, FlashList 2, react-native-keyboard-controller, Supabase, FCM, Fuse.js. Package manager: yarn v1.

## Commands
- `yarn android` / `yarn ios`: development build (Expo Go does not work). `yarn start`: Metro.
- `npx tsc --noEmit`: had 27 known errors in December 2026; add none.
- There are no test files.
- `android/` and `ios/` are generated and git-ignored; native settings belong in `app.json` or `src/plugins/`.

## Map
- `app/_layout.tsx`: providers, auth redirect, `AppDock`, `Sheets`.
- `app/(tabs)/(home)`, `khata`, `profile`: the tabs. All mount at startup and are never frozen. The tab bar is `src/dock/`, not the navigator's.
- `app/(product)/add.tsx`: add and edit. `details.tsx`: product details.
- `src/hooks/useRealtimeTable.ts`: data layer. AsyncStorage cache, then Supabase sync and realtime.
- `src/network/`: Supabase queries, image upload, push.
- `src/sheets/`: open with `SheetManager.show(id, { payload })`, which resolves with the result. On Android, sheets with text fields use our own `KeyboardSheet` so the keyboard opens with them; the rest are native.
- `src/dock/dockStore.ts`: screens set the dock with `useAppDock`. Kept outside React so tab presses don't re-render lists.
- `src/helper/khataCalc.ts`: khata totals (`soap *2x50` = 100; without `*`, plain numbers are added).
- `src/theme.ts`: colours are hex strings, so `colors.text + "80"` works.
- `*.android.tsx` / `*.web.tsx` hold platform versions. Import aliases are in `tsconfig.json`.

## Supabase
Tables `products`, `categories`, `khata`, `users`; bucket `product_images` (`<product id>/<file>`). Image transforms are not enabled on the current plan. Call `ensureSession()` before queries. RLS: only accounts in `private.shop_members` can use the four tables; a new account must be added there or it sees empty lists.

## Lists and images
- Never put a `key` on or inside a FlashList item: it makes the list rebuild cards instead of re-using them.
- `ProductRenderItem.tsx` uses plain views and `StyleSheet` on purpose; no gluestack/NativeWind wrappers or per-image state there.
- `src/helper/productImages.ts` keeps every product photo on the phone in `cache/product_photos/`: the full photo and a 540 px `card-` copy for the list. File names come from the URL, so a changed URL is a new photo. `app/download-photos.tsx` downloads all of them once after login (flag `@product_photos_ready`); after that Home fetches only new ones and deletes unused ones. Not on web.
- Every main photo is uploaded under a new name (`photo-<time>.jpg`), so a replaced photo has a new URL. The old file stays in storage. Older photos still have `<id>.jpg?v=<time>` or `product_image.jpg` URLs.
- Uploads are shrunk first by `src/helper/shrinkPhoto.ts` (longest side 1600 px, JPEG).
- `KhataRenderItem` is memoised: pass stable callbacks.
- `src/helper/savedRows.ts`: `add.tsx` hands a saved row straight to Home. In `useRealtimeTable`, syncs go by the newest server `updated_at`, never the phone's clock.
- Judge speed only in a release build; development builds are much slower.

## Known bugs (not fixed)
- Add Product crashes without a category (`selectedCategory.id` in `add.tsx`).
- `deleteProducts` removes `<id>.png`, but uploads go to `<id>/<file>`, so photos stay in storage.
