# B Mart

B Mart is a shop management app built with **React Native** and **Expo**. It keeps a shop's product rates in one place (cost, retail price and profit) and replaces the paper **khata** (customer credit book) with one that adds itself up. Changes sync in real time between everyone signed in.

It runs on **Android** and **iOS**, and the same code also targets the **web**.

## Screenshots

| Home | Home (light) | Product details |
|:---:|:---:|:---:|
| <img src="./screenshots/home.png" width="260" alt="Product list in dark mode" /> | <img src="./screenshots/home-light.png" width="260" alt="Product list in light mode" /> | <img src="./screenshots/details.png" width="260" alt="Product details with prices and profit" /> |

| Edit product | Khata book | Khata entry |
|:---:|:---:|:---:|
| <img src="./screenshots/edit.png" width="260" alt="Edit product form" /> | <img src="./screenshots/khata.png" width="260" alt="Khata entries grouped by day" /> | <img src="./screenshots/khata-entry.png" width="260" alt="Khata entry with live calculation" /> |

_The khata screenshots use made-up customers and amounts._

## Features

### Products
- Product cards with image, category, invoice price, MRP, profit and margin percentage
- Total margin for the products being shown
- Category filters and fuzzy search
- Add, edit and delete products, with a main image, extra attachments and notes
- Full-screen image viewer

### Khata book
- Credit entries grouped by day, with a total for each entry and each day
- Totals are worked out from the description as you type (see below)
- Customer name suggestions from earlier entries
- Tick an entry when it is settled, with an undo delay you can set from 1 to 60 seconds

### Across the app
- Real-time sync, pull to refresh, and a local cache of the last synced data
- Username and password login
- Push notifications
- Light and dark themes
- Native bottom sheets, menus and loading indicators

## Khata calculations

Each line of a khata description is calculated on its own, and the results are added together. A `*` turns a line into a calculation, where `x` also means multiply. Without a `*`, the whole numbers standing on their own are added up.

| Line | Result | Why |
|---|---:|---|
| `sugar 100` | 100 | Plain amount |
| `soap *2x50` | 100 | 2 × 50 |
| `soap 2*50` | 100 | 2 × 50 |
| `chai *(2+3)x20` | 100 | Brackets work too |
| `lays 3x 150` | 150 | No `*`, so `3x` is treated as text |

The parser is in [`src/helper/khataCalc.ts`](./src/helper/khataCalc.ts).

## Tech stack

| Area | Tools |
|---|---|
| App | Expo SDK 58, React Native 0.88, React 19, TypeScript |
| Navigation | Expo Router |
| UI | NativeWind, gluestack-ui, Expo UI (Jetpack Compose and SwiftUI) |
| Motion and input | Reanimated, Gesture Handler, Keyboard Controller |
| Lists and search | FlashList, Fuse.js |
| Backend | Supabase (database, auth, storage, realtime) |
| Notifications | Firebase Cloud Messaging |
| Builds and updates | EAS Build, EAS Update |

## Getting started

You need Node.js 22.13+ or 24.3+, Yarn 1, and Android Studio and/or Xcode.

> The app uses custom native modules, so it needs a development build and does not run in Expo Go.

```bash
git clone https://github.com/Jahanzeb009/b-mart.git
cd b-mart
yarn install

yarn android   # build and run on Android
yarn ios       # build and run on iOS
```

`yarn install` also applies the fixes in `patches/`. After the first build, `yarn start` is enough unless native dependencies change.

Signing in needs an account on the shop's Supabase project. To use your own backend, change the client in `src/network/supabase/` and the Firebase files (`google-services.json` and `GoogleService-Info.plist`).

| Command | What it does |
|---|---|
| `yarn start` | Start the development server |
| `yarn android` | Build and run on Android |
| `yarn ios` | Build and run on iOS |
| `yarn web` | Start the web version |

## Project structure

```text
app/                 Screens and routes (Expo Router)
├── (tabs)/          Home, Khata and Profile
├── (product)/       Product details and add/edit form
└── login.tsx
src/
├── components/      Shared UI components
├── dock/            Animated bottom tab bar
├── helper/          Khata calculations
├── hooks/           Realtime data, sync and layout hooks
├── navigation/      Shared header options
├── network/         Supabase, notifications and data requests
├── plugins/         Expo config plugins
├── sheets/          Bottom sheets
└── theme.ts         Colours and fonts
patches/             Dependency fixes applied on install
```
