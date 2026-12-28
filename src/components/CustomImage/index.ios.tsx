import { Host, Image, ImageProps } from "@expo/ui/swift-ui";
import { size } from "@expo/ui/jetpack-compose/modifiers";

const CustomImage = ({ ...rest }: ImageProps) => {
  return (
    <Host matchContents>
      <Image {...rest} />
    </Host>
  );
};

export default CustomImage;
