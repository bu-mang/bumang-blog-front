import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import {
  childrenOf,
  unassignedDrafts,
  keyOf,
  labels,
  mergeTargets,
  usage,
  type Catalog,
  type Item,
} from "./model";

export const selectStyle =
  "block h-10 w-full min-w-0 max-w-full truncate rounded-md border bg-background px-2 text-sm font-normal focus-visible:ring-1 focus-visible:ring-ring";

export function Usage({ item, expanded }: { item: Item; expanded?: boolean }) {
  const hasRows = item.posts.length + item.drafts.length > 0;
  return (
    <div className="space-y-2 text-sm">
      {hasRows ? (
        <details open={expanded}>
          <summary className="cursor-pointer py-1 font-medium">
            {usage(item)} 확인
          </summary>
          <ul className="mt-1 max-h-64 divide-y overflow-y-auto rounded-lg border px-3">
            {item.posts.map((post) => (
              <li key={post.id} className="flex items-baseline gap-3 py-2">
                <span className="shrink-0 text-xs tabular-nums text-tertiary">
                  글 #{post.id}
                </span>
                {post.deleted ? (
                  <span className="text-tertiary">삭제된 글</span>
                ) : (
                  <Link
                    href={`/blog/${post.id}`}
                    target="_blank"
                    rel="noreferrer"
                    prefetch={false}
                    className="min-w-0 break-words underline underline-offset-4"
                  >
                    {post.title || "제목 없음"}
                    <span className="sr-only"> (새 창)</span>
                  </Link>
                )}
              </li>
            ))}
            {item.drafts.map((draft) => (
              <li key={draft.id} className="flex items-baseline gap-3 py-2">
                <span className="shrink-0 text-xs text-tertiary">원고</span>
                <span className="min-w-0 break-words">
                  {draft.title || "제목 없음"}
                </span>
              </li>
            ))}
          </ul>
        </details>
      ) : (
        <p className="text-secondary">사용 중인 글과 원고가 없습니다.</p>
      )}
      {(item.revisions > 0 || item.checkpoints > 0) && (
        <p className="text-xs leading-5 text-tertiary">
          수정 이력 {item.revisions}개와 체크포인트 {item.checkpoints}개에 남은
          기록은 그대로 보존합니다.
        </p>
      )}
    </div>
  );
}

function targetLabel(catalog: Catalog, item: Item) {
  const group = catalog.group.find((g) => g.id === item.groupId);
  return (group?.name ?? "그룹 없음") + " / " + item.name;
}

function Target({
  catalog,
  item,
  group,
  value,
  change,
  review,
}: {
  catalog: Catalog;
  item: Item;
  group?: Item;
  value: string;
  change: (value: string) => void;
  review: boolean;
}) {
  const targets = mergeTargets(catalog, item, group);
  const groups = group ? catalog.group.filter((g) => g.id !== group.id) : [];
  const removable =
    item.kind === "tag" ||
    (!group && !item.posts.length && !item.drafts.length);
  const removeLabel =
    item.kind === "tag" ? "태그 제거 · 대체 없음" : "병합 없이 삭제";
  if (review) {
    const destination = [...groups, ...targets].find((t) => keyOf(t) === value);
    return (
      <p className="break-words text-sm font-semibold">
        {!destination
          ? removeLabel
          : destination.kind === "group"
            ? destination.name + " 그룹으로 이동"
            : targetLabel(catalog, destination) + "에 병합"}
      </p>
    );
  }
  if (!removable && !targets.length && !groups.length) {
    return (
      <p role="alert" className="text-sm text-destructive">
        옮길 {group ? "그룹" : "카테고리"}를 먼저 추가해 주세요.
      </p>
    );
  }
  return (
    <select
      className={selectStyle}
      aria-label={item.name + " 처리 방법"}
      value={value}
      onChange={(e) => change(e.target.value)}
    >
      <option disabled value="">
        처리 방법 선택
      </option>
      {groups.length > 0 && (
        <optgroup label="그룹으로 이동">
          {groups.map((g) => (
            <option key={g.id} value={keyOf(g)}>
              {g.name} 그룹으로 이동
            </option>
          ))}
        </optgroup>
      )}
      {targets.length > 0 && (
        <optgroup label={labels[item.kind] + "에 병합"}>
          {targets.map((t) => (
            <option key={t.id} value={keyOf(t)}>
              {targetLabel(catalog, t)}에 병합
            </option>
          ))}
        </optgroup>
      )}
      {removable && <option value="remove">{removeLabel}</option>}
    </select>
  );
}

function Assignment({
  title,
  children,
}: {
  title: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="grid min-w-0 items-center gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] sm:gap-4">
      <div className="break-words text-sm">{title}</div>
      {children}
    </div>
  );
}

export function Destinations({
  catalog,
  source,
  choices,
  setChoices,
  review,
}: {
  catalog: Catalog;
  source: Item;
  choices: Record<string, string>;
  setChoices: (choices: Record<string, string>) => void;
  review: boolean;
}) {
  const change = (key: string, value: string) =>
    setChoices({ ...choices, [key]: value });
  if (source.kind !== "group")
    return (
      <div className="space-y-2">
        <p className="text-sm font-medium">
          {source.kind === "category" ? "카테고리 이동 대상" : "태그 처리 방법"}
        </p>
        <Target
          {...{ catalog, review }}
          item={source}
          value={choices.target ?? ""}
          change={(v) => change("target", v)}
        />
        <p className="text-sm leading-6 text-secondary">
          {source.kind === "tag"
            ? "병합하면 같은 태그는 한 번만 남습니다. 제거하면 이 태그만 사라지고 나머지 태그는 유지됩니다."
            : "병합하면 글과 원고를 선택한 카테고리로 옮깁니다. 소속 그룹에 맞춰 Dev · Life 분류도 다시 계산합니다."}
        </p>
      </div>
    );
  const groups = catalog.group.filter((g) => g.id !== source.id);
  const children = childrenOf(catalog, source);
  const drafts = unassignedDrafts(source);
  if (!children.length && !drafts.length)
    return <p className="text-sm">하위 분류가 없는 그룹입니다.</p>;
  return (
    <div className="text-sm">
      {!review && groups.length > 0 && (
        <div className="mb-2 space-y-2 rounded-lg bg-muted p-3">
          <label className="block font-medium" htmlFor="bulk">
            모두 같은 그룹으로 이동
          </label>
          <select
            id="bulk"
            className={selectStyle}
            value=""
            onChange={(e) => {
              const target = e.target.value;
              const bulk = Object.fromEntries(
                children.map((item) => [keyOf(item), target]),
              );
              if (drafts.length) bulk.drafts = target;
              setChoices(bulk);
            }}
          >
            <option value="" disabled>
              일괄 지정할 그룹 선택
            </option>
            {groups.map((g) => (
              <option value={keyOf(g)} key={g.id}>
                {g.name}
              </option>
            ))}
          </select>
          <p className="text-xs leading-5 text-on-muted">
            일괄 지정 후 각 항목의 처리 방법을 바꿀 수 있습니다.
          </p>
        </div>
      )}
      <div className="divide-y">
        {drafts.length > 0 && (
          <Assignment title={`그룹만 선택한 원고 ${drafts.length}개`}>
            {review ? (
              <p className="break-words font-semibold">
                {groups.find((g) => keyOf(g) === choices.drafts)?.name} 그룹으로
                이동
              </p>
            ) : groups.length ? (
              <select
                aria-label="그룹만 선택한 원고 이동 대상"
                className={selectStyle}
                value={choices.drafts ?? ""}
                onChange={(e) => change("drafts", e.target.value)}
              >
                <option disabled value="">
                  이동할 그룹 선택
                </option>
                {groups.map((g) => (
                  <option key={g.id} value={keyOf(g)}>
                    {g.name}
                  </option>
                ))}
              </select>
            ) : (
              <p role="alert" className="text-destructive">
                옮길 그룹을 먼저 추가해 주세요.
              </p>
            )}
          </Assignment>
        )}
        {children.map((child) => (
          <Assignment
            key={keyOf(child)}
            title={
              <>
                <span className="text-xs text-tertiary">
                  {labels[child.kind]}
                </span>{" "}
                <strong>{child.name}</strong>
                <Usage item={child} />
              </>
            }
          >
            <Target
              {...{ catalog, review }}
              item={child}
              group={source}
              value={choices[keyOf(child)] ?? ""}
              change={(v) => change(keyOf(child), v)}
            />
          </Assignment>
        ))}
      </div>
      <p className="text-sm leading-6 text-secondary">
        카테고리를 옮기면 글의 Dev · Life 분류를 새 그룹에 맞춰 다시 계산합니다.
      </p>
    </div>
  );
}
