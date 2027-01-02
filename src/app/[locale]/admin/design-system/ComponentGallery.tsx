"use client";

import { useId, useState, type ReactNode } from "react";
import Image from "next/image";
import { Check, ChevronDown, Plus, RotateCcw } from "lucide-react";

import { devops } from "@/assets/thumbnails/asBlogItem";
import { FillButton } from "@/components/common/button";
import CountBadge from "@/components/common/countBadge";
import ReadPermissionSelector from "@/components/common/readPermissionSelector";
import CardBadge from "@/components/pages/blog/(list)/blogItem/CardBadge";
import DraftStatusBadge from "@/components/pages/blog/DraftStatusBadge";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { AccessLevel } from "@/utils/postVisibility";

function Example({
  title,
  paths,
  hint,
  children,
}: {
  title: string;
  paths: string[];
  hint: string;
  children: ReactNode;
}) {
  return (
    <section className="min-w-0 rounded-xl border bg-card text-card-foreground">
      <div className="space-y-1 px-4 pt-5 sm:px-6">
        <h3 className="font-semibold">{title}</h3>
        <p className="text-sm leading-6 text-tertiary">{hint}</p>
      </div>
      <div className="space-y-5 p-4 pb-6 sm:px-6">{children}</div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 border-t px-4 py-3 text-xs text-tertiary sm:px-6">
        {paths.map((path) => (
          <code key={path} className="break-all font-mono">
            @/components/{path}
          </code>
        ))}
      </div>
    </section>
  );
}

const variants = [
  ["default", "저장"],
  ["secondary", "취소"],
  ["outline", "불러오기"],
  ["ghost", "닫기"],
  ["link", "상세 보기"],
  ["destructive", "삭제"],
] as const;

function Buttons() {
  const [variant, setVariant] =
    useState<(typeof variants)[number][0]>("default");
  const [state, setState] = useState("idle");
  const [pressed, setPressed] = useState("");
  const id = useId();
  const loading = state === "loading";
  const disabled = state === "disabled";
  return (
    <Example
      title="버튼"
      paths={["ui/button", "common/button", "ui/radio-group", "ui/tooltip"]}
      hint="버튼을 누르면 아래 예시의 스타일이 바뀝니다. 실제로 저장하거나 삭제하지 않습니다."
    >
      <div
        role="group"
        aria-label="버튼 스타일"
        className="flex flex-wrap gap-2"
      >
        {variants.map(([value, label]) => (
          <Button
            key={value}
            type="button"
            variant={value}
            aria-pressed={variant === value}
            onClick={() => {
              setVariant(value);
              setPressed("");
            }}
            className="aria-pressed:ring-2 aria-pressed:ring-ring aria-pressed:ring-offset-2 aria-pressed:ring-offset-card"
          >
            {label}
          </Button>
        ))}
      </div>
      <RadioGroup
        aria-label="버튼 상태"
        value={state}
        onValueChange={(next) => {
          setState(next);
          setPressed("");
        }}
        className="flex flex-wrap gap-x-5 gap-y-2"
      >
        {[
          ["idle", "기본"],
          ["loading", "처리 중"],
          ["disabled", "비활성"],
        ].map(([value, label]) => (
          <div key={value} className="flex items-center gap-2">
            <RadioGroupItem value={value} id={id + value} />
            <Label htmlFor={id + value}>{label}</Label>
          </div>
        ))}
      </RadioGroup>
      <div className="flex flex-wrap items-start gap-x-6 gap-y-4">
        {(["sm", "default", "lg"] as const).map((size, i) => (
          <div key={size} className="grid justify-items-center gap-2">
            <div className="flex h-10 items-center">
              <Button
                type="button"
                variant={variant}
                size={size}
                disabled={disabled}
                isLoading={loading}
                loadingText="처리 중"
                onClick={() => setPressed(size)}
              >
                {!loading && <Plus aria-hidden />}새 글
              </Button>
            </div>
            <span className="text-xs text-tertiary">
              {size} · {[32, 36, 40][i]}px
            </span>
          </div>
        ))}
        <div className="grid justify-items-center gap-2">
          <div className="flex h-10 items-center">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant={variant}
                  size="icon"
                  aria-label="버튼 예시 초기화"
                  onClick={() => {
                    setVariant("default");
                    setState("idle");
                    setPressed("초기화");
                  }}
                >
                  <RotateCcw aria-hidden />
                </Button>
              </TooltipTrigger>
              <TooltipContent>버튼 예시 초기화</TooltipContent>
            </Tooltip>
          </div>
          <span className="text-xs text-tertiary">icon · 36px</span>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t pt-4">
        {(["dark", "light"] as const).map((tone) => (
          <FillButton
            key={tone}
            type="button"
            colorTheme={tone}
            disabled={disabled}
            isLoading={loading}
            aria-label={tone === "dark" ? "확인" : "취소"}
            onClick={() => setPressed("FillButton " + tone)}
          >
            {tone === "dark" ? "확인" : "취소"}
          </FillButton>
        ))}
        <span className="text-xs text-tertiary">FillButton · 32px</span>
      </div>
      <p role="status" className="text-xs leading-5 text-tertiary">
        Button · {variant} ·{" "}
        {loading ? "처리 중" : disabled ? "비활성" : "기본"}
        {pressed && "　/　" + pressed + " 누름"}
      </p>
    </Example>
  );
}

const statuses = [
  [null, "표시 없음"],
  ["DRAFT", "작성 중"],
  ["READY", "발행 대기"],
  ["PUBLISHED", "발행 완료"],
] as const;

function Badges() {
  const [access, setAccess] = useState<AccessLevel>("host");
  const [statusIndex, setStatusIndex] = useState(1);
  const status = statuses[statusIndex][0];
  return (
    <Example
      title="집필 상태와 열람 권한"
      paths={[
        "pages/blog/DraftStatusBadge",
        "pages/blog/(list)/blogItem/CardBadge",
        "common/readPermissionSelector",
      ]}
      hint="본문 읽기 권한과 집필 상태를 바꿔 보세요. 발행 완료와 표시 없음은 독자에게 집필 배지를 보여주지 않습니다."
    >
      <div className="grid items-center gap-5 md:grid-cols-[minmax(0,1fr)_minmax(210px,300px)]">
        <div className="space-y-4">
          <ReadPermissionSelector
            label="본문 읽기"
            value={access}
            onChange={setAccess}
          />
          <label className="flex flex-wrap items-center gap-3 text-sm font-semibold">
            집필 상태
            <select
              value={statusIndex}
              onChange={(e) => setStatusIndex(Number(e.target.value))}
              className="h-9 min-w-0 flex-1 rounded-md border bg-background px-2 text-sm font-normal"
            >
              {statuses.map(([, label], i) => (
                <option key={label} value={i}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <div
            className="flex flex-wrap items-center gap-2 border-t pt-4 text-sm"
            aria-live="polite"
          >
            <span className="font-medium">목록의 제목 옆</span>
            <DraftStatusBadge status={status} />
            {(!status || status === "PUBLISHED") && (
              <span className="text-xs text-tertiary">배지 없음</span>
            )}
          </div>
        </div>
        <div
          className="relative mx-auto aspect-video w-full max-w-[300px] overflow-hidden rounded-xl [--badge-surface:hsl(var(--card))]"
          data-badge-style="NOTCH"
          data-badge-position="TOP_RIGHT"
        >
          <Image
            fill
            sizes="300px"
            src={devops}
            alt="글 썸네일의 우측 상단 배지 예시"
            className="object-cover"
          />
          <CardBadge bodyLevel={access} draftStatus={status} />
        </div>
      </div>
    </Example>
  );
}

const tags = ["디자인", "웹 개발", "데이터베이스", "인프라", "글쓰기"];

function Fields() {
  const [title, setTitle] = useState("");
  const [touched, setTouched] = useState(false);
  const [selected, setSelected] = useState([tags[0], tags[1]]);
  const id = useId();
  const invalid = touched && Array.from(title.replace(/\s/g, "")).length < 3;
  const error = "공백을 제외하고 제목을 세 글자 이상 입력하세요.";
  const success = "사용할 수 있는 제목입니다.";
  return (
    <Example
      title="입력과 태그 검색"
      paths={[
        "ui/input",
        "ui/label",
        "ui/popover",
        "ui/command",
        "ui/badge",
        "common/countBadge",
      ]}
      hint="제목을 입력한 뒤 다른 항목으로 이동하면 검증 결과가 표시됩니다. 분류 배지는 선택한 태그를, 숫자 배지는 선택 수와 전체 수를 보여줍니다."
    >
      <div className="grid items-start gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor={id}>글 제목</Label>
          <Input
            id={id}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => setTouched(true)}
            isTouchedField={touched}
            errorHint={invalid ? error : undefined}
            successHint={success}
            placeholder="예시 제목"
            autoComplete="off"
            aria-invalid={invalid}
            aria-describedby={id + "-hint"}
          />
          <span id={id + "-hint"} className="sr-only" aria-live="polite">
            {touched ? (invalid ? error : success) : "세 글자 이상 입력하세요."}
          </span>
        </div>
        <div className="space-y-2">
          <div className="text-sm font-medium">태그</div>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="outline"
                className="group w-full justify-between"
                aria-label={`태그 선택, 전체 ${tags.length}개 중 ${selected.length}개 선택`}
              >
                태그 선택 <ChevronDown aria-hidden />
              </Button>
            </PopoverTrigger>
            <PopoverContent
              align="start"
              className="w-[var(--radix-popover-trigger-width)] p-0"
            >
              <Command label="예시 태그">
                <CommandInput placeholder="태그 검색" />
                <CommandList>
                  <CommandEmpty>일치하는 태그가 없습니다.</CommandEmpty>
                  {tags.map((tag) => {
                    const checked = selected.includes(tag);
                    return (
                      <CommandItem
                        key={tag}
                        value={tag}
                        onSelect={() =>
                          setSelected((prev) =>
                            prev.includes(tag)
                              ? prev.filter((item) => item !== tag)
                              : [...prev, tag],
                          )
                        }
                      >
                        {tag}
                        {checked && (
                          <>
                            <span className="sr-only">선택됨</span>
                            <Check aria-hidden className="ml-auto" />
                          </>
                        )}
                      </CommandItem>
                    );
                  })}
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2" aria-live="polite">
        <CountBadge selected={selected.length} total={tags.length} />
        {selected.map((tag) => (
          <Badge key={tag} variant="secondary">
            {tag}
          </Badge>
        ))}
        {!selected.length && (
          <span className="text-sm text-tertiary">선택한 태그 없음</span>
        )}
      </div>
    </Example>
  );
}

export default function ComponentGallery() {
  return (
    <div className="space-y-5">
      <div className="text-sm leading-6">
        <p>
          버튼 두 종류의 기본색과 호버 색을 한곳에서 관리합니다. 검색창은 분류와
          태그 모두 CommandInput을 사용합니다.
        </p>
        <Accordion type="single" collapsible>
          <AccordionItem value="decisions">
            <AccordionTrigger>별도로 유지한 부품과 그 이유</AccordionTrigger>
            <AccordionContent className="space-y-2 leading-6 text-tertiary">
              <p>
                일반 Button은 크기와 아이콘, 처리 중 문구를 조절합니다. 모달과
                편집기의 FillButton은 기존 32px 높이와 눌림 효과를 유지하고 처리
                중에는 회전 아이콘만 보여줍니다.
              </p>
              <p>
                Badge는 분류, CountBadge는 수량을 나타냅니다. 집필 상태와 열람
                권한은 표시 조건이 달라 글 전용 부품에서 판단합니다.
              </p>
              <code className="block break-all font-mono text-xs">
                @/components/ui/accordion
              </code>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </div>
      <Buttons />
      <Badges />
      <Fields />
    </div>
  );
}
