import { Image, ImageProps } from "expo-image";

const CustomImage = ({ ...rest }: ImageProps) => {
  return <Image {...rest} />;
};

export default CustomImage;
