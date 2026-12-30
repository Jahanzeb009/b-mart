import {
  View,
  FlatList,
  useWindowDimensions,
  Platform,
  ScrollView,
  Pressable,
  Alert,
} from "react-native";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useTheme } from "@src/theme";
import { router, Stack } from "expo-router";
import { deleteProducts, getCategories } from "@network";
import { useRealtimeTable } from "@src/hooks/useRealtimeTable";
import { syncProductPhotos } from "@src/helper/productImages";
import { useSyncOnFocus } from "@src/hooks/useSyncOnFocus";
import { ProductRenderItem } from "@components/ProductRenderItem";
import * as Haptics from "expo-haptics";
import { ProductCategoryTypes, ProductTypes } from "@types";
import { SheetManager } from "@/src/sheets";
import Fuse from "fuse.js";
import { RectButton } from "react-native-gesture-handler";
import { useHeaderInset } from "@src/hooks/useHeaderInset";
import { FlashList, FlashListRef } from "@shopify/flash-list";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  Trash2,
  Brackets,
  X,
  Search,
  Package,
  CheckCheck,
} from "lucide-react-native";
import { debounce } from "lodash";
import { ChipsContainer } from "@components/ChipsContainer";
import LoadingIndicator from "@components/LoadingIndicator";
import { PullToRefresh } from "@components/PullToRefresh";
import { VStack } from "@components/ui/vstack";
import { LinearGradient } from "expo-linear-gradient";
import { useAppDock } from "@src/dock";
import CustomInput from "@components/CustomInput";
import { Box } from "@components/ui/box";
import { Heading } from "@components/ui/heading";
import { Text } from "@components/ui/text";
import { formatCurrency } from "@utils";
import { colorScheme } from "nativewind";

const options = {
  keys: ["name", "invoice", "mrp", "category_id"],
  threshold: 0.3,
  includeScore: true,
};

let fuse: Fuse<ProductTypes>;

const setupFuse = (data: ProductTypes[]) => {
  fuse = new Fuse(data, options);
};

// By default FlashList follows the product that was on top when the data
// changes, so going back to "All" would land in the middle of the list.
const KEEP_SCROLL_OFFSET = { disabled: true };

const Home = () => {
  const { colors, dark } = useTheme();

  let { width } = useWindowDimensions();
  width -= 30 + 15;

  const {
    data: productList,
    lastSyncAt,
    isSyncing,
    refresh,
    sync,
    removeRows,
  } = useRealtimeTable<ProductTypes>({
    table: "products",
    selectQuery: "*",
  });

  useSyncOnFocus(sync);

  // Fetches photos that were added or replaced. Waits for the sync to settle.
  useEffect(() => {
    if (isSyncing) return;
    const controller = new AbortController();
    const timer = setTimeout(
      () => syncProductPhotos(productList, { signal: controller.signal }),
      3000,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [productList, isSyncing]);

  const [isEditingMode, setIsEditingMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [categories, setCategories] = useState<ProductCategoryTypes[]>([]);
  const [queryText, setQueryText] = useState("");

  const [selectedCategory, setSelectedCategory] =
    useState<ProductCategoryTypes>({
      id: "",
      name: "all",
    });

  const flatRef = useRef<FlatList>(null);
  const ListRef = useRef<FlashListRef<ProductTypes[]> | null>(null);
  const ScrollViewRef = useRef<ScrollView | null>(null);

  // For a new filter or search, not for data that syncs in the background.
  const scrollToTop = useCallback(() => {
    if (Platform.OS === "web") {
      ScrollViewRef.current?.scrollTo({ y: 0, animated: false });
    } else {
      ListRef.current?.scrollToOffset({ offset: 0, animated: false });
    }
  }, []);

  const toggleSelect = (id: string) => {
    Haptics.selectionAsync();

    setSelectedIds((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(id)) {
        newSet.delete(id);
      } else {
        newSet.add(id);
      }
      return newSet;
    });
  };

  const _getCategories = useCallback(async () => {
    try {
      const cats = await getCategories();
      if (!Array.isArray(cats)) return;
      setCategories((prev) => {
        if (JSON.stringify(prev) === JSON.stringify(cats)) return prev;
        AsyncStorage.setItem("@categories", JSON.stringify(cats));
        return cats;
      });
    } catch (e) {
      console.log("_getCategories error ", e);
    }
  }, []);

  useEffect(() => {
    AsyncStorage.getItem("@categories").then((cached) => {
      if (cached) {
        try {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed)) setCategories(parsed);
        } catch {}
      }
      _getCategories();
    });
  }, [_getCategories]);

  const sortedProducts = useMemo(() => {
    return [...productList].sort((a, b) => {
      const _a = new Date(a.updated_at!);
      const _b = new Date(b.updated_at!);
      return _b.getTime() - _a.getTime();
    });
  }, [productList]);

  // Debounced search function
  const debouncedSearch = useCallback(
    debounce((query) => {
      scrollToTop();
      setQueryText(query);
    }, 250),
    [],
  );

  // Handle text input change
  const handleSearchChange = (text: string) => {
    debouncedSearch(text);
  };

  // Re-setup fuse when productList changes
  useEffect(() => {
    if (!sortedProducts.length) return;
    setupFuse(sortedProducts);
  }, [sortedProducts]);

  // Derive filtered data with useMemo instead of state + useEffect
  const filterData = useMemo(() => {
    if (!sortedProducts.length) return [];

    let filtered = sortedProducts;

    // 1. Category filter
    if (selectedCategory.name !== "all") {
      filtered = filtered.filter((p) => p.category_id === selectedCategory.id);
    }

    // 2. Search with Fuse.js
    if (queryText.trim() && fuse) {
      const result = fuse.search(queryText);
      filtered = result.map((r) => r.item);
    }

    return filtered;
  }, [queryText, selectedCategory, sortedProducts]);

  const onPressChip = useCallback(
    (item: ProductCategoryTypes) => {
      Haptics.selectionAsync();
      scrollToTop();
      setSelectedCategory(item);
    },
    [scrollToTop],
  );

  const onPressFab = async () => {
    Haptics.selectionAsync();
    if (isEditingMode) {
      if (!selectedIds.size) return;
      try {
        const ids = Array.from(selectedIds);
        removeRows(ids);
        setIsEditingMode(false);
        setSelectedIds(new Set());
        await deleteProducts(selectedIds);
      } catch (error) {
        console.log("error deleting product", error);
      }
    } else {
      router.navigate({
        pathname: "/(product)/add",
        params: {
          selectedCategory:
            selectedCategory.name === "all"
              ? JSON.stringify({})
              : JSON.stringify(selectedCategory),
        },
      });
    }
  };

  const headerInset = useHeaderInset();
  const { height: dockHeight } = useAppDock({
    mode: isEditingMode ? "hidden" : "full",
    active: "home",
    onPlus: onPressFab,
  });

  const onLongPress = useCallback((item: ProductTypes) => {
    setIsEditingMode((pre) => !pre);
    setSelectedIds(new Set([item.id]));
  }, []);

  const handleCancelEditMode = useCallback(() => {
    setIsEditingMode(false);
    setSelectedIds(new Set());
  }, []);

  const handleSelectAll = useCallback(() => {
    if (selectedIds.size === filterData.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filterData.map((item) => item.id)));
    }
  }, [filterData, selectedIds.size]);

  const handleDeleteSelected = useCallback(() => {
    if (selectedIds.size === 0) return;
    Alert.alert(
      "Delete Products",
      `Are you sure you want to delete ${selectedIds.size} ${selectedIds.size === 1 ? "product" : "products"}?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              const ids = Array.from(selectedIds);
              removeRows(ids);
              setIsEditingMode(false);
              setSelectedIds(new Set());
              await deleteProducts(selectedIds);
            } catch (error) {
              console.log("error deleting product", error);
            }
          },
        },
      ],
    );
  }, [selectedIds, removeRows]);

  const renderProduct = useCallback(
    // No `key` here: it would make the list rebuild cards instead of re-using them.
    ({ item }: { item: ProductTypes }) => {
      return (
        <ProductRenderItem
          item={item}
          categories={categories}
          isEditingMode={isEditingMode}
          isSelected={selectedIds.has(item.id)}
          onPress={toggleSelect}
          onLongPress={onLongPress}
        />
      );
    },
    [isEditingMode, categories, selectedIds],
  );

  // Stats bar
  const totalProducts = filterData.length;
  const totalProfit = filterData.reduce(
    (sum, p) => sum + (+p.mrp - +p.invoice),
    0,
  );

  const renderEmptyState = () => (
    <Box className="flex-1 items-center justify-center py-20 px-10">
      <Box
        className="rounded-full p-5 mb-4"
        style={{ backgroundColor: colors.card }}
      >
        <Package color={colors.text + "40"} size={48} />
      </Box>
      <Heading size="lg" style={{ color: colors.text + "60" }} className="mb-2">
        {queryText ? "No results" : "No products yet"}
      </Heading>
      <Text
        className="text-center"
        style={{ color: colors.text + "40" }}
        size="sm"
      >
        {queryText
          ? `Nothing found for "${queryText}"`
          : "Tap + to add your first product"}
      </Text>
    </Box>
  );

  const onShowAllCategories = async () => {
    Haptics.selectionAsync();

    const val = await SheetManager.show("show-all-categories-sheet", {
      payload: {
        categories,
        selectedCategory,
        onPress(index) {
          // The chips show "All" first, wherever it is in `categories`.
          const { id, name } = categories[index];
          const chips = categories.filter((c) => c.name !== "all");
          flatRef.current?.scrollToIndex({
            index: name === "all" ? 0 : chips.findIndex((c) => c.id === id) + 1,
            animated: true,
          });
        },
      },
    });

    if (val) {
      scrollToTop();
      setSelectedCategory(val);
    }
  };

  const listHeader = (
    <View
      style={{
        paddingTop: 10,
        paddingBottom: 6,
        backgroundColor: colors.background,
      }}
    >
      <CustomInput
        leftIcon={<Search size={18} color={colors.text + "80"} />}
        placeholder="Search product"
        onChangeText={handleSearchChange}
        containerStyle={{
          marginHorizontal: 15,
          marginBottom: 10,
          backgroundColor: colors.card,
        }}
      />
      <ChipsContainer
        ref={flatRef}
        categories={categories}
        selectedCategory={selectedCategory}
        onPress={onPressChip}
      />

      {!isSyncing && totalProducts > 0 && (
        <Box
          className="flex-row justify-between px-4 pb-2 pt-2"
          style={{ borderTopWidth: 0 }}
        >
          <Text className="text-xs" style={{ color: colors.text + "60" }}>
            {totalProducts} product{totalProducts !== 1 ? "s" : ""}
            {selectedCategory.name !== "all"
              ? ` in ${selectedCategory.name}`
              : ""}
          </Text>
          {totalProfit > 0 && (
            <Text className="text-xs font-medium" style={{ color: "#22c55e" }}>
              Total margin: {formatCurrency(totalProfit)}
            </Text>
          )}
        </Box>
      )}

      <Box className="px-4 pb-1">
        <Text className="text-xs" style={{ color: colors.text + "60" }}>
          {lastSyncAt
            ? `Last updated: ${new Date(lastSyncAt).toLocaleString()}`
            : "Not synced yet"}
        </Text>
      </Box>
    </View>
  );

  return (
    <>
      <Stack.Screen
        options={{
          title: isEditingMode ? `${selectedIds.size} Selected` : "B Mart",
          headerTitleAlign: "center",
          headerLeft: isEditingMode
            ? () => (
                <Pressable
                  onPress={handleCancelEditMode}
                  style={{ padding: 5 }}
                >
                  <X size={22} color={colors.text} strokeWidth={2.5} />
                </Pressable>
              )
            : undefined,
          headerRight: () =>
            isEditingMode ? (
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  paddingHorizontal: 5,
                  gap: 10,
                }}
              >
                {isSyncing && <LoadingIndicator size={28} />}
                <Pressable onPress={handleSelectAll} style={{ padding: 5 }}>
                  <CheckCheck
                    size={22}
                    color={
                      selectedIds.size === filterData.length
                        ? colors.primary
                        : colors.text
                    }
                    strokeWidth={2.5}
                  />
                </Pressable>
                <Pressable
                  onPress={handleDeleteSelected}
                  style={{
                    padding: 5,
                    opacity: selectedIds.size === 0 ? 0.4 : 1,
                  }}
                  disabled={selectedIds.size === 0}
                >
                  <Trash2 size={22} color="#ef4444" strokeWidth={2.5} />
                </Pressable>
              </View>
            ) : (
              <View
                style={{
                  gap: 10,
                  paddingHorizontal: 5,
                  flexDirection: "row",
                  paddingRight: Platform.OS === "web" ? 20 : 5,
                }}
              >
                {isSyncing && <LoadingIndicator size={28} />}
                <RectButton onPress={onShowAllCategories}>
                  <Brackets size={24} color={colors.text} />
                </RectButton>
              </View>
            ),
        }}
      />
      <View style={{ flex: 1 }}>
        {Platform.OS !== "web" ? (
          <PullToRefresh
            refreshing={isSyncing}
            onRefresh={refresh}
            topInset={headerInset}
          >
            <FlashList
              // @ts-ignore
              ref={ListRef}
              masonry
              numColumns={2}
              data={filterData}
              renderItem={renderProduct}
              keyExtractor={(item) => item.id}
              ListHeaderComponent={listHeader}
              ListEmptyComponent={renderEmptyState}
              estimatedItemSize={280}
              drawDistance={600}
              maintainVisibleContentPosition={KEEP_SCROLL_OFFSET}
              extraData={isEditingMode ? selectedIds : undefined}
              scrollEventThrottle={16}
              keyboardShouldPersistTaps="handled"
              automaticallyAdjustKeyboardInsets
              optimizeItemArrangement
              scrollIndicatorInsets={{ top: headerInset }}
              contentContainerStyle={{
                paddingTop: headerInset,
                paddingBottom: dockHeight + 24,
              }}
            />
          </PullToRefresh>
        ) : (
          <ScrollView
            ref={ScrollViewRef}
            scrollEventThrottle={16}
            decelerationRate="fast"
            contentContainerStyle={{ paddingBottom: dockHeight + 24 }}
          >
            {listHeader}
            {filterData.length === 0 ? (
              renderEmptyState()
            ) : (
              <VStack className="flex-wrap flex-row">
                {filterData.map((item) => (
                  <React.Fragment key={item.id}>
                    {renderProduct({ item })}
                  </React.Fragment>
                ))}
              </VStack>
            )}
          </ScrollView>
        )}

        {Platform.OS !== "web" && (
          <LinearGradient
            colors={["transparent", colors.background]}
            pointerEvents="none"
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              height: dockHeight + 24,
            }}
          />
        )}
      </View>
    </>
  );
};

export default Home;
