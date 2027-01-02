import { LAYOUT_PADDING_ALONGSIDE } from "@/constants/layouts/layout";
import { cn } from "@/utils/cn";

const Grid = () => {
  return (
    <div
      className={cn(
        "fixed z-10 grid h-full w-full grid-cols-4 gap-[1.5vw] bg-grid-guide opacity-50",
        LAYOUT_PADDING_ALONGSIDE,
      )}
    >
      <div className="grid h-full grid-cols-2 gap-[1.5vw] bg-grid-guide">
        <div className="h-full bg-grid-column" />
        <div className="h-full bg-grid-column" />
      </div>
      <div className="grid h-full grid-cols-2 gap-[1.5vw] bg-grid-guide">
        <div className="h-full bg-grid-column" />
        <div className="h-full bg-grid-column" />
      </div>
      <div className="grid h-full grid-cols-2 gap-[1.5vw] bg-grid-guide">
        <div className="h-full bg-grid-column" />
        <div className="h-full bg-grid-column" />
      </div>
      <div className="grid h-full grid-cols-2 gap-[1.5vw] bg-grid-guide">
        <div className="h-full bg-grid-column" />
        <div className="h-full bg-grid-column" />
      </div>
    </div>
  );
};

export default Grid;
