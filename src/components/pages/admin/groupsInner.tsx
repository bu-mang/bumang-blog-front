"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2, UserMinus, UserPlus } from "lucide-react";
import { toast } from "react-toastify";

import { useAuth } from "@/contexts/AuthContext";
import {
  addUserGroupMember,
  createUserGroup,
  deleteUserGroup,
  getUserGroups,
  removeUserGroupMember,
  updateUserGroup,
} from "@/services/api/userGroups";
import { CreateUserGroupDto } from "@/types/userGroup";
import { ButtonBase } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { SLUG_MAX_LENGTH, SLUG_PATTERN } from "@/utils/slug";

export default function AdminGroupsInner() {
  const { user } = useAuth();

  if (user?.role !== "host") return <Forbidden />;

  return <OwnerView />;
}

function Forbidden() {
  return (
    <div className="mx-auto max-w-3xl px-6 pt-32 text-center">
      <h1 className="mb-3 text-2xl font-semibold">403</h1>
      <p className="text-gray-500">OWNER만 접근할 수 있는 페이지입니다.</p>
    </div>
  );
}

function OwnerView() {
  const queryClient = useQueryClient();
  const { data: groups = [], isLoading } = useQuery({
    queryKey: ["user-groups"],
    queryFn: getUserGroups,
  });

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["user-groups"] });

  const [form, setForm] = useState<CreateUserGroupDto>({
    name: "",
    slug: "",
    description: "",
    color: "",
  });

  const createMutation = useMutation({
    mutationFn: createUserGroup,
    onSuccess: () => {
      toast.success("그룹이 생성됐어요");
      setForm({ name: "", slug: "", description: "", color: "" });
      invalidate();
    },
    onError: (err: unknown) => {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message ?? "그룹 생성 실패";
      toast.error(message);
    },
  });

  const handleCreate = () => {
    if (!form.name.trim()) return toast.error("이름을 입력해주세요");
    // slug는 비워도 된다 — 백엔드가 이름에서 만든다 (이름이 한글이면 400으로 직접 달라고 한다)
    const slug = form.slug?.trim() || undefined;
    if (slug && !SLUG_PATTERN.test(slug)) {
      return toast.error(
        "slug는 소문자·숫자를 하이픈 하나로 이어 써 주세요 (예: close-friends)",
      );
    }
    createMutation.mutate({
      name: form.name.trim(),
      slug,
      description: form.description?.trim() || undefined,
      color: form.color?.trim() || undefined,
    });
  };

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
        유저 그룹
      </h1>
      <p className="mb-8 mt-2 text-sm leading-6 text-muted-foreground">
        글을 공개할 그룹을 만들고 멤버를 관리합니다.
      </p>

      {/* CREATE FORM */}
      <section className="mb-10 rounded-xl border p-5 sm:p-7">
        <div className="mb-3 flex items-center gap-2 font-semibold">
          <Plus size={16} />새 그룹
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div>
            <Label htmlFor="g-name">이름</Label>
            <Input
              id="g-name"
              value={form.name}
              maxLength={30}
              placeholder="예: 친구"
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="g-slug">slug (영문 이름이면 비워도 됨)</Label>
            <Input
              id="g-slug"
              value={form.slug ?? ""}
              maxLength={SLUG_MAX_LENGTH}
              placeholder="예: friends"
              onChange={(e) => setForm({ ...form, slug: e.target.value })}
            />
          </div>
          <div className="md:col-span-2">
            <Label htmlFor="g-desc">설명 (선택)</Label>
            <Input
              id="g-desc"
              value={form.description ?? ""}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
            />
          </div>
          <div>
            <Label htmlFor="g-color">색상 hex (선택)</Label>
            <Input
              id="g-color"
              value={form.color ?? ""}
              placeholder="#3b82f6"
              onChange={(e) => setForm({ ...form, color: e.target.value })}
            />
          </div>
        </div>
        <div className="mt-4 flex justify-end">
          <Button
            onClick={handleCreate}
            isLoading={createMutation.isPending}
            loadingText="생성 중…"
          >
            그룹 만들기
          </Button>
        </div>
      </section>

      {/* LIST */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold">기존 그룹</h2>
          {!isLoading && (
            <span className="text-sm text-gray-400">총 {groups.length}개</span>
          )}
        </div>

        {isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : groups.length === 0 ? (
          <div className="rounded-lg border border-dashed border-gray-200 p-8 text-center text-sm text-gray-400">
            아직 만든 그룹이 없어요.
          </div>
        ) : (
          groups.map((g) => (
            <GroupRow key={g.id} group={g} onChange={invalidate} />
          ))
        )}
      </section>
    </div>
  );
}

function GroupRow({
  group,
  onChange,
}: {
  group: import("@/types/userGroup").UserGroup;
  onChange: () => void;
}) {
  const [memberUserId, setMemberUserId] = useState("");

  const active = group.isActive !== false;
  const toggle = useMutation({
    mutationFn: () => updateUserGroup(group.id, { isActive: !active }),
    onSuccess: () => {
      toast.success(
        active ? "그룹을 비활성화했어요." : "그룹을 다시 활성화했어요.",
      );
      onChange();
    },
    onError: () => toast.error("그룹 상태를 변경하지 못했어요."),
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteUserGroup(group.id),
    onSuccess: () => {
      toast.success("그룹이 삭제됐어요");
      onChange();
    },
    onError: (err: unknown) => {
      const status = (err as { response?: { status?: number } })?.response
        ?.status;
      toast.error(
        status === 409
          ? "글 또는 과거 판본에서 쓰는 그룹이에요. 비활성화하면 열람 권한만 중지됩니다."
          : "그룹을 삭제하지 못했어요.",
      );
    },
  });

  const addMember = useMutation({
    mutationFn: (userId: number) => addUserGroupMember(group.id, userId),
    onSuccess: () => {
      toast.success("멤버 추가됨");
      setMemberUserId("");
      onChange();
    },
    onError: () => toast.error("멤버 추가 실패"),
  });

  const removeMember = useMutation({
    mutationFn: (userId: number) => removeUserGroupMember(group.id, userId),
    onSuccess: () => {
      toast.success("멤버 제거됨");
      onChange();
    },
    onError: () => toast.error("멤버 제거 실패"),
  });

  const handleAddMember = () => {
    const parsed = Number(memberUserId);
    if (!parsed || Number.isNaN(parsed)) {
      return toast.error("userId를 숫자로 입력해주세요");
    }
    addMember.mutate(parsed);
  };

  return (
    <div className="rounded-xl border p-5">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2 break-all font-semibold">
            {group.color && (
              <span
                className="inline-block h-3 w-3 rounded-full"
                style={{ backgroundColor: group.color }}
              />
            )}
            <span>{group.name}</span>
            {!active && (
              <span className="rounded-md bg-muted px-2 py-1 text-xs text-muted-foreground">
                비활성
              </span>
            )}
            <span className="text-xs text-gray-400">@{group.slug}</span>
          </div>
          {group.description && (
            <div className="mt-1 text-sm text-gray-500">
              {group.description}
            </div>
          )}
        </div>
        <div className="ml-auto flex gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={toggle.isPending || deleteMutation.isPending}
            onClick={() => {
              if (
                window.confirm(
                  active
                    ? `‘${group.name}’ 그룹을 비활성화할까요? 멤버와 원고 설정은 유지되고, 이 그룹으로 부여한 열람 권한이 중지돼요.`
                    : `‘${group.name}’ 그룹을 다시 활성화할까요? 기존 멤버가 이 그룹에 허용된 내용을 다시 볼 수 있어요.`,
                )
              )
                toggle.mutate();
            }}
          >
            {active ? "비활성화" : "다시 활성화"}
          </Button>
          <ButtonBase
            aria-label={`${group.name} 그룹 삭제`}
            className="rounded-md border border-red-200 px-2 py-1 text-xs text-red-500 hover:bg-red-50"
            onClick={() => {
              if (
                window.confirm(
                  `‘${group.name}’ 그룹과 멤버 연결을 삭제할까요? 글이나 판본에 사용한 그룹은 삭제할 수 없어요.`,
                )
              )
                deleteMutation.mutate();
            }}
            disabled={deleteMutation.isPending || toggle.isPending}
          >
            <Trash2 size={14} />
          </ButtonBase>
        </div>
      </div>

      <div className="space-y-2">
        {!active && (
          <p className="text-sm text-muted-foreground">
            이 그룹을 통한 열람과 멤버 추가가 중지됐어요. 기존 원고의 공개
            범위는 유지돼요.
          </p>
        )}
        <div className="text-sm font-medium">
          멤버 ({group.memberships?.length ?? 0})
        </div>
        {group.memberships && group.memberships.length > 0 && (
          <ul className="space-y-1">
            {group.memberships.map((m) => (
              <li
                key={m.userId}
                className="flex items-center justify-between rounded bg-gray-50 px-2 py-1 text-sm dark:bg-gray-900"
              >
                <span className="min-w-0 break-all">
                  {m.user?.nickname ?? `user#${m.userId}`}
                  {m.user?.email && (
                    <span className="ml-2 text-xs text-gray-400">
                      {m.user.email}
                    </span>
                  )}
                </span>
                <ButtonBase
                  className="text-xs text-gray-400 hover:text-red-500"
                  onClick={() => removeMember.mutate(m.userId)}
                  disabled={removeMember.isPending}
                >
                  <UserMinus size={14} />
                </ButtonBase>
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <Input
            disabled={!active || toggle.isPending}
            placeholder="추가할 userId"
            value={memberUserId}
            onChange={(e) => setMemberUserId(e.target.value)}
            className="w-40"
          />
          <Button
            variant="outline"
            size="sm"
            onClick={handleAddMember}
            disabled={addMember.isPending || !active || toggle.isPending}
          >
            <UserPlus size={14} className="mr-1" />
            추가
          </Button>
        </div>
      </div>
    </div>
  );
}
