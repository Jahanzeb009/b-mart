import { Host, Image, ImageProps } from "@expo/ui/jetpack-compose";

const CustomImage = ({ ...rest }: ImageProps) => {
  return (
    <Host matchContents>
      <Image {...rest} />
    </Host>
  );
};

export default CustomImage;
