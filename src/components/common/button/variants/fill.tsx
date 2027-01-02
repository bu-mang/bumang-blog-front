import ButtonBase from "./base";
import { buttonTone } from "@/components/ui/buttonTone";
import { ButtonProps } from "@/types/button";
import { cn } from "@/utils/cn";

const FillButton: React.FC<ButtonProps> = ({
  isLoading = false,
  disabled = false,
  onClick,
  children,
  className = "",
  colorTheme = "dark",
  ...props
}) => {
  // colorTheme "dark" = 메인 액션(primary), "light" = 서브/취소(secondary).
  // 시맨틱 토큰이라 .dark 클래스에 따라 라이트/다크 색이 자동 반전된다.
  const buttonClass = cn(
    colorTheme === "dark" ? buttonTone.primary : buttonTone.secondary,
    "h-8 rounded-md px-4 transition-colors",
    {
      "cursor-not-allowed opacity-50": disabled,
      "cursor-wait": isLoading,
    },
    className,
  );

  return (
    <ButtonBase
      className={buttonClass}
      onClick={onClick}
      isLoading={isLoading}
      disabled={disabled}
      {...props}
    >
      {children}
    </ButtonBase>
  );
};

export default FillButton;
