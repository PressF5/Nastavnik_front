"use client";

import { useState, type SubmitEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { apiFetch, ApiError } from "@/lib/api-client";
import { useAuthStore } from "@/store/auth-store";
import { useDashboardShell } from "@/components/dashboard/dashboard-shell-context";
import { UserAccountCard } from "@/components/dashboard/user-account-card";
import { UserRequestCard } from "@/components/dashboard/user-request-card";
import { OrganizationHierarchyCard } from "@/components/dashboard/organization-hierarchy-card";
import type { OrganizationContext } from "@/components/dashboard/organization-hierarchy-card";
import { DashboardPageHeader } from "@/components/dashboard/dashboard-page-header";
import { AcademicYearMentorParticipations } from "@/components/dashboard/academic-year-mentor-participations";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

type Msu = {
  id: number;
  name: string;
  regionId: number;
};

type EducationalOrganization = {
  id: number;
  name: string;
  msuId: number;
  msuName: string;
};

type AcademicYear = {
  id: number;
  name: string;
  published: boolean;
  startDate: string;
  endDate: string;
  actualEndDate: string | null;
  status: "PLANNED" | "ACTIVE" | "COMPLETED";
  canEdit: boolean;
};

type AcademicYearRequest = {
  name: string;
  startDate: string;
  endDate: string;
};

type AdminUser = {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  middleName: string | null;
  isBlock: boolean;
  role: string;
  accountStatus: "PENDING" | "ACCEPTED" | "REJECTED";
  educationalOrganizationName: string | null;
  msuName: string | null;
};

type SpringPage<T> = {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
  first: boolean;
  last: boolean;
  empty: boolean;
};

const inputClass =
  "mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#457B9D] focus:ring-2 focus:ring-[#457B9D]/20";

const buttonPrimary =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-[#1D3557] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#27476f] disabled:cursor-not-allowed disabled:opacity-50";

const buttonSecondary =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50";

function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return error.message;
  }

  if (error instanceof Error) {
    return error.message;
  }

  return "Произошла непредвиденная ошибка.";
}

function fullName(user: AdminUser): string {
  return [user.lastName, user.firstName, user.middleName]
    .filter(Boolean)
    .join(" ");
}

function statusLabel(status: AdminUser["accountStatus"]): string {
  switch (status) {
    case "PENDING":
      return "Ожидает подтверждения";
    case "ACCEPTED":
      return "Подтверждена";
    case "REJECTED":
      return "Отклонена";
  }
}

function academicYearStatusLabel(status: AcademicYear["status"]) {
  switch (status) {
    case "PLANNED":
      return "Запланирован";
    case "ACTIVE":
      return "Текущий";
    case "COMPLETED":
      return "Завершён";
  }
}

function formatAcademicYearDate(value: string) {
  const [year, month, day] = value.split("-");

  return `${day}.${month}.${year}`;
}

function canCompleteAcademicYearEarly(year: AcademicYear): boolean {
  const today = new Date();
  const todayDate = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  );

  const startDate = new Date(`${year.startDate}T00:00:00`);
  const endDate = new Date(`${year.endDate}T00:00:00`);

  return (
    year.published &&
    year.actualEndDate === null &&
    year.status === "ACTIVE" &&
    startDate < todayDate &&
    todayDate < endDate
  );
}

function canResumeAcademicYear(year: AcademicYear): boolean {
  const today = new Date();
  const todayDate = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  );

  const startDate = new Date(`${year.startDate}T00:00:00`);
  const endDate = new Date(`${year.endDate}T00:00:00`);

  return (
    year.published &&
    year.actualEndDate !== null &&
    year.status === "COMPLETED" &&
    startDate < todayDate &&
    todayDate <= endDate
  );
}

function StatusBadge({ status }: { status: AdminUser["accountStatus"] }) {
  const styles = {
    PENDING: "bg-amber-50 text-amber-800 ring-amber-200",
    ACCEPTED: "bg-emerald-50 text-emerald-800 ring-emerald-200",
    REJECTED: "bg-red-50 text-red-800 ring-red-200",
  };

  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${styles[status]}`}
    >
      {statusLabel(status)}
    </span>
  );
}

export function RegionAdminDashboard() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const user = useAuthStore((state) => state.user);
  const isInitialized = useAuthStore((state) => state.isInitialized);

  const [msuName, setMsuName] = useState("");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [msuSearch, setMsuSearch] = useState("");
  const [msuPage, setMsuPage] = useState(0);
  const [msuPageSize, setMsuPageSize] = useState(10);
  const [msuEditMode, setMsuEditMode] = useState(false);

  const [editingMsuId, setEditingMsuId] = useState<number | null>(null);
  const [editingMsuName, setEditingMsuName] = useState("");

  const [organizationSearch, setOrganizationSearch] = useState("");
  const [organizationPage, setOrganizationPage] = useState(0);
  const [organizationPageSize, setOrganizationPageSize] = useState(10);
  const [requestMsuId, setRequestMsuId] = useState("");
  const [requestOrganizationId, setRequestOrganizationId] = useState("");
  const [requestRole, setRequestRole] = useState("");


  const [showAcademicYearForm, setShowAcademicYearForm] = useState(false);
  const [academicYearName, setAcademicYearName] = useState("");
  const [academicYearStartDate, setAcademicYearStartDate] = useState("");
  const [academicYearEndDate, setAcademicYearEndDate] = useState("");

  const [editingAcademicYearId, setEditingAcademicYearId] = useState<
    number | null
  >(null);
  const [academicYearActionsId, setAcademicYearActionsId] = useState<
    number | null
  >(null);
  const [editingAcademicYearName, setEditingAcademicYearName] = useState("");
  const [editingAcademicYearStartDate, setEditingAcademicYearStartDate] =
    useState("");
  const [editingAcademicYearEndDate, setEditingAcademicYearEndDate] =
    useState("");

  const { section, setSection } = useDashboardShell();

  function startEditingMsu(msu: Msu) {
    setEditingMsuId(msu.id);
    setEditingMsuName(msu.name);
  }

  function cancelEditingMsu() {
    setEditingMsuId(null);
    setEditingMsuName("");
  }

  function saveEditingMsu(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();

    if (editingMsuId === null) {
      return;
    }

    const name = editingMsuName.trim();

    if (!name) {
      toast.error("Название МСУ не может быть пустым.");
      return;
    }

    updateMsuMutation.mutate({
      id: editingMsuId,
      name,
    });
  }

  const isRegionAdmin = user?.role === "REGION_ADMIN";

  const organizationContextQuery = useQuery({
    queryKey: ["organization-context", user?.id],
    queryFn: () =>
      apiFetch<OrganizationContext>("/api/organization-context/current"),
    enabled: isInitialized && isRegionAdmin,
  });

  const academicYearsQuery = useQuery({
    queryKey: ["region-admin", "academic-years"],
    queryFn: () => apiFetch<AcademicYear[]>("/api/admin/academic-years"),
    enabled: isInitialized && isRegionAdmin,
  });

  // Список МСУ только текущего региона.
  const msusQuery = useQuery({
    queryKey: ["region-admin", "msus", msuSearch, msuPage, msuPageSize],
    queryFn: () =>
      apiFetch<SpringPage<Msu>>("/api/admin/msus", {
        params: {
          search: msuSearch,
          page: msuPage,
          size: msuPageSize,
        },
      }),
    enabled: isInitialized && isRegionAdmin,
  });

  const allRequestMsusQuery = useQuery({
    queryKey: ["region-admin", "request-msus-all"],
    queryFn: () => apiFetch<Msu[]>("/api/admin/msus/all"),
    enabled: isInitialized && isRegionAdmin && section === "requests",
  });

  // Все образовательные организации текущего региона.
  const organizationsQuery = useQuery({
    queryKey: [
      "region-admin",
      "educational-organizations",
      organizationSearch,
      organizationPage,
      organizationPageSize,
    ],
    queryFn: () =>
      apiFetch<SpringPage<EducationalOrganization>>(
        "/api/admin/educational-organizations",
        {
          params: {
            search: organizationSearch,
            page: organizationPage,
            size: organizationPageSize,
          },
        },
      ),
    enabled: isInitialized && isRegionAdmin,
  });

  // Фильтруемый реестр заявок всех ролей в пределах региона.
  const filteredRequestsQuery = useQuery({
    queryKey: ["region-admin", "filtered-requests", requestMsuId, requestOrganizationId, requestRole],
    queryFn: async () => {
      const content: AdminUser[] = [];
      let totalElements = 0;
      for (let page = 0; ; page += 1) {
        const response = await apiFetch<SpringPage<AdminUser>>("/api/admin/users", {
          params: {
            status: "PENDING",
            role: requestRole || undefined,
            msuId: requestMsuId ? Number(requestMsuId) : undefined,
            educationalOrganizationId: requestOrganizationId ? Number(requestOrganizationId) : undefined,
            page,
            size: 100,
          },
        });
        content.push(...response.content);
        totalElements = response.totalElements;
        if (response.last || page + 1 >= response.totalPages) break;
      }
      return { content, totalElements };
    },
    enabled: isInitialized && isRegionAdmin && section === "requests",
  });

  const requestOrganizationsQuery = useQuery({
    queryKey: ["region-admin", "request-organizations", requestMsuId],
    queryFn: async () => {
      const result: EducationalOrganization[] = [];
      for (let page = 0; ; page += 1) {
        const response = await apiFetch<SpringPage<EducationalOrganization>>(
          "/api/admin/educational-organizations",
          { params: { page, size: 100 } },
        );
        result.push(...response.content);
        if (response.last || page + 1 >= response.totalPages) break;
      }
      return result.filter((organization) => organization.msuId === Number(requestMsuId));
    },
    enabled: isInitialized && isRegionAdmin && section === "requests" && Boolean(requestMsuId),
  });

  const pendingAllUsersQuery = useQuery({
    queryKey: ["region-admin", "pending-all-users"],
    queryFn: () =>
      apiFetch<SpringPage<AdminUser>>("/api/admin/users", {
        params: { status: "PENDING", page: 0, size: 100 },
      }),
    enabled: isInitialized && isRegionAdmin,
  });

  // Заявки, ожидающие решения регионального администратора.
  const pendingQuery = useQuery({
    queryKey: ["region-admin", "pending-msu-admins"],
    queryFn: () =>
      apiFetch<SpringPage<AdminUser>>("/api/admin/users", {
        params: {
          role: "MSU_ADMIN",
          status: "PENDING",
          page: 0,
          size: 100,
        },
      }),
    enabled: isInitialized && isRegionAdmin,
  });

  // Заявки администраторов ОО, ожидающие решения регионального администратора.
  const pendingOoAdminsQuery = useQuery({
    queryKey: ["region-admin", "pending-oo-admins"],
    queryFn: () =>
      apiFetch<SpringPage<AdminUser>>("/api/admin/users", {
        params: {
          role: "OO_ADMIN",
          status: "PENDING",
          page: 0,
          size: 100,
        },
      }),
    enabled: isInitialized && isRegionAdmin,
  });

  // Заявки дополнительных региональных администраторов.
  // Backend возвращает их только первому администратору региона.
  const pendingRegionAdminsQuery = useQuery({
    queryKey: ["region-admin", "pending-region-admins"],
    queryFn: () =>
      apiFetch<SpringPage<AdminUser>>("/api/admin/users", {
        params: {
          role: "REGION_ADMIN",
          status: "PENDING",
          page: 0,
          size: 100,
        },
      }),
    enabled: isInitialized && isRegionAdmin,
  });

  // Список администраторов МСУ текущего региона.
  const accountsQuery = useQuery({
    queryKey: ["region-admin", "msu-admins"],
    queryFn: () =>
      apiFetch<SpringPage<AdminUser>>("/api/admin/users", {
        params: {
          role: "MSU_ADMIN",
          page: 0,
          size: 100,
        },
      }),
    enabled: isInitialized && isRegionAdmin,
  });

  const ooAccountsQuery = useQuery({
    queryKey: ["region-admin", "oo-admins"],
    queryFn: () =>
      apiFetch<SpringPage<AdminUser>>("/api/admin/users", {
        params: {
          role: "OO_ADMIN",
          page: 0,
          size: 100,
        },
      }),
    enabled: isInitialized && isRegionAdmin,
  });

  const refreshDashboard = async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ["region-admin", "msus"],
      }),
      queryClient.invalidateQueries({
        queryKey: ["region-admin", "pending-msu-admins"],
      }),
      queryClient.invalidateQueries({
        queryKey: ["region-admin", "msu-admins"],
      }),
      queryClient.invalidateQueries({
        queryKey: ["region-admin", "pending-oo-admins"],
      }),
      queryClient.invalidateQueries({
        queryKey: ["region-admin", "pending-region-admins"],
      }),
      queryClient.invalidateQueries({
        queryKey: ["region-admin", "filtered-requests"],
      }),
      queryClient.invalidateQueries({
        queryKey: ["region-admin", "oo-admins"],
      }),
      queryClient.invalidateQueries({
        queryKey: ["region-admin", "educational-organizations"],
      }),
      queryClient.invalidateQueries({
        queryKey: ["region-admin", "academic-years"],
      }),
    ]);
  };

  const createMsuMutation = useMutation({
    mutationFn: (request: { name: string }) =>
      apiFetch<Msu>("/api/admin/msus", {
        method: "POST",
        body: JSON.stringify(request),
      }),
    onSuccess: async () => {
      toast.success("МСУ создано.");
      setMsuName("");
      setShowCreateForm(false);
      await refreshDashboard();
    },
    onError: (error) => {
      toast.error("Не удалось создать МСУ", {
        description: getErrorMessage(error),
      });
    },
  });

  const updateMsuMutation = useMutation({
    mutationFn: ({ id, name }: { id: number; name: string }) =>
      apiFetch<Msu>(`/api/admin/msus/${id}`, {
        method: "PUT",
        body: JSON.stringify({ name }),
      }),
    onSuccess: async () => {
      toast.success("Данные МСУ обновлены.");
      setEditingMsuId(null);
      setEditingMsuName("");
      await refreshDashboard();
    },
    onError: (error) => {
      toast.error("Не удалось обновить МСУ", {
        description: getErrorMessage(error),
      });
    },
  });

  const deleteMsuMutation = useMutation({
    mutationFn: (id: number) =>
      apiFetch<void>(`/api/admin/msus/${id}`, {
        method: "DELETE",
      }),
    onSuccess: async () => {
      toast.success("МСУ удалено.");
      setEditingMsuId(null);
      await refreshDashboard();
    },
    onError: (error) => {
      toast.error("Не удалось удалить МСУ", {
        description: getErrorMessage(error),
      });
    },
  });

  const approvalMutation = useMutation({
    mutationFn: ({
      id,
      action,
    }: {
      id: number;
      action: "approve" | "reject";
    }) =>
      apiFetch<AdminUser>(`/api/admin/users/${id}/${action}`, {
        method: "PATCH",
      }),
    onSuccess: async (_, variables) => {
      toast.success(
        variables.action === "approve"
          ? "Учётная запись подтверждена."
          : "Заявка отклонена.",
      );
      await refreshDashboard();
    },
    onError: (error) => {
      toast.error("Не удалось обработать заявку", {
        description: getErrorMessage(error),
      });
    },
  });

  const blockMutation = useMutation({
    mutationFn: ({ id, action }: { id: number; action: "block" | "unblock" }) =>
      apiFetch<AdminUser>(`/api/admin/users/${id}/${action}`, {
        method: "PATCH",
      }),

    onSuccess: async (_, variables) => {
      toast.success(
        variables.action === "block"
          ? "Учётная запись заблокирована."
          : "Учётная запись разблокирована.",
      );

      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["region-admin", "msu-admins"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["region-admin", "oo-admins"],
        }),
      ]);
    },

    onError: (error) => {
      toast.error("Не удалось изменить блокировку", {
        description: getErrorMessage(error),
      });
    },
  });

  const createAcademicYearMutation = useMutation({
    mutationFn: (request: AcademicYearRequest) =>
      apiFetch<AcademicYear>("/api/admin/academic-years", {
        method: "POST",
        body: JSON.stringify(request),
      }),

    onSuccess: async () => {
      toast.success("Учебный год создан.");

      setAcademicYearName("");
      setAcademicYearStartDate("");
      setAcademicYearEndDate("");
      setShowAcademicYearForm(false);

      await queryClient.invalidateQueries({
        queryKey: ["region-admin", "academic-years"],
      });
    },

    onError: (error) => {
      toast.error("Не удалось создать учебный год", {
        description: getErrorMessage(error),
      });
    },
  });

  const updateAcademicYearMutation = useMutation({
    mutationFn: ({
      id,
      request,
    }: {
      id: number;
      request: AcademicYearRequest;
    }) =>
      apiFetch<AcademicYear>(`/api/admin/academic-years/${id}`, {
        method: "PUT",
        body: JSON.stringify(request),
      }),

    onSuccess: async () => {
      toast.success("Учебный год обновлён.");
      setEditingAcademicYearId(null);

      await queryClient.invalidateQueries({
        queryKey: ["region-admin", "academic-years"],
      });
    },

    onError: (error) => {
      toast.error("Не удалось изменить учебный год", {
        description: getErrorMessage(error),
      });
    },
  });

  const publishAcademicYearMutation = useMutation({
    mutationFn: (id: number) =>
      apiFetch<AcademicYear>(`/api/admin/academic-years/${id}/publish`, {
        method: "PUT",
      }),

    onSuccess: async () => {
      toast.success("Учебный год опубликован.");

      await queryClient.invalidateQueries({
        queryKey: ["region-admin", "academic-years"],
      });
    },

    onError: (error) => {
      toast.error("Не удалось опубликовать учебный год", {
        description: getErrorMessage(error),
      });
    },
  });

  const completeEarlyAcademicYearMutation = useMutation({
    mutationFn: (id: number) =>
      apiFetch<AcademicYear>(`/api/admin/academic-years/${id}/complete-early`, {
        method: "PUT",
      }),

    onSuccess: async () => {
      toast.success("Учебный год досрочно завершён.");

      await queryClient.invalidateQueries({
        queryKey: ["region-admin", "academic-years"],
      });
    },

    onError: (error) => {
      toast.error("Не удалось досрочно завершить учебный год", {
        description: getErrorMessage(error),
      });
    },
  });

  const resumeAcademicYearMutation = useMutation({
    mutationFn: (id: number) =>
      apiFetch<AcademicYear>(`/api/admin/academic-years/${id}/resume`, {
        method: "PUT",
      }),

    onSuccess: async () => {
      toast.success("Учебный год возобновлён.");

      await queryClient.invalidateQueries({
        queryKey: ["region-admin", "academic-years"],
      });
    },

    onError: (error) => {
      toast.error("Не удалось возобновить учебный год", {
        description: getErrorMessage(error),
      });
    },
  });

  const deleteAcademicYearMutation = useMutation({
    mutationFn: (id: number) =>
      apiFetch<void>(`/api/admin/academic-years/${id}`, {
        method: "DELETE",
      }),

    onSuccess: async () => {
      toast.success("Учебный год удалён.");

      await queryClient.invalidateQueries({
        queryKey: ["region-admin", "academic-years"],
      });
    },

    onError: (error) => {
      toast.error("Не удалось удалить учебный год", {
        description: getErrorMessage(error),
      });
    },
  });

  function handleCreateAcademicYear(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();

    const name = academicYearName.trim();

    if (!name) {
      toast.error("Укажи название учебного года.");
      return;
    }

    if (academicYearStartDate >= academicYearEndDate) {
      toast.error("Дата начала должна быть раньше даты окончания.");
      return;
    }

    createAcademicYearMutation.mutate({
      name,
      startDate: academicYearStartDate,
      endDate: academicYearEndDate,
    });
  }

  function startEditingAcademicYear(year: AcademicYear) {
    setEditingAcademicYearId(year.id);
    setEditingAcademicYearName(year.name);
    setEditingAcademicYearStartDate(year.startDate);
    setEditingAcademicYearEndDate(year.endDate);
  }

  async function handleCreateMsu(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();

    const name = msuName.trim();

    if (!name) {
      toast.error("Укажи название МСУ.");
      return;
    }

    createMsuMutation.mutate({ name });
  }

  if (!isInitialized || !user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F8F9FA]">
        <p className="text-sm text-slate-600">Проверяем авторизацию...</p>
      </main>
    );
  }

  if (user.role !== "REGION_ADMIN") {
    return null;
  }

  const msus = msusQuery.data?.content ?? [];
  const totalMsus = msusQuery.data?.totalElements ?? 0;
  const totalMsuPages = msusQuery.data?.totalPages ?? 0;
  const pendingMsuAdmins = pendingQuery.data?.content ?? [];
  const pendingOoAdmins = pendingOoAdminsQuery.data?.content ?? [];
  const pendingRegionAdmins = pendingRegionAdminsQuery.data?.content ?? [];

  const pendingAdmins = pendingAllUsersQuery.data?.content ?? [];
  const totalPendingAdmins = pendingAllUsersQuery.data?.totalElements ?? 0;

  const allAdmins = accountsQuery.data?.content ?? [];

  const isRefreshing =
    msusQuery.isFetching ||
    organizationsQuery.isFetching ||
    pendingQuery.isFetching ||
    pendingOoAdminsQuery.isFetching ||
    pendingRegionAdminsQuery.isFetching ||
    accountsQuery.isFetching ||
    academicYearsQuery.isFetching ||
    ooAccountsQuery.isFetching;

  const organizations = organizationsQuery.data?.content ?? [];
  const totalOrganizations = organizationsQuery.data?.totalElements ?? 0;
  const allOoAdmins = ooAccountsQuery.data?.content ?? [];

  return (
    <main className="min-h-screen bg-[#F8F9FA] text-slate-900">
      <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-8">
        <DashboardPageHeader
          title="Кабинет администратора региона"
          description="Управление муниципальными управлениями, образовательными организациями и учётными записями."
          action={
            <button
              type="button"
              onClick={() => void refreshDashboard()}
              disabled={isRefreshing}
              className={buttonSecondary}
            >
              <RefreshCw
                size={16}
                className={isRefreshing ? "animate-spin" : ""}
              />
              Обновить
            </button>
          }
        />

        {(msusQuery.isError ||
          organizationsQuery.isError ||
          pendingAllUsersQuery.isError ||
          pendingQuery.isError ||
          pendingOoAdminsQuery.isError ||
          pendingRegionAdminsQuery.isError ||
          accountsQuery.isError ||
          ooAccountsQuery.isError) && (
          <div
            role="alert"
            className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 sm:flex-row sm:items-center sm:justify-between"
          >
            <p>
              Не удалось загрузить часть данных. Проверь backend и права
              доступа, затем повтори запрос.
            </p>
            <button
              type="button"
              onClick={() => {
                void msusQuery.refetch();
                void pendingQuery.refetch();
                void accountsQuery.refetch();
                void pendingOoAdminsQuery.refetch();
                void pendingRegionAdminsQuery.refetch();
                void ooAccountsQuery.refetch();
                void organizationsQuery.refetch();
              }}
              className="font-semibold underline"
            >
              Повторить
            </button>
          </div>
        )}

        {section === "academic-years" && (
          <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-semibold text-[#1D3557]">
                  Управление учебными годами
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Создание, просмотр и редактирование запланированных учебных
                  годов.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowAcademicYearForm((value) => !value)}
                className={buttonPrimary}
              >
                {!showAcademicYearForm && <Plus size={17} />}
                {showAcademicYearForm ? "Отмена" : "Создать учебный год"}
              </button>
            </div>

            {showAcademicYearForm && (
              <form
                onSubmit={handleCreateAcademicYear}
                className="mt-6 grid gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3"
              >
                <label className="text-sm font-medium text-slate-700 sm:col-span-3">
                  Название учебного года
                  <input
                    className={inputClass}
                    type="text"
                    maxLength={20}
                    required
                    value={academicYearName}
                    onChange={(event) =>
                      setAcademicYearName(event.target.value)
                    }
                    placeholder="Например, 2026–2027"
                  />
                </label>

                <label className="text-sm font-medium text-slate-700">
                  Дата начала
                  <input
                    className={inputClass}
                    type="date"
                    required
                    value={academicYearStartDate}
                    onChange={(event) =>
                      setAcademicYearStartDate(event.target.value)
                    }
                  />
                </label>

                <label className="text-sm font-medium text-slate-700">
                  Дата окончания
                  <input
                    className={inputClass}
                    type="date"
                    required
                    min={academicYearStartDate || undefined}
                    value={academicYearEndDate}
                    onChange={(event) =>
                      setAcademicYearEndDate(event.target.value)
                    }
                  />
                </label>

                <div className="flex items-end">
                  <button
                    type="submit"
                    disabled={createAcademicYearMutation.isPending}
                    className={`${buttonPrimary} w-full`}
                  >
                    {createAcademicYearMutation.isPending
                      ? "Создание..."
                      : "Создать"}
                  </button>
                </div>

                <p className="text-xs text-slate-500 sm:col-span-3">
                  Можно создать учебный год задним числом. Он сразу получит
                  статус «Текущий», если сегодняшняя дата входит в указанный
                  период. Пересечение с другими учебными годами запрещено.
                </p>
              </form>
            )}

            {academicYearsQuery.isPending ? (
              <p className="py-10 text-sm text-slate-500">
                Загружаем учебные годы...
              </p>
            ) : academicYearsQuery.isError ? (
              <div className="py-8">
                <p role="alert" className="text-sm text-red-700">
                  Не удалось загрузить учебные годы.
                </p>

                <button
                  type="button"
                  onClick={() => void academicYearsQuery.refetch()}
                  className={`${buttonSecondary} mt-3`}
                >
                  Повторить
                </button>
              </div>
            ) : !academicYearsQuery.data?.length ? (
              <p className="py-10 text-sm text-slate-500">
                Учебные годы ещё не созданы.
              </p>
            ) : (
              <div className="mt-6 space-y-3">
                {academicYearsQuery.data.map((year) => {
                  const isEditing = editingAcademicYearId === year.id;
                  const canEdit = year.canEdit;
                  const canDelete = year.canEdit;

                  const statusStyles = {
                    PLANNED: "bg-blue-50 text-blue-700",
                    ACTIVE: "bg-emerald-50 text-emerald-700",
                    COMPLETED: "bg-slate-100 text-slate-600",
                  };

                  return (
                    <article
                      key={year.id}
                      className="rounded-xl border border-slate-200 p-4"
                    >
                      {isEditing ? (
                        <form
                          onSubmit={(event) => {
                            event.preventDefault();

                            const name = editingAcademicYearName.trim();

                            if (!name) {
                              toast.error("Укажи название учебного года.");
                              return;
                            }

                            if (
                              canEdit &&
                              editingAcademicYearStartDate >=
                                editingAcademicYearEndDate
                            ) {
                              toast.error(
                                "Дата начала должна быть раньше даты окончания.",
                              );
                              return;
                            }

                            updateAcademicYearMutation.mutate({
                              id: year.id,
                              request: {
                                name,
                                startDate: editingAcademicYearStartDate,
                                endDate: editingAcademicYearEndDate,
                              },
                            });
                          }}
                          className="grid gap-4 sm:grid-cols-3"
                        >
                          <label className="text-sm font-medium text-slate-700 sm:col-span-3">
                            Название
                            <input
                              className={inputClass}
                              type="text"
                              maxLength={20}
                              required
                              value={editingAcademicYearName}
                              onChange={(event) =>
                                setEditingAcademicYearName(event.target.value)
                              }
                            />
                          </label>

                          <label className="text-sm font-medium text-slate-700">
                            Дата начала
                            <input
                              className={inputClass}
                              type="date"
                              required
                              disabled={!canEdit}
                              value={editingAcademicYearStartDate}
                              onChange={(event) =>
                                setEditingAcademicYearStartDate(
                                  event.target.value,
                                )
                              }
                            />
                          </label>

                          <label className="text-sm font-medium text-slate-700">
                            Дата окончания
                            <input
                              className={inputClass}
                              type="date"
                              required
                              disabled={!canEdit}
                              min={editingAcademicYearStartDate || undefined}
                              value={editingAcademicYearEndDate}
                              onChange={(event) =>
                                setEditingAcademicYearEndDate(
                                  event.target.value,
                                )
                              }
                            />
                          </label>
                          {!canEdit && (
                            <p className="text-xs text-amber-700 sm:col-span-3">
                              Даты нельзя изменить, поскольку с этим учебным
                              годом уже связаны наставнические пары,
                              подтверждённые участия или мероприятия. Название
                              учебного года можно изменить.
                            </p>
                          )}
                          <div className="flex flex-wrap items-end gap-2 sm:col-span-3">
                            <button
                              type="submit"
                              disabled={updateAcademicYearMutation.isPending}
                              className={`${buttonPrimary} flex-1`}
                            >
                              {updateAcademicYearMutation.isPending
                                ? "Сохранение..."
                                : "Сохранить"}
                            </button>

                            <button
                              type="button"
                              onClick={() => setEditingAcademicYearId(null)}
                              className={`${buttonSecondary} flex-1`}
                            >
                              Отмена
                            </button>
                          </div>
                        </form>
                      ) : (
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                          <div>
                            <div className="flex flex-wrap items-center gap-3">
                              <h3 className="font-semibold text-[#1D3557]">
                                {year.name}
                              </h3>

                              <span
                                className={`rounded-full px-2.5 py-1 text-xs font-medium ${statusStyles[year.status]}`}
                              >
                                {academicYearStatusLabel(year.status)}
                              </span>

                              <span
                                className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                                  year.published
                                    ? "bg-emerald-50 text-emerald-700"
                                    : "bg-amber-50 text-amber-700"
                                }`}
                              >
                                {year.published ? "Опубликован" : "Черновик"}
                              </span>
                            </div>

                            <p className="mt-2 text-sm text-slate-600">
                              {formatAcademicYearDate(year.startDate)}
                              {" — "}
                              {formatAcademicYearDate(year.endDate)}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {!isEditing &&
                              academicYearActionsId !== year.id &&
                              canCompleteAcademicYearEarly(year) && (
                                <ConfirmDialog
                                  trigger={
                                    <button
                                      type="button"
                                      disabled={
                                        completeEarlyAcademicYearMutation.isPending
                                      }
                                      className={`${buttonSecondary} border-amber-300 text-amber-700 hover:bg-amber-50`}
                                    >
                                      Досрочно завершить
                                    </button>
                                  }
                                  title="Досрочно завершить учебный год?"
                                  description={`Учебный год «${year.name}» будет завершён текущей датой.\n\nПосле завершения нельзя будет создавать новые наставнические пары, ППН и другие активности в рамках этого года. Существующие данные сохранятся и останутся доступными для просмотра и работы с историей.\n\nДосрочное завершение невозможно, если в году остались активные мероприятия, запланированные на будущее.`}
                                  confirmLabel="Завершить год"
                                  variant="danger"
                                  isPending={
                                    completeEarlyAcademicYearMutation.isPending
                                  }
                                  onConfirm={() =>
                                    completeEarlyAcademicYearMutation.mutate(
                                      year.id,
                                    )
                                  }
                                />
                              )}
                            {canResumeAcademicYear(year) && (
                              <ConfirmDialog
                                trigger={
                                  <button
                                    type="button"
                                    disabled={
                                      resumeAcademicYearMutation.isPending
                                    }
                                    className={`${buttonSecondary} border-emerald-300 text-emerald-700 hover:bg-emerald-50`}
                                  >
                                    Возобновить
                                  </button>
                                }
                                title="Возобновить учебный год?"
                                description={`Учебный год «${year.name}» снова станет действующим. Дата досрочного завершения будет сброшена, первоначальная дата окончания останется без изменений. Все существующие наставнические пары, участия, ППН, задачи и мероприятия сохранятся.`}
                                confirmLabel="Возобновить год"
                                isPending={resumeAcademicYearMutation.isPending}
                                onConfirm={() =>
                                  resumeAcademicYearMutation.mutate(year.id)
                                }
                              />
                            )}
                            <>
                              {academicYearActionsId !== year.id ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setAcademicYearActionsId(year.id)
                                  }
                                  className={buttonSecondary}
                                >
                                  <Pencil size={15} />
                                  Редактировать
                                </button>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      startEditingAcademicYear(year);
                                      setAcademicYearActionsId(null);
                                    }}
                                    className={buttonSecondary}
                                  >
                                    <Pencil size={15} />
                                    Изменить
                                  </button>

                                  {canDelete && (
                                    <ConfirmDialog
                                      trigger={
                                        <button
                                          type="button"
                                          disabled={
                                            deleteAcademicYearMutation.isPending
                                          }
                                          className={`${buttonSecondary} text-red-600 hover:border-red-300 hover:bg-red-50`}
                                        >
                                          <Trash2 size={15} />
                                          Удалить
                                        </button>
                                      }
                                      title="Удалить учебный год?"
                                      description={`Учебный год «${year.name}» будет удалён. Если к нему привязаны наставнические пары или подтверждённое участие наставников, удалить его нельзя.`}
                                      confirmLabel="Удалить"
                                      variant="danger"
                                      isPending={
                                        deleteAcademicYearMutation.isPending
                                      }
                                      onConfirm={() =>
                                        deleteAcademicYearMutation.mutate(
                                          year.id,
                                        )
                                      }
                                    />
                                  )}

                                  <button
                                    type="button"
                                    onClick={() =>
                                      setAcademicYearActionsId(null)
                                    }
                                    className={buttonSecondary}
                                  >
                                    Отмена
                                  </button>
                                </>
                              )}
                            </>

                            {!year.published && (
                              <button
                                type="button"
                                onClick={() =>
                                  publishAcademicYearMutation.mutate(year.id)
                                }
                                disabled={publishAcademicYearMutation.isPending}
                                className={buttonPrimary}
                              >
                                {publishAcademicYearMutation.isPending
                                  ? "Публикация..."
                                  : "Опубликовать"}
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                      {year.published && (
                        <div className="mt-4">
                          <AcademicYearMentorParticipations
                            academicYearId={year.id}
                          />
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {section === "overview" && (
          <>
            <OrganizationHierarchyCard
              context={organizationContextQuery.data}
              isLoading={organizationContextQuery.isPending}
              isError={organizationContextQuery.isError}
            />
            <section>
              <h3 className="text-lg font-semibold text-[#1D3557]">
                Добро пожаловать в кабинет
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                Здесь ты управляешь МСУ своего региона и подтверждаешь
                регистрации их администраторов.
              </p>
            </section>

            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <StatCard
                title="МСУ в регионе"
                value={msusQuery.isPending ? "—" : totalMsus}
                description="Созданные муниципальные управления"
                icon={<Building2 size={21} />}
              />

              <StatCard
                title="ОО в регионе"
                value={organizationsQuery.isPending ? "—" : totalOrganizations}
                description="Все образовательные организации региона"
                icon={<Building2 size={21} />}
              />

              <StatCard
                title="Администраторы МСУ"
                value={
                  accountsQuery.isPending
                    ? "—"
                    : (accountsQuery.data?.totalElements ?? 0)
                }
                description="Учётные записи в твоём регионе"
                icon={<Users size={21} />}
              />

              <StatCard
                title="Администраторы ОО"
                value={
                  ooAccountsQuery.isPending
                    ? "—"
                    : (ooAccountsQuery.data?.totalElements ?? 0)
                }
                description="Учётные записи образовательных организаций региона"
                icon={<Users size={21} />}
              />

              <StatCard
                title="Ожидают решения"
                value={
                  pendingAllUsersQuery.isPending
                    ? "—"
                    : totalPendingAdmins
                }
                description="Заявки пользователей"
                icon={<ClipboardCheck size={21} />}
              />
            </section>

            <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-semibold text-[#1D3557]">
                    Требуют внимания
                  </h3>
                  <p className="mt-1 text-sm text-slate-500">
                    Заявки, которые ещё не обработаны
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSection("requests")}
                  className="text-sm font-semibold text-[#457B9D] hover:underline"
                >
                  Все заявки
                </button>
              </div>

              {pendingAllUsersQuery.isPending ? (
                <p className="py-8 text-sm text-slate-500">
                  Загружаем заявки...
                </p>
              ) : pendingAdmins.length === 0 ? (
                <p className="py-8 text-sm text-slate-500">
                  Нет заявок, ожидающих подтверждения.
                </p>
              ) : (
                <div className="mt-4 divide-y divide-slate-100">
                  {pendingAdmins.slice(0, 5).map((admin) => (
                    <div
                      key={admin.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-4"
                    >
                      <div>
                        <p className="font-medium text-slate-900">
                          {fullName(admin)}
                        </p>
                        <p className="mt-1 text-sm text-slate-500">
                          {admin.email}
                        </p>
                      </div>
                      <StatusBadge status={admin.accountStatus} />
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
        {section === "msus" && (
          <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-semibold text-[#1D3557]">
                  Муниципальные управления
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  Все МСУ, относящиеся к твоему региону
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowCreateForm((value) => !value)}
                className={buttonPrimary}
              >
                <Plus size={17} />
                {showCreateForm ? "Отмена" : "Создать МСУ"}
              </button>
            </div>

            {showCreateForm && (
              <form
                onSubmit={handleCreateMsu}
                className="mt-6 grid gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2"
              >
                <label className="text-sm font-medium text-slate-700">
                  Название МСУ
                  <input
                    className={inputClass}
                    type="text"
                    maxLength={500}
                    required
                    value={msuName}
                    onChange={(event) => setMsuName(event.target.value)}
                    placeholder="Введите название"
                  />
                </label>

                <div className="sm:col-span-2">
                  <p className="mb-3 text-xs text-slate-500">
                    Регион будет назначен автоматически по учётной записи
                    администратора.
                  </p>
                  <button
                    type="submit"
                    disabled={createMsuMutation.isPending}
                    className={buttonPrimary}
                  >
                    {createMsuMutation.isPending
                      ? "Создаём..."
                      : "Сохранить МСУ"}
                  </button>
                </div>
              </form>
            )}

            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <label className="relative block w-full sm:max-w-md">
                <Search
                  size={17}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="search"
                  value={msuSearch}
                  onChange={(event) => {
                    setMsuSearch(event.target.value);
                    setMsuPage(0);
                  }}
                  placeholder="Поиск по коду или названию МСУ"
                  className={`${inputClass} mt-0 pl-9`}
                />
              </label>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMsuEditMode((value) => !value);
                    cancelEditingMsu();
                  }}
                  className={buttonSecondary}
                >
                  <Pencil size={16} />
                  {msuEditMode
                    ? "Завершить редактирование"
                    : "Режим редактирования"}
                </button>
              </div>
            </div>

            {msusQuery.isPending ? (
              <p className="py-8 text-sm text-slate-500">
                Загружаем список МСУ...
              </p>
            ) : msusQuery.isError ? (
              <p role="alert" className="py-8 text-sm text-red-700">
                Не удалось загрузить список МСУ.
              </p>
            ) : msus.length === 0 ? (
              <div className="py-12 text-center">
                <Building2 size={32} className="mx-auto text-slate-300" />
                <p className="mt-3 font-medium text-slate-800">
                  {msuSearch
                    ? "МСУ по вашему запросу не найдены"
                    : "МСУ ещё не созданы"}
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  {msuSearch
                    ? "Измените поисковый запрос."
                    : "Создайте первое МСУ, чтобы продолжить работу."}
                </p>
              </div>
            ) : (
              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {msus.map((msu) => (
                  <article
                    key={msu.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-[#457B9D]/50 hover:shadow-md"
                  >
                    {editingMsuId === msu.id ? (
                      <form
                        onSubmit={saveEditingMsu}
                        className="flex flex-col gap-4"
                      >
                        <div>
                          <h4 className="font-semibold text-[#1D3557]">
                            Редактирование МСУ
                          </h4>
                          <p className="mt-1 text-xs text-slate-500">
                            Измени название муниципального управления
                          </p>
                        </div>

                        <label className="text-sm font-medium text-slate-600">
                          Название МСУ
                          <input
                            type="text"
                            maxLength={500}
                            required
                            value={editingMsuName}
                            onChange={(event) =>
                              setEditingMsuName(event.target.value)
                            }
                            className={inputClass}
                          />
                        </label>

                        <div className="flex flex-wrap gap-2">
                          <button
                            type="submit"
                            disabled={updateMsuMutation.isPending}
                            className={buttonPrimary}
                          >
                            {updateMsuMutation.isPending
                              ? "Сохраняем..."
                              : "Сохранить"}
                          </button>

                          <button
                            type="button"
                            onClick={cancelEditingMsu}
                            disabled={updateMsuMutation.isPending}
                            className={buttonSecondary}
                          >
                            Отмена
                          </button>
                        </div>
                      </form>
                    ) : (
                      <>
                        <div>
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#457B9D]/10 text-[#457B9D]">
                              <Building2 size={22} />
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              router.push(`/dashboard/msus/${msu.id}`)
                            }
                            className="mt-4 text-left text-base font-semibold text-[#1D3557] transition hover:text-[#457B9D] hover:underline"
                          >
                            {msu.name}
                          </button>

                          <p className="mt-1 text-sm text-slate-500">
                            Муниципальное управление
                          </p>
                        </div>

                        {msuEditMode && (
                          <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                            <button
                              type="button"
                              onClick={() => startEditingMsu(msu)}
                              className={buttonSecondary}
                              aria-label={`Редактировать ${msu.name}`}
                            >
                              <Pencil size={15} />
                              Редактировать
                            </button>

                            <ConfirmDialog
                              trigger={
                                <button
                                  type="button"
                                  disabled={deleteMsuMutation.isPending}
                                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                                  aria-label={`Удалить ${msu.name}`}
                                >
                                  <Trash2 size={15} />
                                  Удалить
                                </button>
                              }
                              title="Удалить МСУ?"
                              description={`Муниципальное управление «${msu.name}» будет удалено. Удаление невозможно, если к нему привязаны образовательные организации или администраторы МСУ.`}
                              confirmLabel="Удалить"
                              variant="danger"
                              isPending={deleteMsuMutation.isPending}
                              onConfirm={() => deleteMsuMutation.mutate(msu.id)}
                            />
                          </div>
                        )}
                      </>
                    )}
                  </article>
                ))}
              </div>
            )}

            <div className="mt-5 flex flex-col gap-4 border-t border-slate-200 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
                <label htmlFor="msu-page-size">Записей на странице:</label>
                <select
                  id="msu-page-size"
                  value={msuPageSize}
                  onChange={(event) => {
                    setMsuPageSize(Number(event.target.value));
                    setMsuPage(0);
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-2 py-2"
                >
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                </select>

                <span>Всего: {totalMsus}</span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMsuPage((page) => Math.max(0, page - 1))}
                  disabled={msuPage === 0 || msusQuery.isFetching}
                  className={buttonSecondary}
                >
                  <ChevronLeft size={16} />
                  Назад
                </button>

                <span className="min-w-24 text-center text-sm text-slate-600">
                  Страница {totalMsuPages === 0 ? 0 : msuPage + 1} из{" "}
                  {totalMsuPages}
                </span>

                <button
                  type="button"
                  onClick={() =>
                    setMsuPage((page) =>
                      totalMsuPages === 0
                        ? 0
                        : Math.min(totalMsuPages - 1, page + 1),
                    )
                  }
                  disabled={
                    msuPage >= totalMsuPages - 1 ||
                    totalMsuPages === 0 ||
                    msusQuery.isFetching
                  }
                  className={buttonSecondary}
                >
                  Далее
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </section>
        )}

        {section === "region-organizations" && (
          <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
            <div>
              <h3 className="font-semibold text-[#1D3557]">
                Образовательные организации региона
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                Все образовательные организации, относящиеся к МСУ твоего
                региона
              </p>
            </div>

            <div className="mt-6">
              <label className="relative block w-full sm:max-w-md">
                <Search
                  size={17}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="search"
                  value={organizationSearch}
                  onChange={(event) => {
                    setOrganizationSearch(event.target.value);
                    setOrganizationPage(0);
                  }}
                  placeholder="Поиск по коду или названию ОО"
                  className={`${inputClass} mt-0 pl-9`}
                />
              </label>
            </div>

            {organizationsQuery.isPending ? (
              <p className="py-10 text-center text-sm text-slate-500">
                Загружаем образовательные организации...
              </p>
            ) : organizationsQuery.isError ? (
              <p
                role="alert"
                className="py-10 text-center text-sm text-red-700"
              >
                Не удалось загрузить образовательные организации.
              </p>
            ) : organizations.length === 0 ? (
              <div className="py-12 text-center">
                <Building2 size={32} className="mx-auto text-slate-300" />
                <p className="mt-3 font-medium text-slate-800">
                  {organizationSearch
                    ? "ОО по вашему запросу не найдены"
                    : "В регионе пока нет образовательных организаций"}
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  {organizationSearch
                    ? "Измените поисковый запрос."
                    : "Создайте ОО в одном из МСУ региона."}
                </p>
              </div>
            ) : (
              <>
                <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {organizations.map((organization) => (
                    <article
                      key={organization.id}
                      className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-[#457B9D]/50 hover:shadow-md"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#457B9D]/10 text-[#457B9D]">
                          <Building2 size={22} />
                        </div>
                      </div>

                      <div className="mt-4">
                        <h4 className="font-semibold leading-6 text-[#1D3557]">
                          {organization.name}
                        </h4>

                        <div className="mt-4 border-t border-slate-100 pt-3">
                          <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                            Муниципальное управление
                          </p>

                          <p className="mt-1 text-sm font-medium text-slate-700">
                            {organization.msuName}
                          </p>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>

                <div className="mt-5 flex flex-col gap-4 border-t border-slate-200 pt-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
                    <label htmlFor="organization-page-size">
                      Записей на странице:
                    </label>
                    <select
                      id="organization-page-size"
                      value={organizationPageSize}
                      onChange={(event) => {
                        setOrganizationPageSize(Number(event.target.value));
                        setOrganizationPage(0);
                      }}
                      className="rounded-lg border border-slate-300 bg-white px-2 py-2"
                    >
                      <option value={10}>10</option>
                      <option value={20}>20</option>
                      <option value={50}>50</option>
                    </select>

                    <span>Всего: {totalOrganizations}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setOrganizationPage((page) => Math.max(0, page - 1))
                      }
                      disabled={
                        organizationPage === 0 || organizationsQuery.isFetching
                      }
                      className={buttonSecondary}
                    >
                      <ChevronLeft size={16} />
                      Назад
                    </button>

                    <span className="min-w-24 text-center text-sm text-slate-600">
                      Страница{" "}
                      {organizationsQuery.data.totalPages === 0
                        ? 0
                        : organizationPage + 1}{" "}
                      из {organizationsQuery.data.totalPages}
                    </span>

                    <button
                      type="button"
                      onClick={() =>
                        setOrganizationPage((page) =>
                          Math.min(
                            organizationsQuery.data.totalPages - 1,
                            page + 1,
                          ),
                        )
                      }
                      disabled={
                        organizationPage >=
                          organizationsQuery.data.totalPages - 1 ||
                        organizationsQuery.data.totalPages === 0 ||
                        organizationsQuery.isFetching
                      }
                      className={buttonSecondary}
                    >
                      Далее
                      <ChevronRight size={16} />
                    </button>
                  </div>
                </div>
              </>
            )}
          </section>
        )}

        {section === "requests" && (
          <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
            <div>
              <h3 className="font-semibold text-[#1D3557]">Заявки пользователей</h3>
              <p className="mt-1 text-sm text-slate-500">
                Просмотр и обработка регистраций пользователей своего региона.
              </p>
            </div>

            <div className="mt-5 grid gap-3 border-b border-slate-100 pb-5 md:grid-cols-3">
              <select
                value={requestMsuId}
                onChange={(event) => {
                  setRequestMsuId(event.target.value);
                  setRequestOrganizationId("");
                }}
                className={inputClass}
              >
                <option value="">Все МСУ региона</option>
                {(allRequestMsusQuery.data ?? []).map((msu) => <option key={msu.id} value={msu.id}>{msu.name}</option>)}
              </select>

              <select
                value={requestOrganizationId}
                onChange={(event) => setRequestOrganizationId(event.target.value)}
                disabled={!requestMsuId || requestOrganizationsQuery.isPending}
                className={inputClass}
              >
                <option value="">{requestMsuId ? "Все ОО выбранного МСУ" : "Сначала выберите МСУ"}</option>
                {(requestOrganizationsQuery.data ?? []).map((organization) => (
                  <option key={organization.id} value={organization.id}>{organization.name}</option>
                ))}
              </select>

              <select
                value={requestRole}
                onChange={(event) => setRequestRole(event.target.value)}
                className={inputClass}
              >
                <option value="">Все роли</option>
                <option value="REGION_ADMIN">Администратор региона</option>
                <option value="MSU_ADMIN">Администратор МСУ</option>
                <option value="OO_ADMIN">Администратор ОО</option>
                <option value="MENTOR">Наставник</option>
                <option value="MENTEE">Наставляемый</option>
              </select>
            </div>

            {filteredRequestsQuery.isPending ? (
              <p className="py-8 text-sm text-slate-500">Загружаем заявки...</p>
            ) : filteredRequestsQuery.isError ? (
              <div className="py-8">
                <p role="alert" className="text-sm text-red-700">Не удалось загрузить список заявок.</p>
                <button type="button" onClick={() => void filteredRequestsQuery.refetch()} className={`${buttonSecondary} mt-3`}>Повторить</button>
              </div>
            ) : (filteredRequestsQuery.data?.content ?? []).length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500">По выбранным фильтрам заявок нет.</p>
            ) : (
              <>
                <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {(filteredRequestsQuery.data?.content ?? []).map((admin) => (
                    <UserRequestCard
                      key={admin.id}
                      user={admin}
                      icon={<Users size={22} />}
                      roleLabel={
                        admin.role === "REGION_ADMIN" ? "Администратор региона"
                        : admin.role === "MSU_ADMIN" ? "Администратор МСУ"
                        : admin.role === "OO_ADMIN" ? "Администратор образовательной организации"
                        : admin.role === "MENTOR" ? "Наставник" : "Наставляемый"
                      }
                      details={[
                        ...(admin.msuName ? [{ label: "Муниципальное управление", value: admin.msuName }] : []),
                        ...(admin.educationalOrganizationName ? [{ label: "Образовательная организация", value: admin.educationalOrganizationName }] : []),
                      ]}
                      pending={approvalMutation.isPending}
                      onApprove={() => approvalMutation.mutate({ id: admin.id, action: "approve" })}
                      onReject={() => approvalMutation.mutate({ id: admin.id, action: "reject" })}
                    />
                  ))}
                </div>
                {(filteredRequestsQuery.data?.totalElements ?? 0) > (filteredRequestsQuery.data?.content.length ?? 0) && (
                  <p className="mt-4 text-sm text-slate-500">
                    Показаны первые {filteredRequestsQuery.data?.content.length} заявок из {filteredRequestsQuery.data?.totalElements}.
                  </p>
                )}
              </>
            )}
          </section>
        )}

        {section === "oo-accounts" && (
          <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
            <div>
              <h3 className="font-semibold text-[#1D3557]">
                Администраторы образовательных организаций
              </h3>

              <p className="mt-1 text-sm text-slate-500">
                Управление учётными записями администраторов ОО в пределах
                твоего региона.
              </p>
            </div>

            {ooAccountsQuery.isPending ? (
              <p className="py-8 text-sm text-slate-500">
                Загружаем список администраторов ОО...
              </p>
            ) : ooAccountsQuery.isError ? (
              <div className="py-8">
                <p role="alert" className="text-sm text-red-700">
                  Не удалось загрузить список администраторов ОО.
                </p>

                <button
                  type="button"
                  onClick={() => void ooAccountsQuery.refetch()}
                  className={`${buttonSecondary} mt-3`}
                >
                  Повторить
                </button>
              </div>
            ) : allOoAdmins.length === 0 ? (
              <p className="py-10 text-sm text-slate-500">
                Администраторы ОО пока не зарегистрированы.
              </p>
            ) : (
              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {allOoAdmins.map((admin) => (
                  <UserAccountCard
                    key={admin.id}
                    user={admin}
                    icon={<Building2 size={22} />}
                    roleLabel="Администратор образовательной организации"
                    details={[
                      {
                        label: "Образовательная организация",
                        value:
                          admin.educationalOrganizationName ?? "Не указана",
                      },
                      {
                        label: "Муниципальное управление",
                        value: admin.msuName ?? "Не указано",
                      },
                    ]}
                    blockPending={blockMutation.isPending}
                    onToggleBlock={(action) =>
                      blockMutation.mutate({ id: admin.id, action })
                    }
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {section === "accounts" && (
          <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
            <div>
              <h3 className="font-semibold text-[#1D3557]">
                Администраторы МСУ
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                Учётные записи администраторов в пределах твоего региона.
              </p>
            </div>

            {accountsQuery.isPending ? (
              <p className="py-8 text-sm text-slate-500">
                Загружаем учётные записи...
              </p>
            ) : accountsQuery.isError ? (
              <div className="py-8">
                <p role="alert" className="text-sm text-red-700">
                  Не удалось загрузить список администраторов МСУ.
                </p>

                <button
                  type="button"
                  onClick={() => void accountsQuery.refetch()}
                  className={`${buttonSecondary} mt-3`}
                >
                  Повторить
                </button>
              </div>
            ) : allAdmins.length === 0 ? (
              <p className="py-10 text-sm text-slate-500">
                Администраторы МСУ пока не зарегистрированы.
              </p>
            ) : (
              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {allAdmins.map((admin) => (
                  <UserAccountCard
                    key={admin.id}
                    user={admin}
                    icon={<Users size={22} />}
                    roleLabel="Администратор МСУ"
                    details={[
                      {
                        label: "Муниципальное управление",
                        value: admin.msuName ?? "Не указано",
                      },
                    ]}
                    blockPending={blockMutation.isPending}
                    onToggleBlock={(action) =>
                      blockMutation.mutate({ id: admin.id, action })
                    }
                  />
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  );
}

function StatCard({
  title,
  value,
  description,
  icon,
}: {
  title: string;
  value: number | string;
  description: string;
  icon: React.ReactNode;
}) {
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-200/30">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm text-slate-500">{title}</p>
          <p className="mt-3 text-3xl font-semibold tracking-tight text-[#1D3557]">
            {value}
          </p>
        </div>
        <div className="rounded-xl bg-[#E8F0F5] p-3 text-[#457B9D]">{icon}</div>
      </div>
      <p className="mt-3 text-xs leading-5 text-slate-500">{description}</p>
    </article>
  );
}
