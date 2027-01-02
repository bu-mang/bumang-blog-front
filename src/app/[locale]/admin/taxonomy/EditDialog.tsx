import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { SLUG_PATTERN, SLUG_MAX_LENGTH } from "@/utils/slug";
import type { Kind, Change } from "@/services/api/taxonomy";
import {
  labels,
  groupDeletion,
  deleteItem,
  type Catalog,
  type Item,
} from "./model";
import { Destinations, Usage, selectStyle } from "./Destinations";

export type Editor =
  | { action: "create"; kind: Kind; groupId?: number }
  | { action: "update" | "usage" | "delete"; item: Item };

type Props = {
  editor: Editor;
  catalog: Catalog;
  busy: boolean;
  error: string;
  close: () => void;
  restoreFocus: () => void;
  save: (change: Change) => void;
};

export default function EditDialog({
  editor,
  catalog,
  busy,
  error,
  close,
  restoreFocus,
  save,
}: Props) {
  const item = editor.action === "create" ? null : editor.item;
  const kind = editor.action === "create" ? editor.kind : editor.item.kind;
  const [name, setName] = useState(item?.name ?? "");
  const [slug, setSlug] = useState(item?.slug ?? "");
  const [groupId, setGroup] = useState(
    (editor.action === "create" ? editor.groupId : editor.item.groupId) ?? null,
  );
  const [choices, setChoices] = useState<Record<string, string>>({});
  const [review, setReview] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const showReview = (value: boolean) => {
    setReview(value);
    heading.current?.focus();
    if (scroll.current) scroll.current.scrollTop = 0;
  };
  const { action } = editor;
  const deleting = action === "delete";
  const viewing = action === "usage";
  const group = catalog.group.find((g) => g.id === groupId);
  const slugValue = slug.trim();
  const slugError = slugValue
    ? !SLUG_PATTERN.test(slugValue)
    : !!item || (!!name.trim() && !/[a-z0-9]/i.test(name));
  const moved = !!item && item.groupId !== groupId;
  const slugChanged = !!item && slugValue !== item.slug;
  const unchanged = !moved && !slugChanged && name.trim() === item?.name;
  const impact = deleting || moved || slugChanged;
  const change: Change | null = deleting
    ? editor.item.kind === "group"
      ? groupDeletion(catalog, editor.item, choices)
      : deleteItem(catalog, editor.item, choices.target ?? "")
    : viewing ||
        !name.trim() ||
        slugError ||
        unchanged ||
        (kind === "category" && !group)
      ? null
      : {
          action,
          kind,
          ...(item && { id: item.id }),
          name: name.trim(),
          ...(slugValue && { slug: slugValue }),
          ...(kind !== "group" && { groupId }),
        };
  const title = {
    usage: "사용처",
    create: "추가",
    update: "수정",
    delete: kind === "group" ? "삭제" : "병합 · 삭제",
  }[action];
  const submit = deleting
    ? choices.target === "remove" || kind === "group"
      ? "삭제 확정"
      : "병합 후 삭제"
    : item
      ? "변경 저장"
      : "추가";
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) close();
      }}
    >
      <DialogContent
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          restoreFocus();
        }}
        className="max-h-[92dvh] max-w-[min(40rem,94vw)] grid-rows-[auto_minmax(0,1fr)_auto] gap-0 rounded-xl p-0"
      >
        <DialogHeader className="min-w-0 border-b p-5 pr-12 text-left">
          <DialogTitle
            ref={heading}
            tabIndex={-1}
            className="leading-6 outline-none"
          >
            {labels[kind]} {title}
            {review && " 최종 확인"}
          </DialogTitle>
          <DialogDescription className="line-clamp-2 break-words">
            {review && deleting
              ? `‘${item?.name}’${kind === "group" ? " 그룹" : ""} 삭제 후 되돌릴 수 없습니다. 처리 방법과 사용처를 확인해 주세요.`
              : item
                ? `${item.name} · ${item.slug}`
                : "이름은 화면에, slug는 블로그 필터 주소에 사용합니다."}
          </DialogDescription>
        </DialogHeader>
        <div
          ref={scroll}
          className="min-w-0 overflow-y-auto overscroll-contain p-5"
        >
          <fieldset disabled={busy} className="min-w-0 space-y-5">
            {deleting ? (
              <Destinations
                {...{ catalog, choices, setChoices, review }}
                source={editor.item}
              />
            ) : (
              !viewing &&
              (review ? (
                <dl className="space-y-2 break-words text-sm">
                  <div>
                    <dt className="text-tertiary">이름</dt>
                    <dd>{name.trim()}</dd>
                  </div>
                  {slugChanged && (
                    <div>
                      <dt className="text-tertiary">slug</dt>
                      <dd>
                        {item?.slug} → {slugValue}
                      </dd>
                    </div>
                  )}
                  {moved && (
                    <div>
                      <dt className="text-tertiary">그룹</dt>
                      <dd>
                        {catalog.group.find((g) => g.id === item?.groupId)
                          ?.name ?? "그룹 없음"}{" "}
                        → {group?.name ?? "그룹 없음"}
                      </dd>
                    </div>
                  )}
                </dl>
              ) : (
                <>
                  <div className="space-y-2">
                    <label className="text-sm font-medium" htmlFor="name">
                      {labels[kind]} 이름
                    </label>
                    <Input
                      id="name"
                      maxLength={100}
                      value={name}
                      required
                      onChange={(e) => setName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium" htmlFor="slug">
                      주소용 slug{!item && " (선택)"}
                    </label>
                    <Input
                      id="slug"
                      maxLength={SLUG_MAX_LENGTH}
                      value={slug}
                      aria-invalid={slugError}
                      aria-describedby="slug-guidance"
                      autoCapitalize="none"
                      spellCheck={false}
                      onChange={(e) => setSlug(e.target.value)}
                    />
                    <p
                      id="slug-guidance"
                      className={
                        slugError
                          ? "text-xs text-destructive"
                          : "text-xs leading-5 text-tertiary"
                      }
                    >
                      {slugError
                        ? "영문 소문자와 숫자를 하이픈 하나로 이어 입력해 주세요."
                        : item
                          ? "이름을 수정해도 slug는 유지됩니다."
                          : "비워 두면 이름의 영문과 숫자로 만듭니다. 한글 이름은 직접 지정해 주세요."}
                    </p>
                  </div>
                  {kind !== "group" && (
                    <div className="space-y-2">
                      <label className="text-sm font-medium" htmlFor="group">
                        소속 그룹
                      </label>
                      <select
                        className={selectStyle}
                        id="group"
                        value={groupId ?? ""}
                        onChange={(e) =>
                          setGroup(Number(e.target.value) || null)
                        }
                      >
                        <option value="" disabled={kind === "category"}>
                          {kind === "category" ? "그룹 선택" : "그룹 없음"}
                        </option>
                        {catalog.group.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </>
              ))
            )}
            {item && !deleting && !viewing && impact && (
              <div className="rounded-lg bg-warning p-3 text-sm leading-6 text-warning-foreground">
                {slugChanged && (
                  <p>
                    slug를 바꾸면 기존 필터 주소가 동작하지 않을 수 있습니다.
                  </p>
                )}
                {kind === "group" &&
                  slugChanged &&
                  [item.slug, slugValue].includes("life") && (
                    <p>
                      이 그룹의 카테고리에 속한 글을{" "}
                      {slugValue === "life" ? "Life" : "Dev"}로 변경합니다.
                    </p>
                  )}
                {kind === "category" && moved && group && (
                  <p>
                    이 카테고리의 글은 {group.slug === "life" ? "Life" : "Dev"}
                    로 분류됩니다.
                  </p>
                )}
                {kind === "tag" && moved && (
                  <p>태그의 소속만 바뀌며 글과 원고의 카테고리는 유지됩니다.</p>
                )}
              </div>
            )}
            {item && (
              <Usage
                key={String(review)}
                item={item}
                expanded={viewing || review}
              />
            )}
          </fieldset>
        </div>
        <div className="min-w-0 border-t p-4">
          {error && (
            <p
              role="alert"
              className="mb-3 break-words rounded-lg bg-error p-3 text-sm text-destructive"
            >
              {error}
            </p>
          )}
          <DialogFooter className="flex-row justify-end gap-2 sm:space-x-0">
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => (review ? showReview(false) : close())}
            >
              {review ? "다시 선택" : viewing ? "닫기" : "취소"}
            </Button>
            {!viewing &&
              (impact && !review ? (
                <Button
                  key="preview"
                  disabled={!change || busy}
                  onClick={() => showReview(true)}
                >
                  변경 내용 확인
                </Button>
              ) : (
                <Button
                  key="submit"
                  variant={deleting ? "destructive" : "default"}
                  disabled={!change}
                  isLoading={busy}
                  loadingText="저장 중"
                  onClick={() => change && save(change)}
                >
                  {submit}
                </Button>
              ))}
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
