import { cn } from "@/utils/cn";
import { ToastContentProps } from "react-toastify";

type CustomNotificationProps = ToastContentProps<{
  title: string;
  content: string;
  onClick?: () => void;
  buttonText?: string;
}>;

export default function CustomNotification({
  closeToast,
  data,
  toastProps,
}: CustomNotificationProps) {
  const isColored = toastProps.theme === "colored";

  return (
    <div className="flex w-full flex-col">
      <h3
        className={cn(
          "text-sm font-semibold",
          isColored ? "text-on-scrim" : "text-popover-foreground",
        )}
      >
        {data.title}
      </h3>
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm">{data.content}</p>
        <button
          onClick={data?.onClick || closeToast}
          className={cn(
            "ml-auto shrink-0 whitespace-nowrap rounded-md border px-4 py-2 text-xs transition-all active:scale-[.95]",
            isColored ? "bg-transparent text-on-scrim" : "bg-primary text-primary-foreground",
          )}
        >
          {data.buttonText ?? "Try again"}
        </button>
      </div>
    </div>
  );
}
