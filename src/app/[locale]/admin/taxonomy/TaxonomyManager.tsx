"use client";

import { useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { FolderTree, Tags } from "lucide-react";
import { Tabs } from "radix-ui";
import { toast } from "react-toastify";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useRouter } from "@/i18n/navigation";
import {
  getTaxonomy,
  changeTaxonomy,
  type Change,
} from "@/services/api/taxonomy";
import { indexTaxonomy } from "./model";
import { Groups, TagList } from "./Lists";
import EditDialog, { type Editor } from "./EditDialog";

const queryKey = ["admin", "taxonomy"];
const tabs = [
  ["groups", "그룹 · 카테고리", FolderTree],
  ["tags", "태그", Tags],
] as const;

function errorText(error: unknown) {
  if (!error) return "";
  const message = isAxiosError(error) && error.response?.data?.message;
  if (typeof message === "string") return message;
  if (Array.isArray(message)) return message.join(" ");
  return "변경 결과를 확인할 수 없습니다. 새로고침 후 다시 시도해 주세요.";
}

export default function TaxonomyManager() {
  const router = useRouter();
  const cache = useQueryClient();
  const trigger = useRef<HTMLButtonElement | null>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [groupId, selectGroup] = useState<number | null>(null);
  const { data, isError, refetch, isFetching } = useQuery({
    queryKey,
    queryFn: ({ signal }) => getTaxonomy(signal),
    retry: false,
    gcTime: 0,
    staleTime: Infinity,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
    networkMode: "always",
  });
  const catalog = useMemo(() => data && indexTaxonomy(data), [data]);
  const mutation = useMutation({
    mutationFn: changeTaxonomy,
    retry: false,
    gcTime: 0,
    networkMode: "always",
    onSuccess(updated, change) {
      cache.setQueryData(queryKey, updated);
      setEditor(null);
      if (change.action === "create" && change.kind === "group") {
        selectGroup(
          updated.groups.find(
            (g) => !data?.groups.some((old) => old.id === g.id),
          )?.id ?? null,
        );
      } else if (change.kind === "category" && change.groupId != null) {
        selectGroup(change.groupId);
      }
      for (const key of ["posts", "post-drafts"]) {
        void cache.invalidateQueries({ queryKey: [key] });
      }
      router.refresh();
      toast.success(
        change.action === "reorder"
          ? "순서를 저장했습니다."
          : "글 분류를 저장했습니다.",
      );
    },
    async onError(error, change) {
      // 같은 버전의 409(이름 중복 등)는 입력을 유지한다. 바뀐 목록에 기존 이동 계획을 재적용하지 않는다.
      if (isAxiosError(error) && error.response?.status === 409) {
        const current = await refetch();
        if (current.isError || current.data?.version !== change.version)
          setEditor(null);
      }
    },
  });

  if (isError)
    return (
      <div role="alert" className="space-y-3 rounded-xl border p-6 text-sm">
        <p>글 분류를 불러오지 못했습니다.</p>
        <Button
          variant="outline"
          isLoading={isFetching}
          onClick={() => void refetch()}
        >
          다시 불러오기
        </Button>
      </div>
    );

  if (!data || !catalog)
    return (
      <div role="status" className="space-y-6">
        <span className="sr-only">글 분류 불러오는 중</span>
        <Skeleton className="h-11 w-60" />
        <div className="grid gap-5 md:grid-cols-2">
          <Skeleton className="h-80" />
          <Skeleton className="h-80" />
        </div>
      </div>
    );

  const busy = mutation.isPending || isFetching;
  function open(next: Editor | null, button?: HTMLButtonElement | null) {
    if (busy) return;
    if (next) trigger.current = button ?? null;
    mutation.reset();
    setEditor(next);
  }
  const save = (change: Change) => {
    if (!busy) mutation.mutate({ ...change, version: data.version });
  };
  const error = errorText(mutation.error);
  const group = catalog.group.find((g) => g.id === groupId) ?? catalog.group[0];
  return (
    <>
      {error && !editor && (
        <p
          role="alert"
          className="mb-4 rounded-lg bg-error p-3 text-sm text-destructive"
        >
          {error}{" "}
          {isAxiosError(mutation.error) &&
            mutation.error.response?.status === 409 &&
            "최신 목록을 확인하고 다시 선택해 주세요."}
        </p>
      )}
      <fieldset disabled={busy} aria-busy={busy} className="min-w-0">
        <Tabs.Root defaultValue="groups">
          <Tabs.List
            ref={tabsRef}
            aria-label="글 분류 메뉴"
            className="mb-6 flex gap-x-6 border-b"
          >
            {tabs.map(([id, title, Icon]) => (
              <Tabs.Trigger
                key={id}
                value={id}
                className="-mb-px inline-flex min-h-11 items-center gap-1.5 border-b-2 border-transparent py-3 text-sm font-medium text-tertiary hover:text-primary focus-visible:outline-2 data-[state=active]:border-foreground data-[state=active]:font-semibold data-[state=active]:text-primary"
              >
                <Icon className="size-4" aria-hidden />
                {title}
              </Tabs.Trigger>
            ))}
          </Tabs.List>
          <Tabs.Content value="groups">
            <Groups {...{ catalog, open, group, selectGroup, save, busy }} />
          </Tabs.Content>
          <Tabs.Content value="tags">
            <TagList {...{ catalog, open }} />
          </Tabs.Content>
        </Tabs.Root>
      </fieldset>
      {editor && (
        <EditDialog
          {...{ catalog, editor, busy, error, save }}
          close={() => open(null)}
          restoreFocus={() => {
            const button = trigger.current;
            if (button?.isConnected) button.focus();
            else
              tabsRef.current
                ?.querySelector<HTMLButtonElement>('[aria-selected="true"]')
                ?.focus();
          }}
        />
      )}
    </>
  );
}
