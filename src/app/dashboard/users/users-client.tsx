"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Search,
  Users,
  RefreshCw,
  Eye,
  KeyRound,
  X,
  LoaderCircle,
  ChevronLeft,
  ChevronRight,
  Mail,
  CalendarDays,
  Building2,
  ShieldCheck,
  Trash2,
  MoreVertical,
  Lock,
  Unlock,
} from "lucide-react";
import { toast } from "sonner";

import { apiFetch, ApiError } from "@/lib/api-client";
import { useAuthStore } from "@/store/auth-store";
import { DashboardPageHeader } from "@/components/dashboard/dashboard-page-header";

import type {
  AccountStatus,
  AdminUserListItem,
  AdminUserProfile,
  AdminUsersPage,
  AdminUserRole,
  AdminUserMentorship,
  AdminUserAuditLog,
} from "@/types/admin-user";

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-[#457B9D] focus:ring-2 focus:ring-[#457B9D]/20";

const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 dark:hover:bg-slate-600";

const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-[#1D3557] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#27476f] disabled:cursor-not-allowed disabled:opacity-50";

const pageSize = 20;
const duplicatePageDefaultSize = 10;

type DuplicateUserGroup = {
  name: string;
  users: AdminUserListItem[];
  highConfidence: boolean;
};

type DuplicateGroupsPage = {
  content: DuplicateUserGroup[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
  first: boolean;
  last: boolean;
  empty: boolean;
};

function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError || error instanceof Error) {
    return error.message;
  }

  return "Произошла непредвиденная ошибка.";
}

function roleLabel(role: AdminUserRole): string {
  switch (role) {
    case "REGION_ADMIN":
      return "Администратор региона";
    case "MSU_ADMIN":
      return "Администратор МСУ";
    case "OO_ADMIN":
      return "Администратор ОО";
    case "MENTOR":
      return "Наставник";
    case "MENTEE":
      return "Наставляемый";
  }
}

function statusLabel(status: AccountStatus): string {
  switch (status) {
    case "PENDING":
      return "Ожидает подтверждения";
    case "ACCEPTED":
      return "Подтверждён";
    case "REJECTED":
      return "Отклонён";
  }
}

function statusClass(status: AccountStatus): string {
  switch (status) {
    case "PENDING":
      return "bg-amber-50 text-amber-700";
    case "ACCEPTED":
      return "bg-emerald-50 text-emerald-700";
    case "REJECTED":
      return "bg-red-50 text-red-700";
  }
}

function formatDate(value: string | null | undefined): string {
  if (!value) {
    return "Не указано";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Не указано";
  }

  return date.toLocaleDateString("ru-RU");
}

function getProfileValue(value: AdminUserProfile["profileValues"][number]) {
  switch (value.fieldType) {
    case "TEXT":
    case "TEXTAREA":
      return value.valueText || "Не указано";

    case "NUMBER":
      return value.valueNumber === null
        ? "Не указано"
        : String(value.valueNumber);

    case "DATE":
      return formatDate(value.valueDate);

    case "BOOLEAN":
      return value.valueBoolean === null
        ? "Не указано"
        : value.valueBoolean
          ? "Да"
          : "Нет";

    case "SELECT":
    case "MULTISELECT":
      return value.selectedOptions.length > 0
        ? value.selectedOptions.map((option) => option.label).join(", ")
        : "Не указано";
  }
}

export default function UsersPage() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const user = useAuthStore((state) => state.user);
  const isInitialized = useAuthStore((state) => state.isInitialized);

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");

  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");
  const [blocked, setBlocked] = useState("");
  const [filterMsuId, setFilterMsuId] = useState("");
  const [filterOrganizationId, setFilterOrganizationId] = useState("");
  const [passwordResetRequestsOnly, setPasswordResetRequestsOnly] = useState(false);
  const [viewMode, setViewMode] = useState<"users" | "duplicates">("users");
  const [duplicateSearchInput, setDuplicateSearchInput] = useState("");
  const [duplicateSearch, setDuplicateSearch] = useState("");
  const [duplicateRole, setDuplicateRole] = useState("");
  const [duplicateMsuId, setDuplicateMsuId] = useState("");
  const [duplicateOrganizationId, setDuplicateOrganizationId] = useState("");
  const [duplicatePage, setDuplicatePage] = useState(0);
  const [duplicatePageSize, setDuplicatePageSize] = useState(duplicatePageDefaultSize);

  const [page, setPage] = useState(0);

  const [selectedUser, setSelectedUser] = useState<AdminUserListItem | null>(
    null,
  );

  const [userToReset, setUserToReset] = useState<AdminUserListItem | null>(
    null,
  );

  const [userToChangeRole, setUserToChangeRole] = useState<AdminUserListItem | null>(null);
  const [newRole, setNewRole] = useState<AdminUserRole>("MENTEE");
  const [selectedMsuId, setSelectedMsuId] = useState("");
  const [selectedOrganizationId, setSelectedOrganizationId] = useState("");
  const [organizationSearch, setOrganizationSearch] = useState("");
  const [showOrganizationOptions, setShowOrganizationOptions] = useState(false);

  const [userToChangeBlockStatus, setUserToChangeBlockStatus] =
    useState<AdminUserListItem | null>(null);

  const [userToDelete, setUserToDelete] = useState<AdminUserListItem | null>(null);
  const [openActionsUserId, setOpenActionsUserId] = useState<number | null>(null);
  const actionsMenuRef = useRef<HTMLDivElement | null>(null);

  const canAccess =
    user?.role === "REGION_ADMIN" ||
    user?.role === "MSU_ADMIN" ||
    user?.role === "OO_ADMIN";

  useEffect(() => {
    if (!isInitialized) {
      return;
    }

    if (!user) {
      router.replace("/login");
      return;
    }

    if (!canAccess) {
      router.replace("/dashboard");
    }
  }, [isInitialized, user, canAccess, router]);

  useEffect(() => {
    if (openActionsUserId === null) return;

    function handlePointerDown(event: PointerEvent) {
      if (!actionsMenuRef.current?.contains(event.target as Node)) {
        setOpenActionsUserId(null);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpenActionsUserId(null);
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [openActionsUserId]);

  const availableRoles: AdminUserRole[] =
    user?.role === "REGION_ADMIN"
      ? ["REGION_ADMIN", "MSU_ADMIN", "OO_ADMIN", "MENTOR", "MENTEE"]
      : user?.role === "MSU_ADMIN"
        ? ["OO_ADMIN", "MENTOR"]
        : ["MENTEE"];

  const usersQuery = useQuery({
    queryKey: ["admin-users", user?.id, search, role, status, blocked, filterMsuId, filterOrganizationId, passwordResetRequestsOnly, page],
    queryFn: () =>
      apiFetch<AdminUsersPage>("/api/admin/users", {
        params: {
          search: search || undefined,
          role: role || undefined,
          status: status || undefined,
          blocked: blocked === "" ? undefined : blocked === "true",
          msuId: filterMsuId ? Number(filterMsuId) : undefined,
          educationalOrganizationId: filterOrganizationId ? Number(filterOrganizationId) : undefined,
          passwordResetRequestsOnly: passwordResetRequestsOnly || undefined,
          page,
          size: pageSize,
        },
      }),
    enabled: isInitialized && Boolean(user) && canAccess,
  });

  const duplicateGroupsQuery = useQuery({
    queryKey: [
      "admin-user-duplicates",
      user?.id,
      duplicateSearch,
      duplicateRole,
      duplicateMsuId,
      duplicateOrganizationId,
      duplicatePage,
      duplicatePageSize,
    ],
    queryFn: () =>
      apiFetch<DuplicateGroupsPage>("/api/admin/users/duplicates", {
        params: {
          search: duplicateSearch || undefined,
          role: duplicateRole || undefined,
          msuId: duplicateMsuId ? Number(duplicateMsuId) : undefined,
          educationalOrganizationId: duplicateOrganizationId
            ? Number(duplicateOrganizationId)
            : undefined,
          page: duplicatePage,
          size: duplicatePageSize,
        },
      }),
    enabled: isInitialized && user?.role === "REGION_ADMIN" && viewMode === "duplicates",
  });

  const msusQuery = useQuery({
    queryKey: ["region-admin", "msus", "role-change-options"],
    queryFn: () =>
      apiFetch<{ id: number; name: string; regionId: number }[]>(
        "/api/admin/msus/all",
      ),
    enabled: user?.role === "REGION_ADMIN",
  });

  const organizationsQuery = useQuery({
    queryKey: ["region-admin", "educational-organizations", "role-change-options"],
    queryFn: async () => {
      const content: { id: number; name: string; msuId: number; msuName: string }[] = [];
      for (let page = 0; ; page += 1) {
        const result = await apiFetch<{
          content: { id: number; name: string; msuId: number; msuName: string }[];
          totalPages: number;
          last: boolean;
        }>("/api/admin/educational-organizations", {
          params: { page, size: 50 },
        });
        content.push(...result.content);
        if (result.last || page + 1 >= result.totalPages) break;
      }
      return { content };
    },
    enabled: user?.role === "REGION_ADMIN",
  });

  const changeRoleMutation = useMutation({
    mutationFn: ({ userId, role, msuId, educationalOrganizationId }: {
      userId: number;
      role: AdminUserRole;
      msuId?: number;
      educationalOrganizationId?: number;
    }) =>
      apiFetch<AdminUserListItem>(`/api/admin/users/${userId}/role`, {
        method: "PATCH",
        body: JSON.stringify({ role, msuId, educationalOrganizationId }),
      }),
    onSuccess: async (_, variables) => {
      toast.success("Роль пользователя изменена.");
      setUserToChangeRole(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["admin-users"] }),
        queryClient.invalidateQueries({ queryKey: ["admin-user-profile", variables.userId] }),
        queryClient.invalidateQueries({ queryKey: ["admin-user-audit-history", variables.userId] }),
      ]);
    },
    onError: (error) => {
      toast.error("Не удалось изменить роль пользователя.", {
        description: getErrorMessage(error),
      });
    },
  });

  const changeBlockStatusMutation = useMutation({
    mutationFn: ({ userId, blocked }: { userId: number; blocked: boolean }) =>
      apiFetch<AdminUserListItem>(
        `/api/admin/users/${userId}/${blocked ? "block" : "unblock"}`,
        {
          method: "PATCH",
        },
      ),

    onSuccess: async (_, variables) => {
      toast.success(
        variables.blocked
          ? "Пользователь заблокирован."
          : "Пользователь разблокирован.",
      );

      setUserToChangeBlockStatus(null);

      await queryClient.invalidateQueries({
        queryKey: ["admin-users"],
      });

      await queryClient.invalidateQueries({
        queryKey: ["admin-user-profile", variables.userId],
      });

      await queryClient.invalidateQueries({
        queryKey: ["admin-user-audit-history", variables.userId],
      });
    },

    onError: (error) => {
      toast.error("Не удалось изменить статус пользователя.", {
        description: getErrorMessage(error),
      });
    },
  });

  const profileQuery = useQuery({
    queryKey: ["admin-user-profile", selectedUser?.id],
    queryFn: () =>
      apiFetch<AdminUserProfile>(
        `/api/admin/users/${selectedUser!.id}/profile`,
      ),
    enabled: selectedUser !== null,
  });

  const mentorshipsQuery = useQuery({
    queryKey: ["admin-user-mentorships", selectedUser?.id],
    queryFn: () =>
      apiFetch<AdminUserMentorship[]>(
        `/api/admin/users/${selectedUser!.id}/mentorships`,
      ),
    enabled:
      selectedUser !== null &&
      (selectedUser.role === "MENTOR" || selectedUser.role === "MENTEE"),
  });

  const auditHistoryQuery = useQuery({
    queryKey: ["admin-user-audit-history", selectedUser?.id],
    queryFn: () =>
      apiFetch<AdminUserAuditLog[]>(
        `/api/admin/users/${selectedUser!.id}/audit-history`,
      ),
    enabled: selectedUser !== null,
  });

  const deleteUserMutation = useMutation({
    mutationFn: (userId: number) =>
      apiFetch<void>(`/api/admin/users/${userId}`, {
        method: "DELETE",
      }),
    onSuccess: async () => {
      toast.success("Учётная запись удалена.");
      setUserToDelete(null);
      setPage(0);
      await queryClient.invalidateQueries({ queryKey: ["admin-users"] });
    },
    onError: (error) => {
      toast.error("Не удалось удалить учётную запись.", {
        description: getErrorMessage(error),
      });
    },
  });

  const resetPasswordMutation = useMutation({
    mutationFn: (userId: number) =>
      apiFetch<void>(`/api/admin/users/${userId}/reset-password`, {
        method: "POST",
      }),

    onSuccess: async (_, userId) => {
      toast.success("Пароль пользователя сброшен.", {
        description:
          "Временный пароль: Password123! Пользователь должен сменить его при следующем входе.",
        duration: 10000,
      });

      setUserToReset(null);

      await queryClient.invalidateQueries({
        queryKey: ["admin-users"],
      });

      await queryClient.invalidateQueries({
        queryKey: ["admin-user-audit-history", userId],
      });
    },

    onError: (error) => {
      toast.error("Не удалось сбросить пароль.", {
        description: getErrorMessage(error),
      });
    },
  });

  if (!isInitialized || !user || !canAccess) {
    return null;
  }

  function applyFilters(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setSearch(searchInput.trim());
    setPage(0);
  }

  function clearFilters() {
    setSearchInput("");
    setSearch("");
    setRole("");
    setStatus("");
    setBlocked("");
    setFilterMsuId("");
    setFilterOrganizationId("");
    setPasswordResetRequestsOnly(false);
    setPage(0);
  }

  const organizationsForRoleChange = (organizationsQuery.data?.content ?? []).filter((organization) => {
    const normalizedSearch = organizationSearch.trim().toLocaleLowerCase("ru-RU");
    return !normalizedSearch
      || organization.name.toLocaleLowerCase("ru-RU").includes(normalizedSearch)
      || organization.msuName.toLocaleLowerCase("ru-RU").includes(normalizedSearch);
  });

  const users = usersQuery.data?.content ?? [];
  const totalPages = usersQuery.data?.totalPages ?? 0;
  const totalElements = usersQuery.data?.totalElements ?? 0;
  const duplicateGroups = duplicateGroupsQuery.data?.content ?? [];
  const duplicateTotalGroups = duplicateGroupsQuery.data?.totalElements ?? 0;
  const duplicateTotalPages = duplicateGroupsQuery.data?.totalPages ?? 0;

  return (
    <main className="min-w-0 bg-[#F8F9FA] p-4 text-slate-900 sm:p-8">
      <div className="mx-auto max-w-7xl space-y-6">
        <DashboardPageHeader
          title="Пользователи"
          description="Просмотр учётных записей и управление доступом пользователей в пределах вашей организационной области."
          action={
            <button
              type="button"
              onClick={() => void (viewMode === "duplicates" ? duplicateGroupsQuery.refetch() : usersQuery.refetch())}
              disabled={viewMode === "duplicates" ? duplicateGroupsQuery.isFetching : usersQuery.isFetching}
              className={secondaryButton}
            >
              <RefreshCw
                size={16}
                className={(viewMode === "duplicates" ? duplicateGroupsQuery.isFetching : usersQuery.isFetching) ? "animate-spin" : ""}
              />
              Обновить
            </button>
          }
        />

        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#E8F0F5] text-[#457B9D]">
              <Users size={21} />
            </div>

            <div>
              <h2 className="font-semibold text-[#1D3557]">
                Реестр пользователей
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-300">
                {viewMode === "duplicates" ? `Групп совпадений: ${duplicateTotalGroups}` : `Всего найдено: ${totalElements}`}
              </p>
            </div>
            {user.role === "REGION_ADMIN" && (
              <div className="flex gap-2">
                <button type="button" onClick={() => setViewMode("users")} className={viewMode === "users" ? primaryButton : secondaryButton}>Все пользователи</button>
                <button type="button" onClick={() => setViewMode("duplicates")} className={viewMode === "duplicates" ? primaryButton : secondaryButton}>Поиск дубликатов</button>
              </div>
            )}
          </div>
          </div>

          <form
            onSubmit={applyFilters}
            className={`grid gap-3 border-b border-slate-100 pb-5 md:grid-cols-2 xl:grid-cols-4 ${viewMode === "duplicates" ? "hidden" : ""}`}
          >
            <div className="flex gap-2 xl:col-span-1">
              <input
                type="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="ФИО или email"
                className={inputClass}
              />

              <button
                type="submit"
                aria-label="Найти пользователя"
                className="inline-flex shrink-0 items-center justify-center rounded-lg bg-[#1D3557] px-3 text-white hover:bg-[#27476f]"
              >
                <Search size={18} />
              </button>
            </div>

            {user.role === "REGION_ADMIN" && (
              <>
                <select
                  value={filterMsuId}
                  onChange={(event) => {
                    setFilterMsuId(event.target.value);
                    setFilterOrganizationId("");
                    setPage(0);
                  }}
                  className={inputClass}
                >
                  <option value="">Все МСУ региона</option>
                  {(msusQuery.data ?? []).map((msu) => (
                    <option key={msu.id} value={msu.id}>
                      {msu.name}
                    </option>
                  ))}
                </select>

                <select
                  value={filterOrganizationId}
                  onChange={(event) => {
                    setFilterOrganizationId(event.target.value);
                    setPage(0);
                  }}
                  disabled={!filterMsuId || organizationsQuery.isPending}
                  className={inputClass}
                >
                  <option value="">
                    {filterMsuId ? "Все ОО выбранного МСУ" : "Сначала выберите МСУ"}
                  </option>
                  {(organizationsQuery.data?.content ?? [])
                    .filter((organization) => organization.msuId === Number(filterMsuId))
                    .map((organization) => (
                      <option key={organization.id} value={organization.id}>
                        {organization.name}
                      </option>
                    ))}
                </select>
              </>
            )}

            <select
              value={role}
              onChange={(event) => {
                setRole(event.target.value);
                setPage(0);
              }}
              className={inputClass}
            >
              <option value="">Все роли</option>
              {availableRoles.map((item) => (
                <option key={item} value={item}>
                  {roleLabel(item)}
                </option>
              ))}
            </select>

            <select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(0);
              }}
              className={inputClass}
            >
              <option value="">Все статусы</option>
              <option value="PENDING">Ожидает подтверждения</option>
              <option value="ACCEPTED">Подтверждён</option>
              <option value="REJECTED">Отклонён</option>
            </select>

            <select
              value={blocked}
              onChange={(event) => {
                setBlocked(event.target.value);
                setPage(0);
              }}
              className={inputClass}
            >
              <option value="">Любой статус блокировки</option>
              <option value="false">Не заблокирован</option>
              <option value="true">Заблокирован</option>
            </select>

            <label className="flex items-center gap-2 text-sm font-medium text-slate-700 md:col-span-2 xl:col-span-4">
              <input
                type="checkbox"
                checked={passwordResetRequestsOnly}
                onChange={(event) => {
                  setPasswordResetRequestsOnly(event.target.checked);
                  setPage(0);
                }}
                className="size-4 rounded border-slate-300 text-[#1D3557] focus:ring-[#457B9D]"
              />
              Заявки на сброс пароля
            </label>

            <div className="flex justify-end md:col-span-2 xl:col-span-4">
              <button
                type="button"
                onClick={clearFilters}
                className="text-sm font-medium text-slate-500 underline decoration-slate-300 underline-offset-4 hover:text-slate-800"
              >
                Сбросить фильтры
              </button>
            </div>
          </form>

          {viewMode === "duplicates" ? (
            <div className="space-y-5">
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  setDuplicateSearch(duplicateSearchInput.trim());
                  setDuplicatePage(0);
                }}
                className="grid gap-3 border-b border-slate-100 pb-5 md:grid-cols-2 xl:grid-cols-4"
              >
                <div className="flex gap-2">
                  <input
                    type="search"
                    value={duplicateSearchInput}
                    onChange={(event) => setDuplicateSearchInput(event.target.value)}
                    placeholder="ФИО или email"
                    className={inputClass}
                  />
                  <button
                    type="submit"
                    aria-label="Найти дубликаты"
                    className="inline-flex shrink-0 items-center justify-center rounded-lg bg-[#1D3557] px-3 text-white hover:bg-[#27476f]"
                  >
                    <Search size={18} />
                  </button>
                </div>

                <select
                  value={duplicateMsuId}
                  onChange={(event) => {
                    setDuplicateMsuId(event.target.value);
                    setDuplicateOrganizationId("");
                    setDuplicatePage(0);
                  }}
                  className={inputClass}
                >
                  <option value="">Все МСУ региона</option>
                  {(msusQuery.data ?? []).map((msu) => (
                    <option key={msu.id} value={msu.id}>{msu.name}</option>
                  ))}
                </select>

                <select
                  value={duplicateOrganizationId}
                  onChange={(event) => {
                    setDuplicateOrganizationId(event.target.value);
                    setDuplicatePage(0);
                  }}
                  disabled={organizationsQuery.isPending}
                  className={inputClass}
                >
                  <option value="">Все ОО региона</option>
                  {(organizationsQuery.data?.content ?? [])
                    .filter((organization) =>
                      !duplicateMsuId || organization.msuId === Number(duplicateMsuId)
                    )
                    .map((organization) => (
                      <option key={organization.id} value={organization.id}>{organization.name}</option>
                    ))}
                </select>

                <select
                  value={duplicateRole}
                  onChange={(event) => {
                    setDuplicateRole(event.target.value);
                    setDuplicatePage(0);
                  }}
                  className={inputClass}
                >
                  <option value="">Все роли</option>
                  {availableRoles.map((item) => (
                    <option key={item} value={item}>{roleLabel(item)}</option>
                  ))}
                </select>

                <div className="flex justify-end md:col-span-2 xl:col-span-4">
                  <button
                    type="button"
                    onClick={() => {
                      setDuplicateSearchInput("");
                      setDuplicateSearch("");
                      setDuplicateRole("");
                      setDuplicateMsuId("");
                      setDuplicateOrganizationId("");
                      setDuplicatePage(0);
                    }}
                    className="text-sm font-medium text-slate-500 underline decoration-slate-300 underline-offset-4 hover:text-slate-800"
                  >
                    Сбросить фильтры
                  </button>
                </div>
              </form>

              {duplicateGroupsQuery.isPending ? (
                <div className="flex min-h-64 items-center justify-center gap-2 text-sm text-slate-500">
                  <LoaderCircle size={19} className="animate-spin" /> Проверяем совпадения...
                </div>
              ) : duplicateGroupsQuery.isError ? (
                <div className="py-12 text-center">
                  <p role="alert" className="text-sm text-red-700">Не удалось выполнить поиск дубликатов: {getErrorMessage(duplicateGroupsQuery.error)}</p>
                  <button type="button" onClick={() => void duplicateGroupsQuery.refetch()} className={`${secondaryButton} mt-4`}>Повторить</button>
                </div>
              ) : duplicateGroups.length === 0 ? (
                <div className="py-16 text-center">
                  <Users className="mx-auto size-10 text-slate-300" />
                  <p className="mt-3 font-medium text-[#1D3557]">Совпадений не найдено</p>
                  <p className="mt-1 text-sm text-slate-500">По выбранным фильтрам группы потенциальных дубликатов не найдены.</p>
                </div>
              ) : (
                <>
                  <div className="space-y-4">
                    <p className="text-sm text-slate-500">Найдено групп с совпадающим ФИО: {duplicateTotalGroups}. Совпадение по ФИО и дате рождения отмечено как более вероятное; совпадения только по ФИО требуют ручной проверки.</p>
                    {duplicateGroups.map((group) => (
                  <article key={group.name} className="rounded-xl border border-slate-200 p-4">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-semibold text-[#1D3557]">{group.users[0].lastName} {group.users[0].firstName} {group.users[0].middleName ?? ""}</h3>
                      <span className={group.highConfidence ? "rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800" : "rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700"}>
                        {group.highConfidence ? "ФИО и дата рождения совпадают" : "Совпадает только ФИО"}
                      </span>
                    </div>
                    <div className="grid gap-3 md:grid-cols-2">
                      {group.users.map((candidate) => (
                        <div key={candidate.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                          <p className="text-sm font-medium text-slate-900">{candidate.email}</p>
                          <p className="mt-1 text-sm text-slate-600">Дата рождения: {candidate.birthDate ? formatDate(candidate.birthDate) : "Не указана"}</p>
                          <p className="mt-1 text-sm text-slate-600">Роль: {roleLabel(candidate.role)}</p>
                          <p className="mt-1 text-sm text-slate-600">МСУ: {candidate.msuName ?? "Не указано"}</p>
                          <p className="mt-1 text-sm text-slate-600">ОО: {candidate.educationalOrganizationName ?? "Не указана"}</p>
                          <p className="mt-1 text-sm text-slate-600">Статус: {statusLabel(candidate.accountStatus)}{candidate.isBlock ? " · Заблокирован" : ""}</p>
                          <button type="button" onClick={() => setSelectedUser(candidate)} className="mt-3 text-sm font-semibold text-[#457B9D] hover:underline">Открыть профиль</button>
                        </div>
                      ))}
                    </div>
                  </article>
                    ))}
                  </div>

                  <div className="flex flex-col gap-4 border-t border-slate-200 pt-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
                      <label htmlFor="duplicate-page-size">Групп на странице:</label>
                      <select
                        id="duplicate-page-size"
                        value={duplicatePageSize}
                        onChange={(event) => {
                          setDuplicatePageSize(Number(event.target.value));
                          setDuplicatePage(0);
                        }}
                        className="rounded-lg border border-slate-300 bg-white px-2 py-2"
                      >
                        <option value={10}>10</option>
                        <option value={20}>20</option>
                        <option value={50}>50</option>
                      </select>
                      <span>Всего групп: {duplicateTotalGroups}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setDuplicatePage((current) => Math.max(0, current - 1))}
                        disabled={duplicatePage === 0 || duplicateGroupsQuery.isFetching}
                        className={secondaryButton}
                      >
                        <ChevronLeft size={16} />
                        Назад
                      </button>
                      <span className="min-w-24 text-center text-sm text-slate-600">
                        Страница {duplicateTotalPages === 0 ? 0 : duplicatePage + 1} из {duplicateTotalPages}
                      </span>
                      <button
                        type="button"
                        onClick={() => setDuplicatePage((current) => Math.min(duplicateTotalPages - 1, current + 1))}
                        disabled={duplicatePage >= duplicateTotalPages - 1 || duplicateTotalPages === 0 || duplicateGroupsQuery.isFetching}
                        className={secondaryButton}
                      >
                        Далее
                        <ChevronRight size={16} />
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          ) : (
          usersQuery.isPending ? (
            <div className="flex min-h-64 items-center justify-center gap-2 text-sm text-slate-500">
              <LoaderCircle size={19} className="animate-spin" />
              Загружаем пользователей...
            </div>
          ) : usersQuery.isError ? (
            <div className="py-12 text-center">
              <p role="alert" className="text-sm text-red-700 dark:text-red-200">
                Не удалось загрузить пользователей:{" "}
                {getErrorMessage(usersQuery.error)}
              </p>

              <button
                type="button"
                onClick={() => void usersQuery.refetch()}
                className={`${secondaryButton} mt-4`}
              >
                Повторить
              </button>
            </div>
          ) : users.length === 0 ? (
            <div className="py-16 text-center">
              <Users className="mx-auto size-10 text-slate-300" />
              <p className="mt-3 font-medium text-[#1D3557]">
                {passwordResetRequestsOnly ? "Заявок на сброс пароля нет" : "Пользователи не найдены"}
              </p>
              <p className="mt-1 text-sm text-slate-500">
                {passwordResetRequestsOnly ? "Новых заявок для обработки нет." : "Измените параметры поиска или фильтры."}
              </p>
            </div>
          ) : (
            <>
              <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {users.map((item) => (
                  <article
                    key={item.id}
                    className={`relative flex min-w-0 flex-col rounded-xl border p-4 transition hover:shadow-sm ${
                      item.isBlock
                        ? "border-[#d5d9de] bg-[#f3f5f7] shadow-sm before:absolute before:bottom-4 before:left-0 before:top-4 before:w-1 before:rounded-r-full before:bg-[#87919c] dark:border-slate-600 dark:bg-slate-800 dark:before:bg-slate-400"
                        : item.hasPasswordResetRequest
                          ? "border-[#e4d9c6] bg-[#faf8f3] shadow-sm before:absolute before:bottom-4 before:left-0 before:top-4 before:w-1 before:rounded-r-full before:bg-[#b49a70] dark:border-amber-800/60 dark:bg-amber-950/25 dark:before:bg-amber-500"
                          : "border-slate-200 hover:border-[#457B9D]/50"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="wrap-break-word font-semibold text-[#1D3557] dark:text-slate-100">
                          {item.lastName} {item.firstName}{" "}
                          {item.middleName ?? ""}
                        </h3>

                        {item.hasPasswordResetRequest && (
                          <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#f1eadf] px-2.5 py-1 text-xs font-semibold text-[#765f3d] ring-1 ring-inset ring-[#dfd0b8] dark:bg-amber-900/40 dark:text-amber-200 dark:ring-amber-700/60">
                            <KeyRound size={12} />
                            Ожидает сброса пароля
                          </span>
                        )}

                        <p className="mt-1 break-all text-sm text-slate-500 dark:text-slate-400">
                          {item.email}
                        </p>
                      </div>

                      <div className="relative shrink-0" ref={openActionsUserId === item.id ? actionsMenuRef : null}>
                        <button
                          type="button"
                          aria-label={`Действия для пользователя ${item.lastName} ${item.firstName}`}
                          aria-haspopup="menu"
                          aria-expanded={openActionsUserId === item.id}
                          onClick={() => setOpenActionsUserId((current) => current === item.id ? null : item.id)}
                          className="inline-flex size-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-[#1D3557] focus:outline-none focus:ring-2 focus:ring-[#457B9D]/30"
                        >
                          <MoreVertical size={19} />
                        </button>

                        {openActionsUserId === item.id && (
                          <div role="menu" className="absolute right-0 top-full z-30 mt-2 w-56 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl">
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => { setOpenActionsUserId(null); setSelectedUser(item); }}
                              className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                            >
                              <Eye size={16} /> Профиль
                            </button>

                            {user.role === "REGION_ADMIN" && (
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setOpenActionsUserId(null);
                                  setUserToChangeRole(item);
                                  setNewRole(item.role === "MENTEE" ? "MENTOR" : "MENTEE");
                                  setSelectedMsuId("");
                                  setSelectedOrganizationId("");
                                  setOrganizationSearch("");
                                  setShowOrganizationOptions(false);
                                }}
                                className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                              >
                                <ShieldCheck size={16} /> Изменить роль
                              </button>
                            )}

                            {item.accountStatus === "ACCEPTED" &&
                              ((user.role === "OO_ADMIN" && item.role === "MENTEE") ||
                                (user.role === "MSU_ADMIN" && (item.role === "OO_ADMIN" || item.role === "MENTOR")) ||
                                (user.role === "REGION_ADMIN" && ["REGION_ADMIN", "MSU_ADMIN", "OO_ADMIN", "MENTOR", "MENTEE"].includes(item.role))) && (
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => { setOpenActionsUserId(null); setUserToReset(item); }}
                                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                                >
                                  <KeyRound size={16} /> Сбросить пароль
                                </button>
                              )}

                            {item.accountStatus === "ACCEPTED" && (
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => { setOpenActionsUserId(null); setUserToChangeBlockStatus(item); }}
                                className={`flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition hover:bg-slate-50 ${item.isBlock ? "text-emerald-700" : "text-slate-700"}`}
                              >
                                {item.isBlock ? <Unlock size={16} /> : <Lock size={16} />}
                                {item.isBlock ? "Разблокировать" : "Заблокировать"}
                              </button>
                            )}

                            {user.role === "REGION_ADMIN" && (
                              <>
                                <div className="my-1 border-t border-slate-100" />
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => { setOpenActionsUserId(null); setUserToDelete(item); }}
                                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-red-700 transition hover:bg-red-50"
                                >
                                  <Trash2 size={16} /> Удалить учётную запись
                                </button>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      <span className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-700">
                        {roleLabel(item.role)}
                      </span>

                      <span
                        className={`rounded-lg px-2.5 py-1.5 text-xs font-medium ${statusClass(item.accountStatus)}`}
                      >
                        {statusLabel(item.accountStatus)}
                      </span>

                      <span
                        className={`rounded-lg px-2.5 py-1.5 text-xs font-medium ${
                          item.isBlock
                            ? "bg-[#e7eaee] text-[#59636e] dark:bg-slate-800 dark:text-slate-300"
                            : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                        }`}
                      >
                        {item.isBlock ? "Заблокирован" : "Активен"}
                      </span>
                    </div>

                    <div className="mt-4 flex-1 space-y-2 text-sm text-slate-600">
                      {item.msuName && (
                        <p className="flex items-start gap-2">
                          <Building2
                            size={16}
                            className="mt-0.5 shrink-0 text-slate-400"
                          />
                          <span>{item.msuName}</span>
                        </p>
                      )}

                      {item.educationalOrganizationName && (
                        <p className="flex items-start gap-2">
                          <Building2
                            size={16}
                            className="mt-0.5 shrink-0 text-slate-400"
                          />
                          <span>{item.educationalOrganizationName}</span>
                        </p>
                      )}
                    </div>

                    <div className="mt-5 border-t border-slate-100 pt-4" />
                  </article>
                ))}
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5 text-sm text-slate-600">
                <span>
                  Показано {users.length} из {totalElements}
                </span>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    className={secondaryButton}
                    disabled={page <= 0 || usersQuery.isFetching}
                    onClick={() =>
                      setPage((current) => Math.max(0, current - 1))
                    }
                  >
                    <ChevronLeft size={16} />
                    Назад
                  </button>

                  <span className="whitespace-nowrap">
                    {page + 1} из {Math.max(1, totalPages)}
                  </span>

                  <button
                    type="button"
                    className={secondaryButton}
                    disabled={page >= totalPages - 1 || usersQuery.isFetching}
                    onClick={() => setPage((current) => current + 1)}
                  >
                    Вперёд
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            </>
          )
          )}
        </section>
      </div>

      {/* Модальное окно подробного профиля */}
      {selectedUser && (
        <div
          className="fixed inset-0 z-70 flex items-center justify-center bg-slate-950/50 p-3 sm:p-6"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setSelectedUser(null);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="user-profile-title"
            className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl"
          >
            <div className="flex items-start justify-between border-b border-slate-200 p-5 sm:p-6">
              <div>
                <h2
                  id="user-profile-title"
                  className="text-lg font-semibold text-[#1D3557] dark:text-slate-100"
                >
                  Профиль пользователя
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Подробная информация и данные анкеты.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                aria-label="Закрыть профиль"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={20} />
              </button>
            </div>

            <div className="overflow-y-auto p-5 sm:p-6">
              {profileQuery.isPending ? (
                <div className="flex min-h-48 items-center justify-center gap-2 text-sm text-slate-500">
                  <LoaderCircle size={19} className="animate-spin" />
                  Загружаем профиль...
                </div>
              ) : profileQuery.isError ? (
                <div className="py-10 text-center">
                  <p className="text-sm text-red-700">
                    Не удалось загрузить профиль:{" "}
                    {getErrorMessage(profileQuery.error)}
                  </p>

                  <button
                    type="button"
                    onClick={() => void profileQuery.refetch()}
                    className={`${secondaryButton} mt-4`}
                  >
                    Повторить
                  </button>
                </div>
              ) : profileQuery.data ? (
                <UserProfileContent
                  profile={profileQuery.data}
                  showMentorParticipation={user.role === "REGION_ADMIN"}
                  mentorships={mentorshipsQuery.data ?? []}
                  mentorshipsLoading={mentorshipsQuery.isPending}
                  mentorshipsError={mentorshipsQuery.isError}
                  onRetryMentorships={() => void mentorshipsQuery.refetch()}
                  auditHistory={auditHistoryQuery.data ?? []}
                  auditHistoryLoading={auditHistoryQuery.isPending}
                  auditHistoryError={auditHistoryQuery.isError}
                  onRetryAuditHistory={() => void auditHistoryQuery.refetch()}
                />
              ) : null}
            </div>

            <div className="flex justify-end border-t border-slate-200 p-4">
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                className={secondaryButton}
              >
                Закрыть
              </button>
            </div>
          </section>
        </div>
      )}

      {/* Подтверждение сброса пароля */}
      {userToReset && (
        <div
          className="fixed inset-0 z-80 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              !resetPasswordMutation.isPending
            ) {
              setUserToReset(null);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="reset-password-title"
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-600 dark:bg-slate-800 sm:p-6"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex size-11 items-center justify-center rounded-xl bg-amber-50 text-amber-700 dark:bg-amber-900/50 dark:text-amber-200">
                <KeyRound size={21} />
              </div>

              <button
                type="button"
                disabled={resetPasswordMutation.isPending}
                onClick={() => setUserToReset(null)}
                aria-label="Закрыть окно"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50 dark:text-slate-400 dark:hover:bg-slate-700"
              >
                <X size={19} />
              </button>
            </div>

            <h2
              id="reset-password-title"
              className="mt-4 text-lg font-semibold text-[#1D3557] dark:text-slate-100"
            >
              Сбросить пароль?
            </h2>

            <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
              Для пользователя{" "}
              <strong>
                {userToReset.lastName} {userToReset.firstName}
              </strong>{" "}
              будет установлен временный пароль.
            </p>

            <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm leading-6 text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/60 dark:text-amber-100">
              <p>
                Временный пароль: <strong>Password123!</strong>
              </p>
              <p className="mt-1">
                Все предыдущие refresh-токены будут отозваны. При следующем
                входе пользователь обязан установить новый пароль.
              </p>
            </div>

            {resetPasswordMutation.isError && (
              <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/70 dark:bg-red-950/50 dark:text-red-200">
                {getErrorMessage(resetPasswordMutation.error)}
              </p>
            )}

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                disabled={resetPasswordMutation.isPending}
                onClick={() => setUserToReset(null)}
                className={secondaryButton}
              >
                Отмена
              </button>

              <button
                type="button"
                disabled={resetPasswordMutation.isPending}
                onClick={() => resetPasswordMutation.mutate(userToReset.id)}
                className={primaryButton}
              >
                {resetPasswordMutation.isPending ? (
                  <LoaderCircle size={17} className="animate-spin" />
                ) : (
                  <KeyRound size={17} />
                )}
                Подтвердить сброс
              </button>
            </div>
          </section>
        </div>
      )}

      {/* Изменение роли пользователя региональным администратором */}
      {userToChangeRole && user.role === "REGION_ADMIN" && (
        <div
          className="fixed inset-0 z-80 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !changeRoleMutation.isPending) {
              setUserToChangeRole(null);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="change-user-role-title"
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-600 dark:bg-slate-800 sm:p-6"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="change-user-role-title" className="text-lg font-semibold text-[#1D3557]">
                  Изменение роли пользователя
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {userToChangeRole.lastName} {userToChangeRole.firstName} {userToChangeRole.middleName ?? ""}
                </p>
              </div>
              <button
                type="button"
                disabled={changeRoleMutation.isPending}
                onClick={() => setUserToChangeRole(null)}
                aria-label="Закрыть окно"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50 dark:text-slate-400 dark:hover:bg-slate-700"
              >
                <X size={19} />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                Новая роль
                <select
                  value={newRole}
                  onChange={(event) => {
                    setNewRole(event.target.value as AdminUserRole);
                    setSelectedMsuId("");
                    setSelectedOrganizationId("");
                    setOrganizationSearch("");
                    setShowOrganizationOptions(false);
                  }}
                  className={`${inputClass} mt-1.5`}
                  disabled={changeRoleMutation.isPending}
                >
                  {(["REGION_ADMIN", "MSU_ADMIN", "OO_ADMIN", "MENTOR", "MENTEE"] as AdminUserRole[])
                    .filter((candidate) => candidate !== userToChangeRole.role)
                    .map((candidate) => (
                      <option key={candidate} value={candidate}>{roleLabel(candidate)}</option>
                    ))}
                </select>
              </label>

              {newRole === "MSU_ADMIN" && (
                <label className="block text-sm font-medium text-slate-700">
                  Муниципальное управление
                  <select
                    value={selectedMsuId}
                    onChange={(event) => setSelectedMsuId(event.target.value)}
                    className={`${inputClass} mt-1.5`}
                    disabled={msusQuery.isPending || changeRoleMutation.isPending}
                  >
                    <option value="">Выберите МСУ</option>
                    {(msusQuery.data ?? []).map((msu) => (
                      <option key={msu.id} value={msu.id}>{msu.name}</option>
                    ))}
                  </select>
                </label>
              )}

              {(newRole === "OO_ADMIN" || newRole === "MENTOR" || newRole === "MENTEE") && (
                <div className="space-y-2">
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                    Образовательная организация
                    <div className="relative mt-1.5">
                      <input
                        type="search"
                        role="combobox"
                        aria-autocomplete="list"
                        aria-expanded={showOrganizationOptions}
                        aria-controls="role-change-organizations-list"
                        value={organizationSearch}
                        onFocus={() => setShowOrganizationOptions(true)}
                        onBlur={() => setShowOrganizationOptions(false)}
                        onChange={(event) => {
                          setOrganizationSearch(event.target.value);
                          setSelectedOrganizationId("");
                          setShowOrganizationOptions(true);
                        }}
                        placeholder={
                          organizationsQuery.isPending
                            ? "Загружаем список ОО..."
                            : "Начните вводить название ОО"
                        }
                        className={inputClass}
                        disabled={organizationsQuery.isPending || changeRoleMutation.isPending}
                      />
                      {showOrganizationOptions && !organizationsQuery.isPending && (
                        <div
                          id="role-change-organizations-list"
                          role="listbox"
                          className="absolute z-30 mt-1 max-h-60 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg dark:border-slate-600 dark:bg-slate-800"
                        >
                          {organizationsForRoleChange.length ? (
                            organizationsForRoleChange.slice(0, 100).map((organization) => (
                              <button
                                key={organization.id}
                                type="button"
                                role="option"
                                aria-selected={selectedOrganizationId === String(organization.id)}
                                onMouseDown={(event) => event.preventDefault()}
                                onClick={() => {
                                  setSelectedOrganizationId(String(organization.id));
                                  setOrganizationSearch(organization.name);
                                  setShowOrganizationOptions(false);
                                }}
                                className="block w-full px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-100 focus:bg-slate-100 focus:outline-none dark:text-slate-100 dark:hover:bg-slate-700 dark:focus:bg-slate-700"
                              >
                                <span className="block font-medium">{organization.name}</span>
                                <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                                  {organization.msuName}
                                </span>
                              </button>
                            ))
                          ) : (
                            <p className="px-3 py-2 text-sm text-slate-500">
                              По заданному запросу ОО не найдены.
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                    <span className="mt-1 block text-xs font-normal text-slate-500">
                      {organizationsQuery.isPending
                        ? "Загружаем организации..."
                        : `Найдено организаций: ${organizationsForRoleChange.length}`}
                      {organizationsForRoleChange.length > 100
                        ? " (показаны первые 100; уточните поиск)"
                        : ""}
                    </span>
                  </label>
                  {selectedOrganizationId && (
                    <p className="text-xs text-emerald-700 dark:text-emerald-400">
                      Выбрана организация: {organizationSearch}
                    </p>
                  )}
                </div>
              )}

              {((newRole === "MSU_ADMIN" && msusQuery.isError)
                || ((newRole === "OO_ADMIN" || newRole === "MENTOR" || newRole === "MENTEE") && organizationsQuery.isError)) && (
                <p role="alert" className="text-sm text-red-700">
                  Не удалось загрузить список организаций. Закройте окно и повторите попытку.
                </p>
              )}

              <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm leading-5 text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/60 dark:text-amber-100">
                Смена роли будет запрещена, если у пользователя есть ожидающая или действующая наставническая пара.
                После изменения роли его текущие сессии будут завершены.
              </p>

              {changeRoleMutation.isError && (
                <p role="alert" className="text-sm text-red-700">
                  {getErrorMessage(changeRoleMutation.error)}
                </p>
              )}
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                disabled={changeRoleMutation.isPending}
                onClick={() => setUserToChangeRole(null)}
                className={secondaryButton}
              >
                Отмена
              </button>
              <button
                type="button"
                disabled={
                  changeRoleMutation.isPending ||
                  (newRole === "MSU_ADMIN" && !selectedMsuId) ||
                  ((newRole === "OO_ADMIN" || newRole === "MENTOR" || newRole === "MENTEE") && !selectedOrganizationId) ||
                  (newRole === "MSU_ADMIN" && msusQuery.isError) ||
                  ((newRole === "OO_ADMIN" || newRole === "MENTOR" || newRole === "MENTEE") && organizationsQuery.isError)
                }
                onClick={() => changeRoleMutation.mutate({
                  userId: userToChangeRole.id,
                  role: newRole,
                  msuId: newRole === "MSU_ADMIN" ? Number(selectedMsuId) : undefined,
                  educationalOrganizationId: newRole === "OO_ADMIN" || newRole === "MENTOR" || newRole === "MENTEE" ? Number(selectedOrganizationId) : undefined,
                })}
                className={primaryButton}
              >
                {changeRoleMutation.isPending && <LoaderCircle size={17} className="animate-spin" />}
                Сохранить роль
              </button>
            </div>
          </section>
        </div>
      )}

      {/* Подтверждение физического удаления учётной записи */}
      {userToDelete && user.role === "REGION_ADMIN" && (
        <div
          className="fixed inset-0 z-80 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !deleteUserMutation.isPending) {
              setUserToDelete(null);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-user-title"
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-600 dark:bg-slate-800 sm:p-6"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex size-11 items-center justify-center rounded-xl bg-red-50 text-red-700">
                <Trash2 size={21} />
              </div>
              <button
                type="button"
                disabled={deleteUserMutation.isPending}
                onClick={() => setUserToDelete(null)}
                aria-label="Закрыть окно"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50 dark:text-slate-400 dark:hover:bg-slate-700"
              >
                <X size={19} />
              </button>
            </div>

            <h2 id="delete-user-title" className="mt-4 text-lg font-semibold text-red-700">
              Удалить учётную запись?
            </h2>

            <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
              Будет физически удалена учётная запись:
            </p>
            <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="font-semibold text-slate-900">
                {userToDelete.lastName} {userToDelete.firstName} {userToDelete.middleName ?? ""}
              </p>
              <p className="mt-1 break-all text-sm text-slate-600">{userToDelete.email}</p>
            </div>

            <p className="mt-3 text-sm leading-6 text-red-700">
              {userToDelete.role === "MENTOR" ? (
                <>
                  Вместе с учётной записью будут удалены все наставнические пары
                  этого наставника независимо от их статуса, связанные ИПН,
                  согласования, задачи и история программ. Учётные записи
                  наставляемых сохранятся, но станут свободными. Операция необратима.
                </>
              ) : userToDelete.role === "MENTEE" ? (
                <>
                  Вместе с учётной записью будут удалены наставнические пары
                  этого наставляемого, связанные ИПН и история программ.
                  Наставник освободит место для нового наставляемого. Операция необратима.
                </>
              ) : (
                <>
                  Если с пользователем связаны данные, которые нельзя удалить
                  автоматически, сервер запретит удаление. Операция необратима.
                </>
              )}
            </p>

            {deleteUserMutation.isError && (
              <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/70 dark:bg-red-950/50 dark:text-red-200">
                {getErrorMessage(deleteUserMutation.error)}
              </p>
            )}

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                disabled={deleteUserMutation.isPending}
                onClick={() => setUserToDelete(null)}
                className={secondaryButton}
              >
                Отмена
              </button>
              <button
                type="button"
                disabled={deleteUserMutation.isPending}
                onClick={() => deleteUserMutation.mutate(userToDelete.id)}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {deleteUserMutation.isPending ? (
                  <LoaderCircle size={17} className="animate-spin" />
                ) : (
                  <Trash2 size={17} />
                )}
                Удалить безвозвратно
              </button>
            </div>
          </section>
        </div>
      )}

      {/* Подтверждение блокировки или разблокировки */}
      {userToChangeBlockStatus && (
        <div
          className="fixed inset-0 z-80 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              !changeBlockStatusMutation.isPending
            ) {
              setUserToChangeBlockStatus(null);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="change-block-status-title"
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-600 dark:bg-slate-800 sm:p-6"
          >
            <div className="flex items-start justify-between gap-3">
              <div
                className={`flex size-11 items-center justify-center rounded-xl ${
                  userToChangeBlockStatus.isBlock
                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-200"
                    : "bg-red-50 text-red-700 dark:bg-red-900/50 dark:text-red-200"
                }`}
              >
                <Users size={21} />
              </div>

              <button
                type="button"
                disabled={changeBlockStatusMutation.isPending}
                onClick={() => setUserToChangeBlockStatus(null)}
                aria-label="Закрыть окно"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50 dark:text-slate-400 dark:hover:bg-slate-700"
              >
                <X size={19} />
              </button>
            </div>

            <h2
              id="change-block-status-title"
              className="mt-4 text-lg font-semibold text-[#1D3557] dark:text-slate-100"
            >
              {userToChangeBlockStatus.isBlock
                ? "Разблокировать пользователя?"
                : "Заблокировать пользователя?"}
            </h2>

            <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
              Пользователь{" "}
              <strong>
                {userToChangeBlockStatus.lastName}{" "}
                {userToChangeBlockStatus.firstName}
              </strong>
              .
            </p>

            <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
              {userToChangeBlockStatus.isBlock
                ? "Пользователь снова сможет пользоваться системой после разблокировки."
                : "Пользователь потеряет возможность пользоваться системой до разблокировки аккаунта."}
            </p>

            {changeBlockStatusMutation.isError && (
              <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/70 dark:bg-red-950/50 dark:text-red-200">
                {getErrorMessage(changeBlockStatusMutation.error)}
              </p>
            )}

            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                disabled={changeBlockStatusMutation.isPending}
                onClick={() => setUserToChangeBlockStatus(null)}
                className={secondaryButton}
              >
                Отмена
              </button>

              <button
                type="button"
                disabled={changeBlockStatusMutation.isPending}
                onClick={() =>
                  changeBlockStatusMutation.mutate({
                    userId: userToChangeBlockStatus.id,
                    blocked: !userToChangeBlockStatus.isBlock,
                  })
                }
                className={
                  userToChangeBlockStatus.isBlock
                    ? primaryButton
                    : "inline-flex items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                }
              >
                {changeBlockStatusMutation.isPending && (
                  <LoaderCircle size={17} className="animate-spin" />
                )}
                Подтвердить
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}

function UserProfileContent({
  profile,
  showMentorParticipation,
  mentorships,
  mentorshipsLoading,
  mentorshipsError,
  onRetryMentorships,
  auditHistory,
  auditHistoryLoading,
  auditHistoryError,
  onRetryAuditHistory,
}: {
  profile: AdminUserProfile;
  showMentorParticipation: boolean;
  mentorships: AdminUserMentorship[];
  mentorshipsLoading: boolean;
  mentorshipsError: boolean;
  onRetryMentorships: () => void;
  auditHistory: AdminUserAuditLog[];
  auditHistoryLoading: boolean;
  auditHistoryError: boolean;
  onRetryAuditHistory: () => void;
}) {
  function mentorshipStatusLabel(status: AdminUserMentorship["status"]) {
    switch (status) {
      case "PENDING":
        return "Ожидает согласования";
      case "ACCEPTED":
        return "Действует";
      case "REJECTED":
        return "Отклонена";
      case "ENDED":
        return "Завершена";
      case "EXPIRED":
        return "Истёк срок";
    }
  }

  function mentorshipStatusClass(status: AdminUserMentorship["status"]) {
    switch (status) {
      case "PENDING":
        return "bg-amber-50 text-amber-700";
      case "ACCEPTED":
        return "bg-emerald-50 text-emerald-700";
      case "REJECTED":
        return "bg-red-50 text-red-700";
      case "ENDED":
        return "bg-slate-100 text-slate-700";
      case "EXPIRED":
        return "bg-orange-50 text-orange-700";
    }
  }

  function auditActionLabel(action: string) {
    switch (action) {
      case "APPROVED":
        return "Заявка подтверждена";
      case "REJECTED":
        return "Заявка отклонена";
      case "APPROVAL_RESTORED":
        return "Подтверждение восстановлено";
      case "ACCOUNT_BLOCKED":
        return "Аккаунт заблокирован";
      case "ACCOUNT_UNBLOCKED":
        return "Аккаунт разблокирован";
      case "PASSWORD_RESET":
        return "Пароль сброшен";
      case "ROLE_CHANGED":
        return "Роль пользователя изменена";
      default:
        return action;
    }
  }

  function auditActionClass(action: string) {
    switch (action) {
      case "APPROVED":
      case "APPROVAL_RESTORED":
      case "ACCOUNT_UNBLOCKED":
        return "bg-emerald-50 text-emerald-700";

      case "REJECTED":
      case "ACCOUNT_BLOCKED":
        return "bg-red-50 text-red-700";

      case "PASSWORD_RESET":
        return "bg-amber-50 text-amber-700";

      default:
        return "bg-slate-100 text-slate-700";
    }
  }

  function auditAccountStatusLabel(status: AccountStatus | null) {
    if (!status) return "—";

    switch (status) {
      case "PENDING":
        return "Ожидает подтверждения";
      case "ACCEPTED":
        return "Подтверждён";
      case "REJECTED":
        return "Отклонён";
    }
  }

  function auditActorName(record: AdminUserAuditLog) {
    if (!record.actorId) return "Система";

    return [record.actorLastName, record.actorFirstName, record.actorMiddleName]
      .filter(Boolean)
      .join(" ");
  }

  const isMentor = profile.role === "MENTOR";
  const hasMentorshipHistory =
    profile.role === "MENTOR" || profile.role === "MENTEE";

  return (
    <div className="space-y-6">
      <section>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-lg bg-[#E8F0F5] px-2.5 py-1.5 text-xs font-medium text-[#1D3557]">
            {roleLabel(profile.role)}
          </span>

          <span
            className={`rounded-lg px-2.5 py-1.5 text-xs font-medium ${statusClass(profile.accountStatus)}`}
          >
            {statusLabel(profile.accountStatus)}
          </span>

          <span
            className={`rounded-lg px-2.5 py-1.5 text-xs font-medium ${
              profile.isBlock
                ? "bg-red-50 text-red-700"
                : "bg-emerald-50 text-emerald-700"
            }`}
          >
            {profile.isBlock ? "Заблокирован" : "Активен"}
          </span>
        </div>

        <h3 className="mt-4 text-xl font-semibold text-[#1D3557]">
          {profile.lastName} {profile.firstName} {profile.middleName ?? ""}
        </h3>
      </section>

      <section>
        <h3 className="mb-3 font-semibold text-[#1D3557]">
          Основная информация
        </h3>

        <div className="grid gap-4 rounded-xl border border-slate-200 p-4 sm:grid-cols-2">
          <ProfileItem
            icon={<Mail size={16} />}
            label="Email"
            value={profile.email}
          />

          <ProfileItem
            icon={<CalendarDays size={16} />}
            label="Дата рождения"
            value={formatDate(profile.birthDate)}
          />

          <ProfileItem
            icon={<Building2 size={16} />}
            label="Регион"
            value={profile.regionName}
          />

          <ProfileItem
            icon={<Building2 size={16} />}
            label="Муниципальное управление"
            value={profile.msuName}
          />

          <ProfileItem
            icon={<Building2 size={16} />}
            label="Образовательная организация"
            value={profile.educationalOrganizationName}
          />

          <ProfileItem
            icon={<ShieldCheck size={16} />}
            label="Дата регистрации"
            value={formatDate(profile.createdAt)}
          />

          {isMentor && showMentorParticipation && (
            <ProfileItem
              icon={<ShieldCheck size={16} />}
              label={
                profile.currentAcademicYearName
                  ? `Участие в учебном году ${profile.currentAcademicYearName}`
                  : "Участие в текущем учебном году"
              }
              value={
                profile.currentAcademicYearName
                  ? profile.currentYearMentorParticipation
                    ? "Подтверждено"
                    : "Не подтверждено"
                  : "Действующий учебный год не найден"
              }
            />
          )}
        </div>
      </section>

      {hasMentorshipHistory && (
        <section>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-semibold text-[#1D3557]">
                История наставничества
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                {isMentor
                  ? "Наставляемые пользователя по учебным годам."
                  : "Наставники пользователя по учебным годам."}
              </p>
            </div>

            <span className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-600">
              Всего связей: {mentorships.length}
            </span>
          </div>

          {mentorshipsLoading ? (
            <div className="flex min-h-24 items-center justify-center gap-2 rounded-xl border border-slate-200 text-sm text-slate-500">
              <LoaderCircle size={18} className="animate-spin" />
              Загружаем историю наставничества...
            </div>
          ) : mentorshipsError ? (
            <div className="rounded-xl border border-red-200 p-4">
              <p role="alert" className="text-sm text-red-700">
                Не удалось загрузить историю наставничества.
              </p>

              <button
                type="button"
                onClick={onRetryMentorships}
                className={`${secondaryButton} mt-3`}
              >
                Повторить
              </button>
            </div>
          ) : mentorships.length === 0 ? (
            <p className="rounded-xl border border-slate-200 p-4 text-sm text-slate-500">
              У пользователя пока нет связей наставничества.
            </p>
          ) : (
            <div className="space-y-3">
              {mentorships.map((mentorship) => (
                <article
                  key={mentorship.mentorshipId}
                  className="rounded-xl border border-slate-200 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-[#1D3557]">
                        {mentorship.academicYearName}
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        {isMentor ? "Наставляемый" : "Наставник"}
                      </p>

                      <p className="mt-1 wrap-break-word text-sm font-medium text-slate-800">
                        {mentorship.relatedUserLastName}{" "}
                        {mentorship.relatedUserFirstName}{" "}
                        {mentorship.relatedUserMiddleName ?? ""}
                      </p>

                      {mentorship.relatedUserEducationalOrganizationName && (
                        <p className="mt-1 text-xs text-slate-500">
                          {mentorship.relatedUserEducationalOrganizationName}
                        </p>
                      )}
                    </div>

                    <span
                      className={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-medium ${mentorshipStatusClass(mentorship.status)}`}
                    >
                      {mentorshipStatusLabel(mentorship.status)}
                    </span>
                  </div>

                  <div className="mt-4 grid gap-3 border-t border-slate-100 pt-3 sm:grid-cols-3">
                    <div>
                      <p className="text-xs text-slate-500">Дата создания</p>
                      <p className="mt-1 text-sm text-slate-700">
                        {formatDate(mentorship.createdAt)}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-slate-500">
                        Начало наставничества
                      </p>
                      <p className="mt-1 text-sm text-slate-700">
                        {formatDate(mentorship.startedAt)}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-slate-500">
                        Завершение наставничества
                      </p>
                      <p className="mt-1 text-sm text-slate-700">
                        {formatDate(mentorship.endedAt)}
                      </p>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-semibold text-[#1D3557]">История действий</h3>
            <p className="mt-1 text-xs text-slate-500">
              Изменения роли, статуса, блокировки и пароля учётной записи.
            </p>
          </div>

          <span className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-600">
            Записей: {auditHistory.length}
          </span>
        </div>

        {auditHistoryLoading ? (
          <div className="flex min-h-24 items-center justify-center gap-2 rounded-xl border border-slate-200 text-sm text-slate-500">
            <LoaderCircle size={18} className="animate-spin" />
            Загружаем историю действий...
          </div>
        ) : auditHistoryError ? (
          <div className="rounded-xl border border-red-200 p-4">
            <p role="alert" className="text-sm text-red-700">
              Не удалось загрузить историю действий.
            </p>

            <button
              type="button"
              onClick={onRetryAuditHistory}
              className={`${secondaryButton} mt-3`}
            >
              Повторить
            </button>
          </div>
        ) : auditHistory.length === 0 ? (
          <p className="rounded-xl border border-slate-200 p-4 text-sm text-slate-500">
            История действий пока пуста.
          </p>
        ) : (
          <div className="space-y-3">
            {auditHistory.map((record) => (
              <article
                key={record.id}
                className="rounded-xl border border-slate-200 p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span
                      className={`inline-flex rounded-lg px-2.5 py-1.5 text-xs font-medium ${auditActionClass(record.action)}`}
                    >
                      {auditActionLabel(record.action)}
                    </span>

                    <p className="mt-2 text-sm font-medium text-slate-800">
                      {auditActorName(record)}
                    </p>

                    {record.actorRole && (
                      <p className="mt-1 text-xs text-slate-500">
                        {roleLabel(record.actorRole)}
                      </p>
                    )}
                  </div>

                  <p className="shrink-0 text-xs text-slate-500">
                    {formatDate(record.createdAt)}
                  </p>
                </div>

                {(record.oldAccountStatus !== null ||
                  record.oldIsBlocked !== null) && (
                  <div className="mt-3 grid gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2">
                    {record.oldAccountStatus !== null && (
                      <div>
                        <p className="text-xs text-slate-500">
                          Статус учётной записи
                        </p>
                        <p className="mt-1 text-sm text-slate-700">
                          {auditAccountStatusLabel(record.oldAccountStatus)}
                          {" → "}
                          {auditAccountStatusLabel(record.newAccountStatus)}
                        </p>
                      </div>
                    )}

                    {record.oldIsBlocked !== null && (
                      <div>
                        <p className="text-xs text-slate-500">Блокировка</p>
                        <p className="mt-1 text-sm text-slate-700">
                          {record.oldIsBlocked ? "Заблокирован" : "Активен"}
                          {" → "}
                          {record.newIsBlocked ? "Заблокирован" : "Активен"}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {record.comment && (
                  <p className="mt-3 border-t border-slate-100 pt-3 text-sm text-slate-600">
                    {record.comment}
                  </p>
                )}

                <p className="mt-3 text-xs text-slate-400">
                  Источник:{" "}
                  {record.source === "SYSTEM" ? "Система" : "Пользователь"}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>

      <section>
        <h3 className="mb-3 font-semibold text-[#1D3557]">
          Анкета пользователя
        </h3>

        {profile.profileValues.length === 0 ? (
          <p className="rounded-xl border border-slate-200 p-4 text-sm text-slate-500">
            Пользователь пока не заполнил динамические поля анкеты.
          </p>
        ) : (
          <div className="grid gap-4 rounded-xl border border-slate-200 p-4 sm:grid-cols-2">
            {profile.profileValues.map((value) => (
              <div key={value.id} className="min-w-0">
                <p className="text-xs font-medium text-slate-500">
                  {value.profileFieldName}
                </p>

                <p className="mt-1 wrap-break-word whitespace-pre-wrap text-sm font-medium text-slate-800">
                  {getProfileValue(value)}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function ProfileItem({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | null | undefined;
}) {
  return (
    <div className="flex min-w-0 items-start gap-2">
      <span className="mt-0.5 shrink-0 text-slate-400">{icon}</span>

      <div className="min-w-0">
        <p className="text-xs text-slate-500">{label}</p>
        <p className="mt-1 wrap-break-word text-sm font-medium text-slate-800">
          {value || "Не указано"}
        </p>
      </div>
    </div>
  );
}
