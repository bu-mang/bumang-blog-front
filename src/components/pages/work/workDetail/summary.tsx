import { ButtonBase } from "@/components/common";
import { cn } from "@/utils/cn";
import { Eye, EyeClosed } from "lucide-react";
import { useState } from "react";

interface SummaryProps {
  title: string;
  children: React.ReactNode;
}

const Summary = ({ children, title }: SummaryProps) => {
  return (
    <div className="">
      <div className="mb-4 font-semibold">{title}</div>
      {children}
    </div>
  );
};

interface SummaryPartsProps {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}
const SummaryBlock = ({ icon, title, children }: SummaryPartsProps) => {
  return (
    <div key={title} className="mb-4 grid grid-cols-6">
      <div className="col-span-2">
        <div className="flex items-center gap-2 text-tertiary">
          {icon}
          <span>{title}</span>
        </div>
      </div>

      <div className="col-span-3">{children}</div>
    </div>
  );
};

SummaryBlock.displayName = "Summary.Block";
Summary.Block = SummaryBlock;

interface SummaryHintProps {
  title: string;
  testAccount: {
    idTitle: string;
    id: string;
    passwordTitle: string;
    password: string;
  };
  breakId: boolean;
}
const SummaryHint = ({
  title,
  testAccount: { idTitle, id, passwordTitle, password },
  breakId,
}: SummaryHintProps) => {
  const [hidden, setHidden] = useState(true);

  let passwordHidden = "*".repeat(password.length);

  return (
    <div className="mt-5 flex flex-col rounded-lg bg-muted px-4 py-2 text-on-muted">
      <div className="col-span-4 mb-1 border-b border-foreground/20 pb-1 text-xs">
        {title}
      </div>
      <div className="grid grid-cols-2">
        <div>
          <div className="col-span-4 text-xs">{idTitle}</div>
          <div
            className={cn(
              breakId && "whitespace-pre-wrap",
              "col-span-4 mr-2 break-words text-sm font-semibold",
            )}
          >
            {id}
          </div>
        </div>

        <div className="group">
          <div className="col-span-4 text-xs">{passwordTitle}</div>
          <div>
            <div className="col-span-4 flex items-center gap-1 text-sm">
              <span className="font-semibold">
                {hidden ? passwordHidden : password}
              </span>
              <ButtonBase
                className="opacity-0 transition-all group-hover:opacity-100"
                onClick={() => setHidden((prev) => !prev)}
              >
                {hidden ? <Eye size={14} /> : <EyeClosed size={14} />}
              </ButtonBase>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

SummaryHint.displayName = "Summary.Hint";
Summary.Hint = SummaryHint;

export default Summary;
