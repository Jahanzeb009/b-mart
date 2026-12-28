import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogFooter,
  AlertDialogBody,
  AlertDialogBackdrop,
} from "@components/ui/alert-dialog";
import { Text } from "@components/ui/text";
import { Heading } from "@components/ui/heading";
import { IButtonProps } from "@gluestack-ui/core/lib/esm/button/creator/types";
import { useTheme } from "@react-navigation/native";
import CustomButton from "./CustomButton";

const CustomAlert = ({
  showAlertDialog,
  title,
  description,
  footer,
  onClose,
}: {
  title: string;
  showAlertDialog: boolean;
  onClose: () => void;
  description: string;
  footer: IButtonProps[];
}) => {
  const { colors } = useTheme();
  return (
    <AlertDialog isOpen={showAlertDialog} onClose={onClose} size="md">
      <AlertDialogBackdrop />
      <AlertDialogContent
        className="border-0"
        style={{ backgroundColor: colors.background }}
      >
        <AlertDialogHeader>
          <Heading className="text-typography-950 font-semibold" size="md">
            {title}
          </Heading>
        </AlertDialogHeader>
        <AlertDialogBody className="mt-3 mb-4">
          <Text size="sm">{description}</Text>
        </AlertDialogBody>
        <AlertDialogFooter>
          {footer?.map((props, index) => {
            return <CustomButton key={index} {...props} />;
          })}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

export default CustomAlert;
