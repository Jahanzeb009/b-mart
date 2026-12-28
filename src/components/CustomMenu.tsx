import { MenuComponentProps, MenuView } from "@expo/ui/community/menu";

const MenuItem = ({ children, style, ...rest }: MenuComponentProps) => {
  return (
    <MenuView style={style} {...rest}>
      {children}
    </MenuView>
  );
};

export default MenuItem;
