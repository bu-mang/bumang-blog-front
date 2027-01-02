import { useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Ellipsis,
  FileText,
  GripVertical,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { DropdownMenu } from "radix-ui";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/utils/cn";
import type { Change, Kind } from "@/services/api/taxonomy";
import type { Editor } from "./EditDialog";
import { labels, reorder, usage, type Catalog, type Item } from "./model";

type Open = (editor: Editor, trigger: HTMLButtonElement | null) => void;
type ListProps = { catalog: Catalog; open: Open };
type Sorting = { save: (change: Change) => void; busy: boolean };
const menuItem =
  "flex min-h-10 cursor-pointer items-center gap-2 rounded px-3 text-sm outline-none data-[highlighted]:bg-muted data-[disabled]:pointer-events-none data-[disabled]:text-disabled [&_svg]:size-4";

function Actions({
  item,
  open,
  up,
  down,
}: {
  item: Item;
  open: Open;
  up?: () => void;
  down?: () => void;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger asChild>
        <Button
          ref={trigger}
          size="icon"
          variant="ghost"
          aria-label={item.name + " 관리"}
          className="size-10 shrink-0"
        >
          <Ellipsis aria-hidden />
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          collisionPadding={12}
          className="z-50 min-w-40 rounded-lg border bg-background p-1 shadow-lg"
        >
          <DropdownMenu.Item
            className={menuItem}
            onSelect={() => open({ action: "usage", item }, trigger.current)}
          >
            <FileText aria-hidden />
            사용처 보기
          </DropdownMenu.Item>
          <DropdownMenu.Item
            className={menuItem}
            onSelect={() => open({ action: "update", item }, trigger.current)}
          >
            <Pencil aria-hidden />
            {item.kind === "group" ? "그룹 수정" : "수정 · 그룹 이동"}
          </DropdownMenu.Item>
          {(up || down) && (
            <>
              <DropdownMenu.Separator className="my-1 border-t" />
              <DropdownMenu.Item
                className={menuItem}
                onSelect={up}
                disabled={!up}
              >
                <ArrowUp aria-hidden />
                위로 이동
              </DropdownMenu.Item>
              <DropdownMenu.Item
                className={menuItem}
                onSelect={down}
                disabled={!down}
              >
                <ArrowDown aria-hidden />
                아래로 이동
              </DropdownMenu.Item>
            </>
          )}
          <DropdownMenu.Separator className="my-1 border-t" />
          <DropdownMenu.Item
            className={cn(menuItem, "text-destructive")}
            onSelect={() => open({ action: "delete", item }, trigger.current)}
          >
            <Trash2 aria-hidden />
            {item.kind === "group" ? "그룹 삭제" : "병합 · 삭제"}
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

function Add({
  kind,
  groupId,
  open,
}: {
  kind: Kind;
  groupId?: number;
  open: Open;
}) {
  return (
    <Button
      variant="outline"
      className="shrink-0 px-3"
      onClick={(e) =>
        open({ action: "create", kind, groupId }, e.currentTarget)
      }
    >
      <Plus aria-hidden />
      {labels[kind]} 추가
    </Button>
  );
}

function OrderedList({
  items,
  open,
  save,
  busy,
  current,
  select,
}: Sorting & {
  items: Item[];
  open: Open;
  current?: number;
  select?: (id: number) => void;
}) {
  const [from, start] = useState<number | null>(null);
  const [over, highlight] = useState<number | null>(null);
  const move = (from: number, to: number) => {
    const change = reorder(items, from, to);
    if (change) save(change);
  };
  const draggable =
    !busy &&
    items.length > 1 &&
    (items[0].kind === "group" || items[0].groupId !== null);
  return (
    <ul className="divide-y">
      {items.map((item, i) => (
        <li
          key={item.id}
          onDragOver={(event) => {
            if (from === null) return;
            event.preventDefault();
            event.dataTransfer.dropEffect = "move";
            highlight(i);
          }}
          onDrop={(event) => {
            if (from === null) return;
            event.preventDefault();
            move(from, i);
            start(null);
            highlight(null);
          }}
          className={cn(
            "flex min-h-20 items-center gap-1 p-2 sm:gap-2 sm:pr-3",
            current === item.id && "bg-foreground/[0.06]",
            over === i &&
              from !== null &&
              from !== i &&
              (i < from
                ? "shadow-[inset_0_2px_currentColor]"
                : "shadow-[inset_0_-2px_currentColor]"),
          )}
        >
          <span
            draggable={draggable}
            aria-hidden
            onDragStart={(event) => {
              event.dataTransfer.effectAllowed = "move";
              event.dataTransfer.setData("text/plain", String(item.id));
              start(i);
            }}
            onDragEnd={() => {
              start(null);
              highlight(null);
            }}
            className={cn(
              "grid h-11 w-6 shrink-0 place-items-center text-tertiary",
              draggable ? "cursor-grab active:cursor-grabbing" : "invisible",
            )}
          >
            <GripVertical size={16} />
          </span>
          <div className="min-w-0 flex-1">
            <button
              type="button"
              aria-pressed={select ? current === item.id : undefined}
              onClick={(e) =>
                select
                  ? select(item.id)
                  : open({ action: "update", item }, e.currentTarget)
              }
              className="block w-full break-words rounded text-left text-sm font-semibold leading-5 hover:underline"
            >
              {item.name}
              <span className="ml-2 inline-block max-w-full truncate align-bottom font-mono text-xs font-normal leading-5 text-tertiary">
                {item.slug}
              </span>
            </button>
            <button
              type="button"
              aria-label={item.name + " 사용처 보기"}
              className="py-1 text-left text-xs text-secondary underline-offset-4 hover:underline"
              onClick={(e) => open({ action: "usage", item }, e.currentTarget)}
            >
              {usage(item)}
            </button>
          </div>
          <Actions
            {...{ item, open }}
            up={draggable && i > 0 ? () => move(i, i - 1) : undefined}
            down={
              draggable && i < items.length - 1
                ? () => move(i, i + 1)
                : undefined
            }
          />
        </li>
      ))}
    </ul>
  );
}

const panel = "min-w-0 overflow-hidden rounded-xl border";
const header =
  "flex min-h-16 items-center justify-between gap-2 border-b px-4 py-3";
const empty = "px-4 py-12 text-center text-sm text-tertiary";

export function Groups({
  catalog,
  open,
  group,
  selectGroup,
  ...sorting
}: ListProps &
  Sorting & {
    group?: Item;
    selectGroup: (id: number) => void;
  }) {
  const categories = catalog.category.filter((c) => c.groupId === group?.id);
  const orphans = catalog.category.filter((c) => c.groupId === null);
  return (
    <>
      <p className="mb-4 text-sm leading-6 text-tertiary">
        그룹을 선택하면 하위 카테고리가 표시됩니다. 손잡이를 끌거나 더보기
        메뉴에서 순서를 바꾸면 바로 저장됩니다.
      </p>
      <div className="grid items-start gap-5 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <section className={panel}>
          <div className={header}>
            <h2 className="font-semibold">
              그룹 <span className="text-tertiary">{catalog.group.length}</span>
            </h2>
            <Add kind="group" open={open} />
          </div>
          {catalog.group.length ? (
            <div className="max-h-72 overflow-y-auto md:max-h-none">
              <OrderedList
                {...sorting}
                open={open}
                items={catalog.group}
                current={group?.id}
                select={selectGroup}
              />
            </div>
          ) : (
            <p className={empty}>그룹을 먼저 추가해 주세요.</p>
          )}
        </section>
        <section className={panel}>
          <div className={header}>
            <h2 className="min-w-0 break-words font-semibold">
              {group && (
                <span className="block text-xs font-normal text-tertiary">
                  {group.name}
                </span>
              )}
              카테고리{" "}
              <span className="text-tertiary">{categories.length}</span>
            </h2>
            {group && <Add kind="category" groupId={group.id} open={open} />}
          </div>
          {categories.length ? (
            <OrderedList
              key={group?.id}
              {...sorting}
              open={open}
              items={categories}
            />
          ) : (
            <p className={empty}>아직 카테고리가 없습니다.</p>
          )}
        </section>
      </div>
      {orphans.length > 0 && (
        <section className={cn(panel, "mt-5")}>
          <h2 className={cn(header, "font-semibold")}>그룹이 없는 카테고리</h2>
          <OrderedList {...sorting} open={open} items={orphans} />
        </section>
      )}
    </>
  );
}

export function TagList({ catalog, open }: ListProps) {
  const [query, search] = useState("");
  const [filter, choose] = useState("all");
  const needle = query.trim().toLowerCase();
  const tags = catalog.tag.filter(
    (tag) =>
      (filter === "all" || filter === String(tag.groupId)) &&
      (tag.name.toLowerCase().includes(needle) || tag.slug.includes(needle)),
  );
  const groups = new Map(catalog.group.map((g) => [g.id, g.name]));
  return (
    <>
      <div className="mb-5 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,12rem)_auto]">
        <Input
          type="search"
          aria-label="태그 검색"
          placeholder="태그 이름 또는 slug 검색"
          containerClassName="col-span-2 sm:col-span-1"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <select
          aria-label="그룹 필터"
          value={filter}
          onChange={(e) => choose(e.target.value)}
          className="h-9 min-w-0 rounded-md border bg-background px-2 text-sm"
        >
          <option value="all">전체 그룹</option>
          <option value="null">그룹 없음</option>
          {catalog.group.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>
        <Add kind="tag" groupId={Number(filter) || undefined} open={open} />
      </div>
      <section className={panel}>
        <h2 className="border-b px-4 py-3 font-semibold" aria-live="polite">
          태그 <span className="text-tertiary">{tags.length}</span>
        </h2>
        {tags.length === 0 && (
          <p className={empty}>
            {catalog.tag.length
              ? "조건에 맞는 태그가 없습니다."
              : "아직 태그가 없습니다."}
          </p>
        )}
        <ul className="divide-y">
          {tags.map((item) => (
            <li
              key={item.id}
              className="flex items-center gap-2 px-4 py-3 text-sm"
            >
              <div className="flex min-w-0 flex-1 flex-col items-start gap-1 sm:grid sm:grid-cols-[minmax(0,1fr)_minmax(0,0.7fr)_auto] sm:items-center sm:gap-4">
                <button
                  type="button"
                  onClick={(e) =>
                    open({ action: "update", item }, e.currentTarget)
                  }
                  className="break-all text-left font-medium hover:underline"
                >
                  {item.name}{" "}
                  <span className="ml-1 font-mono text-xs font-normal text-tertiary">
                    {item.slug}
                  </span>
                </button>
                <span className="break-words text-xs text-secondary sm:text-sm">
                  {item.groupId === null
                    ? "그룹 없음"
                    : groups.get(item.groupId)}
                </span>
                <button
                  type="button"
                  aria-label={item.name + " 사용처 보기"}
                  className="py-1 text-xs text-secondary hover:underline sm:text-sm"
                  onClick={(e) =>
                    open({ action: "usage", item }, e.currentTarget)
                  }
                >
                  {usage(item)}
                </button>
              </div>
              <Actions {...{ item, open }} />
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
