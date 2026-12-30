import {
  Alert,
  Platform,
  Pressable,
  StyleSheet,
  TextInputInstance,
  TouchableOpacity,
  View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { shrinkPhoto } from "@src/helper/shrinkPhoto";
import { keepUploadedPhoto } from "@src/helper/productImages";
import { rowSaved } from "@src/helper/savedRows";
import { useEffect, useRef, useState } from "react";
import { useTheme } from "@src/theme";
import {
  addCategory,
  saveProduct,
  updateProduct,
  uploadProductImage,
} from "@network";
import { ProductCategoryTypes, ProductTypes } from "@types";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { selectionAsync } from "expo-haptics";
import { SheetManager } from "@/src/sheets";
import CustomInput from "@components/CustomInput"; import LoadingIndicator from "@components/LoadingIndicator";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import MenuItem from "@components/CustomMenu";
import CustomAlert from "@components/CustomAlert";
import { VStack } from "@components/ui/vstack";
import { Image } from "@components/ui/image";
import { Box } from "@components/ui/box";
import { Icon } from "@components/ui/icon";
import { Icon as NIcon } from "@expo/ui";
import { Camera, Save } from "lucide-react-native";
import { Text } from "@components/ui/text";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHeaderInset } from "@src/hooks/useHeaderInset";
import * as Crypto from "expo-crypto";
import CustomImage from "@/src/components/CustomImage";
import { MenuAction, NativeActionEvent } from "@expo/ui/community/menu";
import CustomButton from "@/src/components/CustomButton";

/**
 * A new name for every main photo, so a replaced photo has a new URL. That is
 * how phones know to fetch it. Extra attachments are named `<time>.jpg`.
 */
const newPhotoName = () => `photo-${Date.now()}.jpg`;

const AddProductScreen = () => {
  const { colors } = useTheme();

  const inputRefs = useRef<Record<string, TextInputInstance | null>>({});
  const inset = useSafeAreaInsets();
  const headerInset = useHeaderInset();

  const getRef = (name: string) => (ref: TextInputInstance | null) => {
    inputRefs.current[name] = ref;
  };

  const params = useLocalSearchParams() as unknown as ProductTypes & {
    isEditing: boolean;
    selectedCategory?: { key: string; id: string };
  };
  const [showAlertDialog, setShowAlertDialog] = useState(false);

  const selectedCategory =
    typeof params?.selectedCategory === "string"
      ? JSON.parse(params.selectedCategory)
      : params?.selectedCategory;

  const [categories, setCategories] = useState<ProductCategoryTypes[]>([]);

  const [productInfo, setProductInfo] = useState<Omit<ProductTypes, "id">>({
    image: "",
    name: "",
    mrp: "",
    invoice: "",
    category_id: selectedCategory?.key ?? "",
    extra_info: "",
    extra_attachments: [],
  });

  const extra_attachments: (typeof productInfo)["extra_attachments"] =
    typeof productInfo.extra_attachments === "string"
      ? JSON.parse(JSON.parse(productInfo.extra_attachments))
      : productInfo.extra_attachments;

  const getCategories = async () => {
    let _categories = await AsyncStorage.getItem("@categories");
    if (_categories) {
      _categories = JSON.parse(_categories);
      console.log({ selectedCategory });
      // @ts-ignore
      setCategories(_categories);
    }
  };

  useEffect(() => {
    getCategories();

    // assign values to the inputs when editing.
    if (params?.isEditing) {
      setProductInfo({
        category_id: params.category_id,
        invoice: params.invoice,
        mrp: params.mrp,
        name: params.name,
        extra_info: params?.extra_info ?? "",
        extra_attachments:
          typeof params.extra_attachments === "string"
            ? JSON.parse(JSON.parse(params.extra_attachments))
            : (params?.extra_attachments ?? []),
        image: params.image,
      });

      inputRefs.current?.product_name?.focus();
    } else {
      setProductInfo((pre) => ({
        ...pre,
        category_id: selectedCategory?.id ?? "",
      }));
    }
  }, []);

  const [isLoading, setIsLoading] = useState(false);

  const handleUpdateProduct = async () => {
    try {
      const { name, invoice, mrp, category_id } = productInfo;

      if (
        !name.length ||
        !category_id.length ||
        !invoice.length ||
        !mrp.length
      ) {
        setShowAlertDialog(true);
        return;
      }

      selectionAsync();
      setIsLoading(true);

      const isURL = isHttpsUrl(productInfo.image);
      let product_image_url = "";
      let uploaded = "";

      if (productInfo.image && !isURL) {
        let base64 = productInfo.image;

        if (isBase64String(base64)) {
          base64 = removeBase64String(base64);
        }

        const url = await uploadProductImage({
          product_id: params.id,
          base64,
          filename: newPhotoName(),
        });

        if (url) {
          product_image_url = url;
          uploaded = base64;
        }
      }

      const attachments = [];

      for (let { image: base64 } of productInfo.extra_attachments ?? []) {
        /**
         * while updating product, extra_attachments may contain existing images so if it's URL then we will simply push that url to attachemnts.
         * */
        if (isHttpsUrl(base64)) {
          attachments.push({ image: base64 });
          continue;
        }

        // remove any base64 string starting elements as per the supabase requirements
        if (isBase64String(base64)) {
          base64 = removeBase64String(base64);
        }

        const filename = `${Date.now()}.jpg`;

        // upload the image then insert image url again.
        const url = await uploadProductImage({
          product_id: params.id,
          base64,
          filename,
        });

        if (url) attachments.push({ image: url });
      }

      const product_update_response = await updateProduct({
        id: params.id,
        image: product_image_url || productInfo.image,
        category_id: productInfo.category_id,
        extra_attachments: attachments,
        extra_info: productInfo.extra_info,
        invoice: productInfo.invoice,
        mrp: productInfo.mrp,
        name: productInfo.name,
      });
      console.log(
        "product_update_response -> ",
        JSON.stringify(product_update_response, null, 2),
      );

      if (product_update_response && product_update_response?.error) {
        Alert.alert("Error", product_update_response?.error?.message);
        return;
      }

      if (uploaded) await keepUploadedPhoto(product_image_url, uploaded);
      const saved = product_update_response && product_update_response.data?.[0];
      if (saved) rowSaved("products", saved);

      router.dismissTo("/");
      setIsLoading(false);
    } catch (e) {
      console.log("handleUpdateProduct error -> ", e);
      setIsLoading(false);
    }
  };

  const handleSaveProduct = async () => {
    try {
      const { name, invoice, mrp, category_id } = productInfo;

      if (
        !name.length ||
        !category_id.length ||
        !invoice.length ||
        !mrp.length
      ) {
        setShowAlertDialog(true);
        return;
      }

      selectionAsync();
      setIsLoading(true);

      const product_id = Crypto.randomUUID();

      // check if product image selected
      let product_image_url = "";
      let uploaded = "";

      if (productInfo.image) {
        let base64 = productInfo.image;

        // remove any base64 string starting elements as per the supabase requirements
        if (isBase64String(base64)) {
          base64 = removeBase64String(base64);
        }
        // upload the image then insert image url again.
        const url = await uploadProductImage({
          product_id,
          base64,
          filename: newPhotoName(),
        });
        if (url) {
          product_image_url = url;
          uploaded = base64;
        }
      }

      const attachments = [];

      for (let { image: base64 } of productInfo.extra_attachments ?? []) {
        // remove any base64 string starting elements as per the supabase requirements
        if (isBase64String(base64)) {
          base64 = removeBase64String(base64);
        }

        const filename = `${Date.now()}.jpg`;

        // upload the image then insert image url again.
        const url = await uploadProductImage({
          product_id,
          base64,
          filename,
        });

        if (url) attachments.push({ image: url });
      }

      const product_response = await saveProduct({
        id: product_id,
        category_id: productInfo.category_id,
        extra_attachments: attachments,
        extra_info: productInfo.extra_info,
        invoice: productInfo.invoice,
        mrp: productInfo.mrp,
        name: productInfo.name,
        image: product_image_url,
      });
      console.log(JSON.stringify(product_response, null, 2));

      if (product_response && product_response?.error) {
        Alert.alert("Error", product_response?.error?.message);
        return;
      }

      if (uploaded) await keepUploadedPhoto(product_image_url, uploaded);
      if (product_response && product_response.data)
        rowSaved("products", product_response.data);

      router.back();
    } catch (error) {
      console.log({ error });
    } finally {
      setIsLoading(false);
    }
  };

  const handleCloseAlert = () => {
    setShowAlertDialog(false);
    inputRefs.current?.product_name?.focus();
  };

  const onImageSelect = async ({
    nativeEvent: { event: val },
  }: NativeActionEvent) => {
    try {
      if (val === "take_photo") {
        await ImagePicker.requestCameraPermissionsAsync();

        let result = await ImagePicker.launchCameraAsync({
          cameraType: ImagePicker.CameraType.back,
          allowsEditing: true,
          quality: 1,
        });

        if (!result.canceled) {
          const photo = await shrinkPhoto(result.assets[0].uri);
          // @ts-ignore
          inputRefs.current?.product_name.focus();
          setProductInfo((pre) => ({
            ...pre,
            image: photo,
          }));
        }
      } else if (val === "pick_photo") {
        let result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: "images",
          allowsEditing: true,
          aspect: [1, 1],
          quality: 1,
        });

        if (!result.canceled) {
          const photo = await shrinkPhoto(result.assets[0].uri);
          // @ts-ignore
          inputRefs.current?.product_name.focus();
          setProductInfo((pre) => ({
            ...pre,
            image: photo,
          }));
        }
      }
    } catch (e) {
      console.log({ e });
    }
  };

  const onAttachmentImageDelete = (currentImage: string) => {
    if (!Array.isArray(productInfo.extra_attachments)) {
      return;
    }

    setProductInfo((pre) => ({
      ...pre,
      extra_attachments: pre.extra_attachments?.filter(
        (_) => _?.image !== currentImage,
      ),
    }));
  };

  const onAttachmentSelect = async ({
    nativeEvent: { event: val },
  }: NativeActionEvent) => {
    try {
      if (val === "take_photo") {
        await ImagePicker.requestCameraPermissionsAsync();

        let result = await ImagePicker.launchCameraAsync({
          cameraType: ImagePicker.CameraType.back,
          allowsEditing: true,
          quality: 1,
        });

        if (!result.canceled) {
          const photo = await shrinkPhoto(result.assets[0].uri);
          // @ts-ignore
          inputRefs.current?.product_name.focus();
          setProductInfo((pre) => ({
            ...pre,
            extra_attachments: [
              ...(Array.isArray(pre.extra_attachments)
                ? pre.extra_attachments
                : []),
              {
                image: photo,
              },
            ],
          }));
        }
      } else if (val === "pick_photo") {
        let result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: "images",
          allowsEditing: true,
          aspect: [1, 1],
          quality: 1,
        });

        if (!result.canceled) {
          const photo = await shrinkPhoto(result.assets[0].uri);
          // @ts-ignore
          inputRefs.current?.product_name.focus();
          setProductInfo((pre) => ({
            ...pre,
            extra_attachments: [
              // @ts-ignore
              ...pre.extra_attachments,
              {
                image: photo,
              },
            ],
          }));
        }
      }
    } catch (e) {
      console.log({ e });
    }
  };

  const MenuData: MenuAction[] = [
    {
      title: "add new",
      id: "add",
      imageColor: colors.primary,
      image: NIcon.select({
        ios: "plus",
        android: import("@expo/material-symbols/add.xml"),
      }),
    },
    ...categories.map((cat) => ({ title: cat.name, id: cat.id })),
  ];

  const onMenuSelect = async ({
    nativeEvent: { event: value },
  }: NativeActionEvent) => {
    if (value === "add") {
      const val = await SheetManager.show("add-category-sheet");
      if (val) {
        // @ts-ignore
        const { data, error } = await addCategory(val);
        console.log({ data });
        if (error) {
          Alert.alert("Error", error?.details);
        } else if (data) {
          setCategories((pre) => {
            const tmp = [...pre];
            tmp.push(data);
            return tmp;
          });
          setProductInfo((pre) => ({
            ...pre,
            category_id: data?.id,
          }));
        }
      }
      return;
    }
    setProductInfo((pre) => ({
      ...pre,
      category_id: value,
    }));
  };

  const currentCategory = categories.find((_) => {
    if (params?.isEditing || !!productInfo.category_id) {
      return _.id === productInfo.category_id;
    }

    return _.id === selectedCategory.id;
  })?.name;

  return (
    <>
      <Stack.Screen
        options={{
          title: !params.isEditing ? "Add a Product" : "Update Product",
          headerRight(props) {
            return (
              <View
                style={{
                  paddingHorizontal: 5,
                  marginRight: Platform.OS === "web" ? 20 : 5,
                }}
              >
                {isLoading ? (
                  <LoadingIndicator size={28} />
                ) : (
                  <Pressable
                    onPress={
                      params.isEditing ? handleUpdateProduct : handleSaveProduct
                    }
                  >
                    <Save color={colors.text} size={24} />
                  </Pressable>
                )}
              </View>
            );
          },
        }}
      />
      <KeyboardAwareScrollView
        keyboardShouldPersistTaps="handled"
        bottomOffset={15}
        scrollIndicatorInsets={{ top: headerInset }}
        contentContainerStyle={StyleSheet.flatten([
          styles.container,
          {
            backgroundColor: colors.background,
            gap: 15,
            paddingTop: headerInset + 30,
            paddingBottom: inset.bottom + 30,
          },
        ])}
      >
        <VStack className="gap-[15px]  sm:w-[500px] sm:self-center">
          <Box className="self-center">
            <MenuItem
              title="Select Image Source"
              actions={selectImageMenuData(colors)}
              onPressAction={onImageSelect}
            >
              {productInfo?.image ? (
                <CustomImage
                  // @ts-ignore
                  source={{
                    uri: productInfo.image,
                  }}
                  className={`mb-6 h-[200px] w-[200px] items-center justify-center rounded-lg`}
                  alt="image"
                  resizeMode="cover"
                  // onError={(e) => console.log(e)}
                  style={{
                    width: 150,
                    aspectRatio: 1,
                    marginBottom: 15,
                    borderRadius: 10,
                  }}
                />
              ) : (
                <Box
                  className={`mb-6 border h-[200px] w-[200px] items-center justify-center rounded-lg`}
                  style={{
                    backgroundColor: colors.card,
                    borderColor: colors.border,
                  }}
                >
                  {/* @ts-ignore */}
                  <Icon as={Camera} size={40} color={colors.text} />
                </Box>
              )}
            </MenuItem>
          </Box>

          <Box className="gap-2.5 px-5">
            <CustomInput
              // @ts-ignore
              ref={getRef("product_name")}
              label={"Product Name"}
              placeholder="Product Name"
              value={productInfo.name}
              returnKeyType="next"
              onSubmitEditing={() => inputRefs.current?.invoice?.focus()}
              onChangeText={(name) =>
                setProductInfo((pre) => ({ ...pre, name: name }))
              }
            />

            <Box className="flex-row gap-2.5">
              <CustomInput
                // @ts-ignore
                ref={getRef("invoice")}
                label={"Invoice"}
                placeholder="Invoice"
                keyboardType="numeric"
                rightIcon={
                  <Text style={{ color: colors.text + "70", paddingRight: 8 }}>
                    PKR
                  </Text>
                }
                value={productInfo.invoice}
                returnKeyType="next"
                onSubmitEditing={() => {
                  inputRefs.current?.mrp?.focus();
                }}
                onChangeText={(price) =>
                  setProductInfo((pre) => ({
                    ...pre,
                    invoice: price.replace(/[^\d.]/g, ""),
                  }))
                }
                containerStyle={{ flex: 1 }}
              />
              <CustomInput
                // @ts-ignore
                ref={getRef("mrp")}
                label={"MRP"}
                placeholder="MRP"
                rightIcon={
                  <Text style={{ color: colors.text + "70", paddingRight: 8 }}>
                    PKR
                  </Text>
                }
                keyboardType="numeric"
                value={productInfo.mrp}
                returnKeyType="next"
                onSubmitEditing={() => {
                  inputRefs.current?.extra_info?.focus();
                }}
                onChangeText={(price) => {
                  setProductInfo((pre) => ({
                    ...pre,
                    mrp: price.replace(/[^\d.]/g, ""),
                  }));
                }}
                containerStyle={{ flex: 1 }}
              />
            </Box>

            <MenuItem
              matchContents
              title="Select Category"
              actions={MenuData}
              onPressAction={onMenuSelect}
            >
              <CustomInput
                editable={false}
                label={"Category"}
                // pointerEvents="none"
                placeholder="Category"
                value={currentCategory}
              />
            </MenuItem>

            <CustomInput
              // @ts-ignore
              ref={getRef("extra_info")}
              label={"Extra Info"}
              placeholder="Extra Info"
              value={productInfo.extra_info}
              multiline
              textAlignVertical="top"
              style={{
                minHeight: 150,
              }}
              containerStyle={{
                alignItems: "flex-start",
              }}
              onSubmitEditing={() =>
                params.isEditing ? handleUpdateProduct() : handleSaveProduct()
              }
              onChangeText={(value) => {
                setProductInfo((pre) => ({
                  ...pre,
                  extra_info: value,
                }));
              }}
            />

            <Text style={{ color: colors.text }}>Extra Attachments</Text>

            <Box className="flex-row flex-wrap w-full">
              <Box className="p-1 w-1/4 aspect-square">
                <MenuItem
                  matchContents
                  title="Select Image Source"
                  actions={selectImageMenuData(colors)}
                  onPressAction={onAttachmentSelect}
                  style={{ flex: 1 }}
                >
                  <Box
                    className=" flex-1 border items-center justify-center rounded-xl"
                    style={{
                      backgroundColor: colors.card,
                      borderColor: colors.border,
                    }}
                  >
                    {/* @ts-ignore */}
                    <Icon as={Camera} size={40} color={colors.text} />
                  </Box>
                </MenuItem>
              </Box>
              {extra_attachments?.map((item, index) => (
                <Box key={index} className="p-1 w-1/4">
                  <TouchableOpacity
                    className="flex-1 them rounded-xl  overflow-hidden aspect-square justify-center items-center"
                    onPress={() => onAttachmentImageDelete(item?.image)}
                  >
                    <Image
                      source={{
                        uri: item?.image,
                      }}
                      style={{ minWidth: 100, height: "100%" }}
                      resizeMode="cover"
                      alt="image"
                    />
                  </TouchableOpacity>
                </Box>
              ))}
            </Box>
          </Box>
        </VStack>

        <CustomAlert
          showAlertDialog={showAlertDialog}
          title="Missing"
          description="Fill all the details"
          onClose={handleCloseAlert}
          footer={[
            {
              children: <CustomButton label="Okay" />,
              onPress: handleCloseAlert,
            },
          ]}
        />
      </KeyboardAwareScrollView>
    </>
  );
};

export default AddProductScreen;

const styles = StyleSheet.create({
  container: {
    // flex: 1,
  },
  title: {
    fontSize: 20,
    fontWeight: "bold",
  },
  separator: {
    marginVertical: 30,
    height: 1,
    width: "80%",
  },
});

const isBase64String = (str: string) => {
  return str.startsWith("data:image");
};

const removeBase64String = (str: string) => {
  return str.replace(/^data:image\/[a-z]+;base64,/, "");
};

const selectImageMenuData: (colors: any) => MenuAction[] = (colors: any) => [
  {
    title: "Pick Photo",
    id: "pick_photo",
    image: NIcon.select({
      ios: "photo.on.rectangle",
      android: import("@expo/material-symbols/photo.xml"),
    }),
    imageColor: colors.text,
  },
  {
    title: "Take Photo",
    id: "take_photo",
    image: NIcon.select({
      ios: "camera.on.rectangle",
      android: import("@expo/material-symbols/camera.xml"),
    }),
    imageColor: colors.text,
  },
];

const isHttpsUrl = (str: string) => /^https:\/\//i.test(str);
