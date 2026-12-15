"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  X,
  RefreshCw,
  Users,
  ClipboardCheck,
  UserRound,
} from "lucide-react";
import { Dialog } from "radix-ui";
import { toast } from "sonner";

import { apiFetch, ApiError } from "@/lib/api-client";
import { useAuthStore } from "@/store/auth-store";
import { useDashboardShell } from "@/components/dashboard/dashboard-shell-context";
import { DashboardPageHeader } from "@/components/dashboard/dashboard-page-header";
import { ProfileCompletionSection } from "@/components/dashboard/profile-completion-section";
import { ProfileValuesList } from "@/components/dashboard/profile-values-list";

type MentorshipStatus =
  "PENDING" | "ACCEPTED" | "REJECTED" | "ENDED" | "EXPIRED";

type Mentorship = {
  id: number;
  mentorId: number;
  mentorFirstName: string;
  mentorLastName: string;
  mentorMiddleName: string | null;
  menteeId: number;
  menteeFirstName: string;
  menteeLastName: string;
  menteeMiddleName: string | null;
  academicYearId: number;
  academicYearName: string;
  status: MentorshipStatus;
  createdAt: string;
  startedAt: string | null;
  endedAt: string | null;
  mentorEducationalOrganizationName: string | null;
  menteeEducationalOrganizationName: string | null;
};

type AcademicYear = {
  id: number;
  name: string;
  startDate: string;
  endDate: string;
  status: "PLANNED" | "ACTIVE" | "COMPLETED";
};

type MentorParticipation = {
  academicYearId: number;
  academicYearName: string;
  startDate: string;
  endDate: string;
  participated: boolean;
};

type MenteeProfile = {
  id: number;
  firstName: string;
  lastName: string;
  middleName: string | null;
  birthDate: string | null;
  regionName: string | null;
  msuName: string | null;
  educationalOrganizationName: string | null;
  mentorship: Mentorship;
  profileValues: ProfileValue[];
};

type ProfileValue = {
  id: number;
  profileFieldId: number;
  profileFieldName: string;
  fieldType:
    | "TEXT"
    | "TEXTAREA"
    | "NUMBER"
    | "DATE"
    | "BOOLEAN"
    | "SELECT"
    | "MULTISELECT";
  valueText: string | null;
  valueNumber: number | null;
  valueBoolean: boolean | null;
  valueDate: string | null;
  selectedOptions: {
    id: number;
    value: string;
    label: string;
  }[];
};

type ProfileFieldType =
  | "TEXT"
  | "TEXTAREA"
  | "NUMBER"
  | "DATE"
  | "BOOLEAN"
  | "SELECT"
  | "MULTISELECT";

type ProfileFormField = {
  field: {
    id: number;
    name: string;
    fieldType: ProfileFieldType;
    roles: {
      roleCode: string;
      required: boolean;
      sortOrder: number;
    }[];
  };
  savedValue: {
    valueText: string | null;
    valueNumber: number | null;
    valueBoolean: boolean | null;
    valueDate: string | null;
    selectedOptions: {
      id: number;
      value: string;
      label: string;
    }[];
  } | null;
};

type DecisionRequest = {
  decision: "ACCEPT" | "REJECT";
  comment?: string;
};

function errorMessage(error: unknown) {
  if (error instanceof ApiError || error instanceof Error) {
    return error.message;
  }

  return "Произошла непредвиденная ошибка.";
}

function fullName(item: Mentorship) {
  return [item.menteeLastName, item.menteeFirstName, item.menteeMiddleName]
    .filter(Boolean)
    .join(" ");
}

function formatDate(value: string) {
  // LocalDate (например, 2026-11-13) форматируем без преобразования часового пояса.
  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);

  if (dateOnlyMatch) {
    const [, year, month, day] = dateOnlyMatch;

    const date = new Date(Number(year), Number(month) - 1, Number(day));

    return date.toLocaleDateString("ru-RU");
  }

  // Instant и другие значения с временем форматируем как обычную дату.
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleDateString("ru-RU");
}

function formatProfileValue(item: ProfileValue): string {
  switch (item.fieldType) {
    case "TEXT":
    case "TEXTAREA":
      return item.valueText?.trim() || "Не заполнено";

    case "NUMBER":
      return item.valueNumber !== null && item.valueNumber !== undefined
        ? String(item.valueNumber)
        : "Не заполнено";

    case "DATE":
      return item.valueDate ? formatDate(item.valueDate) : "Не заполнено";

    case "BOOLEAN":
      if (item.valueBoolean === null || item.valueBoolean === undefined) {
        return "Не заполнено";
      }

      return item.valueBoolean ? "Да" : "Нет";

    case "SELECT":
    case "MULTISELECT":
      return item.selectedOptions?.length
        ? item.selectedOptions.map((option) => option.label).join(", ")
        : "Не заполнено";

    default:
      return "Не заполнено";
  }
}

function hasProfileValue(item: ProfileFormField): boolean {
  const saved = item.savedValue;

  if (!saved) {
    return false;
  }

  switch (item.field.fieldType) {
    case "TEXT":
    case "TEXTAREA":
      return Boolean(saved.valueText?.trim());

    case "NUMBER":
      return saved.valueNumber !== null && saved.valueNumber !== undefined;

    case "BOOLEAN":
      return saved.valueBoolean !== null && saved.valueBoolean !== undefined;

    case "DATE":
      return Boolean(saved.valueDate);

    case "SELECT":
    case "MULTISELECT":
      return Boolean(saved.selectedOptions?.length);

    default:
      return false;
  }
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
    <article className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm text-slate-500">{title}</p>
          <p className="mt-3 text-3xl font-semibold text-[#1D3557]">{value}</p>
        </div>

        <div className="rounded-xl bg-[#E8F0F5] p-3 text-[#457B9D]">{icon}</div>
      </div>

      <p className="mt-3 text-xs leading-5 text-slate-500">{description}</p>
    </article>
  );
}

export function MentorDashboard() {
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const { section, setSection } = useDashboardShell();

  const [selectedRequestId, setSelectedRequestId] = useState<number | null>(
    null,
  );
  const [selectedRequestProfileId, setSelectedRequestProfileId] = useState<
    number | null
  >(null);
  const [selectedMenteeId, setSelectedMenteeId] = useState<number | null>(null);

  const [endingMentorshipId, setEndingMentorshipId] = useState<number | null>(
    null,
  );

  const [endReason, setEndReason] = useState("");
  const [selectedAcademicYearId, setSelectedAcademicYearId] = useState<
    number | null
  >(null);

  const router = useRouter();

  const profileQuery = useQuery({
    queryKey: ["profile", "my-form", user?.id],
    queryFn: () => apiFetch<ProfileFormField[]>("/api/profile-values/my-form"),
    enabled: user?.role === "MENTOR",
  });

  const academicYearsQuery = useQuery({
    queryKey: ["academic-years", "available", user?.id],
    queryFn: () => apiFetch<AcademicYear[]>("/api/academic-years/available"),
    enabled: user?.role === "MENTOR",
  });

  const participationQuery = useQuery({
    queryKey: ["mentor", user?.id, "participation"],
    queryFn: () =>
      apiFetch<MentorParticipation>("/api/mentor/participation/current"),
    enabled: user?.role === "MENTOR",
  });

  const participationMutation = useMutation({
    mutationFn: (participated: boolean) =>
      apiFetch<MentorParticipation>("/api/mentor/participation/current", {
        method: "PUT",
        body: JSON.stringify({ participated }),
      }),

    onSuccess: (data) => {
      queryClient.setQueryData(["mentor", user?.id, "participation"], data);

      toast.success(
        data.participated
          ? "Участие в учебном году подтверждено."
          : "Подтверждение участия отменено.",
      );
    },

    onError: (error) => {
      toast.error("Не удалось изменить подтверждение участия", {
        description: errorMessage(error),
      });
    },
  });

  // Если пользователь ещё не выбрал год,
  // по умолчанию используем первый год из отсортированного списка.
  const academicYears = academicYearsQuery.data ?? [];

  const activeAcademicYearId =
    selectedAcademicYearId ?? academicYears[0]?.id ?? null;

  const selectedAcademicYear = academicYears.find(
    (year) => year.id === activeAcademicYearId,
  );

  const requestsQuery = useQuery({
    queryKey: ["mentor", user?.id, "requests", activeAcademicYearId],
    queryFn: () =>
      apiFetch<Mentorship[]>("/api/mentor/mentorship-assignments", {
        params: {
          academicYearId: activeAcademicYearId!,
        },
      }),
    enabled: user?.role === "MENTOR" && activeAcademicYearId !== null,
  });

  const menteesQuery = useQuery({
    queryKey: ["mentor", user?.id, "mentees", activeAcademicYearId],
    queryFn: () =>
      apiFetch<Mentorship[]>("/api/mentor/mentees", {
        params: {
          academicYearId: activeAcademicYearId!,
        },
      }),
    enabled: user?.role === "MENTOR" && activeAcademicYearId !== null,
  });

  // Загружаем полную историю назначений наставника за все учебные годы.
  const mentorshipHistoryQuery = useQuery({
    queryKey: ["mentor", user?.id, "mentorship-history"],
    queryFn: () => apiFetch<Mentorship[]>("/api/mentor/mentees/history"),
    enabled: user?.role === "MENTOR",
  });

  const menteeProfileQuery = useQuery({
    queryKey: [
      "mentor",
      user?.id,
      "mentee-profile",
      selectedMenteeId,
      activeAcademicYearId,
    ],
    queryFn: () =>
      apiFetch<MenteeProfile>(`/api/mentor/mentees/${selectedMenteeId}`, {
        params: {
          academicYearId: activeAcademicYearId!,
        },
      }),
    enabled:
      user?.role === "MENTOR" &&
      selectedMenteeId !== null &&
      activeAcademicYearId !== null,
  });

  const pendingMenteeProfileQuery = useQuery({
    queryKey: [
      "mentor",
      user?.id,
      "pending-mentee-profile",
      selectedRequestProfileId,
    ],
    queryFn: () =>
      apiFetch<MenteeProfile>(
        `/api/mentor/mentorship-assignments/${selectedRequestProfileId}/mentee-profile`,
      ),
    enabled: user?.role === "MENTOR" && selectedRequestProfileId !== null,
  });

  const invalidateDashboard = async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ["mentor", user?.id, "requests", activeAcademicYearId],
      }),
      queryClient.invalidateQueries({
        queryKey: ["mentor", user?.id, "mentees", activeAcademicYearId],
      }),
    ]);
  };

  const decisionMutation = useMutation({
    mutationFn: ({ id, request }: { id: number; request: DecisionRequest }) =>
      apiFetch<Mentorship>(
        `/api/mentor/mentorship-assignments/${id}/decision`,
        {
          method: "PATCH",
          body: JSON.stringify(request),
        },
      ),

    onSuccess: async (_, variables) => {
      const willReachLimit =
        variables.request.decision === "ACCEPT" && mentees.length === 2;

      if (willReachLimit) {
        toast.success("Предложение принято.", {
          description:
            "Вы достигли лимита в три наставляемых. Остальные ожидающие предложения автоматически отклонены.",
          duration: 6000,
        });
      } else {
        toast.success(
          variables.request.decision === "ACCEPT"
            ? "Предложение принято."
            : "Предложение отклонено.",
        );
      }

      setSelectedRequestId(null);
      await invalidateDashboard();
    },

    onError: (error) => {
      toast.error("Не удалось обработать предложение", {
        description: errorMessage(error),
      });
    },
  });

  const endMentorshipMutation = useMutation({
    mutationFn: ({ id, reason }: { id: number; reason: string }) =>
      apiFetch<Mentorship>(`/api/mentor/mentorship-assignments/${id}/end`, {
        method: "PATCH",
        body: JSON.stringify({ reason }),
      }),

    onSuccess: async () => {
      toast.success("Наставничество завершено.");

      setEndingMentorshipId(null);
      setEndReason("");
      setSelectedMenteeId(null);

      await invalidateDashboard();
    },

    onError: (error) => {
      toast.error("Не удалось завершить наставничество", {
        description: errorMessage(error),
      });
    },
  });

  const requests = requestsQuery.data ?? [];
  const mentees = menteesQuery.data ?? [];
  const profileFields = profileQuery.data ?? [];

  const requiredProfileFields = profileFields.filter((item) =>
    item.field.roles.some(
      (role) => role.roleCode === "MENTOR" && role.required,
    ),
  );

  const completedRequiredProfileFields =
    requiredProfileFields.filter(hasProfileValue).length;

  const completedProfileFields = profileFields.filter(hasProfileValue).length;

  const profileStatus = profileQuery.isPending
    ? "Загружаем анкету"
    : profileQuery.isError
      ? "Не удалось загрузить"
      : profileFields.length === 0
        ? "Поля не настроены"
        : requiredProfileFields.length === 0
          ? "Можно заполнить"
          : completedRequiredProfileFields === requiredProfileFields.length
            ? "Обязательные поля заполнены"
            : "Требуется заполнение";

  const isLoading = requestsQuery.isPending || menteesQuery.isPending;

  const isRefreshing = requestsQuery.isFetching || menteesQuery.isFetching;

  const hasError = requestsQuery.isError || menteesQuery.isError;

  async function refreshDashboard() {
    await invalidateDashboard();
  }

  return (
    <main className="min-h-[calc(100vh-4rem)] bg-[#F8F9FA] text-slate-900">
      <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-8">
        <DashboardPageHeader
          title="Кабинет наставника"
          description="Работа с предложениями наставничества и наставляемыми."
          action={
            <button
              type="button"
              onClick={() => void refreshDashboard()}
              disabled={isRefreshing}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw
                size={17}
                className={isRefreshing ? "animate-spin" : ""}
              />
              Обновить
            </button>
          }
        />

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-semibold text-[#1D3557]">
                Участие в текущем учебном году
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Подтвердите участие, чтобы появляться в подборе наставников и
                получать новые назначения.
              </p>
            </div>

            {participationQuery.isPending ? (
              <p className="text-sm text-slate-500">Загружаем информацию...</p>
            ) : participationQuery.isError ? (
              <button
                type="button"
                onClick={() => void participationQuery.refetch()}
                className="text-sm font-medium text-red-600 hover:underline"
              >
                Не удалось загрузить. Повторить
              </button>
            ) : participationQuery.data ? (
              <label className="flex cursor-pointer items-center gap-3">
                <input
                  type="checkbox"
                  checked={participationQuery.data.participated}
                  disabled={participationMutation.isPending}
                  onChange={(event) =>
                    participationMutation.mutate(event.target.checked)
                  }
                  className="h-5 w-5 rounded border-slate-300 text-[#457B9D] focus:ring-[#457B9D]"
                />

                <span className="text-sm font-medium text-slate-700">
                  {participationQuery.data.participated
                    ? "Участие подтверждено"
                    : "Подтвердить участие"}
                </span>
              </label>
            ) : null}
          </div>

          {participationQuery.data && (
            <div className="mt-4 border-t border-slate-100 pt-4">
              <p className="text-sm text-slate-600">
                Учебный год:{" "}
                <span className="font-medium text-[#1D3557]">
                  {participationQuery.data.academicYearName}
                </span>
              </p>

              <p className="mt-1 text-xs text-slate-500">
                Период: {formatDate(participationQuery.data.startDate)}
                {" — "}
                {formatDate(participationQuery.data.endDate)}
              </p>

              <p className="mt-3 text-xs text-slate-500">
                Для участия в подборе необходимо подтвердить свое участие в роли
                наставника в текущем учебном году.
              </p>
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-semibold text-[#1D3557]">Учебный год</h2>

              <p className="mt-1 text-sm text-slate-500">
                Выберите год, данные которого хотите просмотреть.
              </p>
            </div>

            {academicYearsQuery.isPending ? (
              <p className="text-sm text-slate-500">
                Загружаем учебные годы...
              </p>
            ) : academicYearsQuery.isError ? (
              <button
                type="button"
                onClick={() => void academicYearsQuery.refetch()}
                className="text-sm font-medium text-red-600 hover:underline"
              >
                Не удалось загрузить годы. Повторить
              </button>
            ) : academicYears.length === 0 ? (
              <p className="text-sm text-slate-500">
                Доступных учебных годов пока нет.
              </p>
            ) : (
              <select
                value={activeAcademicYearId ?? ""}
                onChange={(event) => {
                  const value = event.target.value;
                  setSelectedAcademicYearId(value ? Number(value) : null);
                  setSelectedMenteeId(null);
                  setSelectedRequestId(null);
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-[#457B9D] sm:w-64"
              >
                {academicYears.map((year) => (
                  <option key={year.id} value={year.id}>
                    {year.name}
                    {year.status === "ACTIVE" ? " (текущий)" : ""}
                  </option>
                ))}
              </select>
            )}
          </div>

          {selectedAcademicYear &&
            selectedAcademicYear.status === "COMPLETED" && (
              <p className="mt-3 rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
                Вы просматриваете завершённый учебный год. Новые назначения
                создавать нельзя, но просмотр и обработка существующих заявок
                доступны.
              </p>
            )}
        </section>

        {section === "overview" && (
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <StatCard
              title="Новые предложения"
              value={isLoading ? "—" : requests.length}
              description="Предложения, ожидающие вашего решения."
              icon={<ClipboardCheck size={21} />}
            />

            <StatCard
              title="Действующие наставляемые"
              value={isLoading ? "—" : mentees.length}
              description="Наставляемые, с которыми уже начата работа."
              icon={<Users size={21} />}
            />

            <StatCard
              title="Свободные места"
              value={isLoading ? "—" : Math.max(0, 3 - mentees.length)}
              description="Количество оставшихся мест из трёх возможных."
              icon={<UserRound size={21} />}
            />
          </section>
        )}

        {section === "overview" && (
          <ProfileCompletionSection
            totalFields={profileFields.length}
            completedFields={completedProfileFields}
            requiredFields={requiredProfileFields.length}
            completedRequiredFields={completedRequiredProfileFields}
            status={profileStatus}
            isLoading={profileQuery.isPending}
            isError={profileQuery.isError}
            onRetry={() => void profileQuery.refetch()}
            onOpenProfile={() => router.push("/dashboard/profile")}
          />
        )}

        {hasError && (
          <section className="rounded-xl border border-red-200 bg-white p-5">
            <p className="text-sm text-red-700">
              Не удалось загрузить данные кабинета.
            </p>
            <button
              type="button"
              onClick={() => void refreshDashboard()}
              className="mt-3 text-sm font-medium text-[#457B9D] hover:underline"
            >
              Повторить загрузку
            </button>
          </section>
        )}

        {section === "overview" && (
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="font-semibold text-[#1D3557]">
              Последние предложения
            </h2>

            {requestsQuery.isPending ? (
              <p className="mt-4 text-sm text-slate-500">
                Загружаем предложения наставничества...
              </p>
            ) : requests.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500">
                Новых предложений наставничества нет.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {requests.slice(0, 3).map((item) => (
                  <div
                    key={item.id}
                    className="rounded-lg border border-slate-200 p-4"
                  >
                    <p className="font-medium text-[#1D3557]">
                      {fullName(item)}
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                      Учебный год: {item.academicYearName}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {section === "mentor-requests" && (
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="font-semibold text-[#1D3557]">
              Предложения наставничества
            </h2>

            {requestsQuery.isPending ? (
              <p className="mt-4 text-sm text-slate-500">
                Загружаем предложения наставничества...
              </p>
            ) : requests.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500">
                Предложений, ожидающих вашего решения, нет.
              </p>
            ) : (
              <div className="mt-4 grid gap-4 lg:grid-cols-2">
                {requests.map((item) => (
                  <article
                    key={item.id}
                    className="rounded-xl border border-slate-200 p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="font-semibold text-[#1D3557]">
                          {fullName(item)}
                        </h3>
                        <p className="mt-1 text-sm text-slate-500">
                          {item.menteeEducationalOrganizationName ??
                            "ОО не указана"}
                        </p>
                      </div>

                      <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800">
                        Ожидает решения
                      </span>
                    </div>

                    <div className="mt-4 space-y-1 text-sm text-slate-600">
                      <p>Учебный год: {item.academicYearName}</p>
                      <p>Дата предложения: {formatDate(item.createdAt)}</p>
                    </div>

                    <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => setSelectedRequestProfileId(item.id)}
                        className="col-span-full inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#457B9D]/30 bg-[#457B9D]/5 px-4 py-2 text-sm font-medium text-[#1D3557] hover:bg-[#457B9D]/10"
                      >
                        <UserRound size={16} />
                        Посмотреть анкету
                      </button>
                      <button
                        type="button"
                        disabled={
                          decisionMutation.isPending ||
                          selectedAcademicYear?.status !== "ACTIVE"
                        }
                        onClick={() =>
                          decisionMutation.mutate({
                            id: item.id,
                            request: { decision: "ACCEPT" },
                          })
                        }
                        className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#1D3557] px-4 py-2 text-sm font-medium text-white hover:bg-[#27476f] disabled:opacity-50"
                      >
                        <Check size={16} />
                        Принять
                      </button>

                      <button
                        type="button"
                        disabled={decisionMutation.isPending}
                        onClick={() => setSelectedRequestId(item.id)}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                      >
                        <X size={16} />
                        Отклонить
                      </button>
                    </div>

                    {selectedRequestId === item.id && (
                      <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-4">
                        <p className="text-sm text-red-800">
                          Вы действительно хотите отклонить предложение?
                        </p>

                        <div className="mt-3 flex gap-2">
                          <button
                            type="button"
                            disabled={decisionMutation.isPending}
                            onClick={() =>
                              decisionMutation.mutate({
                                id: item.id,
                                request: { decision: "REJECT" },
                              })
                            }
                            className="rounded-lg bg-red-600 px-3 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
                          >
                            Подтвердить
                          </button>

                          <button
                            type="button"
                            onClick={() => setSelectedRequestId(null)}
                            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700"
                          >
                            Отмена
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {section === "mentor-requests" && (
          <Dialog.Root
            open={selectedRequestProfileId !== null}
            onOpenChange={(open) => {
              if (!open) {
                setSelectedRequestProfileId(null);
              }
            }}
          >
            <Dialog.Portal>
              <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm" />

              <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[90vh] w-[calc(100%-2rem)] max-w-3xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-slate-200 bg-[#F8F9FA] p-5 shadow-2xl sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <Dialog.Title className="text-lg font-semibold text-[#1D3557]">
                      Анкета наставляемого
                    </Dialog.Title>

                    <p className="mt-1 text-sm text-slate-500">
                      Информация о пользователе и заполненные профильные поля.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedRequestProfileId(null)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
                  >
                    Закрыть
                  </button>
                </div>

                {pendingMenteeProfileQuery.isPending && (
                  <p className="mt-5 text-sm text-slate-500">
                    Загружаем анкету...
                  </p>
                )}

                {pendingMenteeProfileQuery.isError && (
                  <div className="mt-5 rounded-lg border border-red-200 bg-red-50 p-4">
                    <p className="text-sm text-red-700">
                      Не удалось загрузить анкету наставляемого.
                    </p>

                    <button
                      type="button"
                      onClick={() => void pendingMenteeProfileQuery.refetch()}
                      className="mt-2 text-sm font-medium text-[#457B9D] hover:underline"
                    >
                      Повторить загрузку
                    </button>
                  </div>
                )}

                {pendingMenteeProfileQuery.data && (
                  <div className="mt-5 space-y-5">
                    {(() => {
                      const profile = pendingMenteeProfileQuery.data;

                      return (
                        <>
                          <section className="rounded-xl border border-slate-200 bg-white p-5">
                            <h3 className="font-semibold text-[#1D3557]">
                              Основная информация
                            </h3>

                            <div className="mt-4 grid gap-4 sm:grid-cols-2">
                              <div>
                                <p className="text-xs text-slate-500">ФИО</p>
                                <p className="mt-1 text-sm font-medium text-slate-800">
                                  {[
                                    profile.lastName,
                                    profile.firstName,
                                    profile.middleName,
                                  ]
                                    .filter(Boolean)
                                    .join(" ")}
                                </p>
                              </div>

                              <div>
                                <p className="text-xs text-slate-500">
                                  Дата рождения
                                </p>
                                <p className="mt-1 text-sm font-medium text-slate-800">
                                  {profile.birthDate
                                    ? formatDate(profile.birthDate)
                                    : "Не указана"}
                                </p>
                              </div>
                            </div>
                          </section>

                          <section className="rounded-xl border border-slate-200 bg-white p-5">
                            <h3 className="font-semibold text-[#1D3557]">
                              Организационная принадлежность
                            </h3>

                            <div className="mt-4 grid gap-4 sm:grid-cols-2">
                              <div>
                                <p className="text-xs text-slate-500">Регион</p>
                                <p className="mt-1 text-sm font-medium text-slate-800">
                                  {profile.regionName ?? "Не указан"}
                                </p>
                              </div>

                              <div>
                                <p className="text-xs text-slate-500">МСУ</p>
                                <p className="mt-1 text-sm font-medium text-slate-800">
                                  {profile.msuName ?? "Не указано"}
                                </p>
                              </div>

                              <div>
                                <p className="text-xs text-slate-500">
                                  Образовательная организация
                                </p>
                                <p className="mt-1 text-sm font-medium text-slate-800">
                                  {profile.educationalOrganizationName ??
                                    "Не указана"}
                                </p>
                              </div>
                            </div>
                          </section>

                          <section className="rounded-xl border border-slate-200 bg-white p-5">
                            <h3 className="font-semibold text-[#1D3557]">
                              Профильные поля
                            </h3>

                            <ProfileValuesList
                              items={profile.profileValues}
                              getValue={formatProfileValue}
                              emptyMessage="Наставляемый пока не заполнил профильные поля."
                            />
                          </section>
                        </>
                      );
                    })()}
                  </div>
                )}
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        )}

        {section === "mentees" && (
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="font-semibold text-[#1D3557]">Мои наставляемые</h2>

            {menteesQuery.isPending ? (
              <p className="mt-4 text-sm text-slate-500">
                Загружаем список наставляемых...
              </p>
            ) : mentees.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500">
                Действующих наставляемых пока нет.
              </p>
            ) : (
              <div className="mt-4 grid gap-4 lg:grid-cols-2">
                {mentees.map((item, index) => (
                  <article
                    key={item.id}
                    className="flex h-full min-w-0 flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-[#457B9D]/50 hover:shadow-md"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="space-y-3">
                        <div className="min-w-0">
                          <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                            Наставляемый №{index + 1}
                          </p>

                          <h3 className="mt-2 wrap-anywhere font-semibold leading-6 text-[#1D3557]">
                            {fullName(item)}
                          </h3>
                        </div>

                        <span className="inline-flex rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700">
                          Наставничество действует
                        </span>
                      </div>

                      <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
                        <div>
                          <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                            Образовательная организация
                          </p>
                          <p className="mt-1 wrap-break-words text-sm font-medium text-slate-700">
                            {item.menteeEducationalOrganizationName ??
                              "Не указана"}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                            Учебный год
                          </p>
                          <p className="mt-1 text-sm font-medium text-slate-700">
                            {item.academicYearName}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                            Начало наставничества
                          </p>
                          <p className="mt-1 text-sm font-medium text-slate-700">
                            {item.startedAt ? formatDate(item.startedAt) : "—"}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="mt-auto flex flex-col gap-2 border-t border-slate-100 pt-4">
                      <button
                        type="button"
                        onClick={() => setSelectedMenteeId(item.menteeId)}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#1D3557] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#27476f]"
                      >
                        <UserRound size={16} />
                        Посмотреть анкету
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          router.push(
                            `/dashboard/mentorships/${item.id}/program`,
                          )
                        }
                        className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#457B9D]/30 bg-[#457B9D]/5 px-4 py-2.5 text-sm font-medium text-[#1D3557] transition hover:bg-[#457B9D]/10"
                      >
                        Открыть программу ППН
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setEndingMentorshipId(item.id);
                          setEndReason("");
                        }}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-red-200 bg-white px-4 py-2.5 text-sm font-medium text-red-700 transition hover:bg-red-50"
                      >
                        <X size={16} />
                        Завершить наставничество
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {section === "mentees" && (
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <div>
              <h2 className="font-semibold text-[#1D3557]">
                История наставничества
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Все назначения за текущий и предыдущие учебные годы.
              </p>
            </div>

            {mentorshipHistoryQuery.isPending ? (
              <p className="mt-4 text-sm text-slate-500">
                Загружаем историю наставничества...
              </p>
            ) : mentorshipHistoryQuery.isError ? (
              <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-4">
                <p className="text-sm text-red-700">
                  Не удалось загрузить историю наставничества.
                </p>
                <button
                  type="button"
                  onClick={() => void mentorshipHistoryQuery.refetch()}
                  className="mt-2 text-sm font-medium text-[#457B9D] hover:underline"
                >
                  Повторить загрузку
                </button>
              </div>
            ) : (
              (() => {
                // Действующие назначения текущего года уже показаны выше.
                const history = (mentorshipHistoryQuery.data ?? []).filter(
                  (item) =>
                    !(
                      item.academicYearId === activeAcademicYearId &&
                      item.status === "ACCEPTED"
                    ),
                );

                const statusConfig: Record<
                  MentorshipStatus,
                  { label: string; className: string }
                > = {
                  PENDING: {
                    label: "Ожидает решения",
                    className: "bg-amber-50 text-amber-800",
                  },
                  ACCEPTED: {
                    label: "Действует",
                    className: "bg-emerald-50 text-emerald-700",
                  },
                  REJECTED: {
                    label: "Отклонено",
                    className: "bg-red-50 text-red-700",
                  },
                  ENDED: {
                    label: "Завершено",
                    className: "bg-slate-100 text-slate-700",
                  },
                  EXPIRED: {
                    label: "Истекло",
                    className: "bg-orange-50 text-orange-700",
                  },
                };

                if (history.length === 0) {
                  return (
                    <p className="mt-4 text-sm text-slate-500">
                      История назначений пока пуста.
                    </p>
                  );
                }

                return (
                  <div className="mt-4 space-y-3">
                    {history.map((item) => {
                      const status = statusConfig[item.status];

                      return (
                        <article
                          key={item.id}
                          className="flex flex-col gap-4 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0">
                            <h3 className="font-semibold text-[#1D3557]">
                              {fullName(item)}
                            </h3>

                            <p className="mt-1 text-sm text-slate-500">
                              {item.menteeEducationalOrganizationName ??
                                "Образовательная организация не указана"}
                            </p>

                            <div className="mt-3 flex flex-wrap items-center gap-2">
                              <span className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                                {item.academicYearName}
                              </span>

                              <span
                                className={`rounded-full px-3 py-1 text-xs font-medium ${status.className}`}
                              >
                                {status.label}
                              </span>
                            </div>

                            <p className="mt-2 text-xs text-slate-500">
                              Назначение: {formatDate(item.createdAt)}
                              {item.endedAt
                                ? ` · Завершено: ${formatDate(item.endedAt)}`
                                : ""}
                            </p>
                          </div>

                          {(item.status === "ACCEPTED" ||
                            item.status === "ENDED") && (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedAcademicYearId(item.academicYearId);
                                setSelectedMenteeId(item.menteeId);
                              }}
                              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-[#457B9D]/30 bg-[#457B9D]/5 px-4 py-2.5 text-sm font-medium text-[#1D3557] transition hover:bg-[#457B9D]/10"
                            >
                              <UserRound size={16} />
                              Посмотреть анкету
                            </button>
                          )}
                        </article>
                      );
                    })}
                  </div>
                );
              })()
            )}
          </section>
        )}

        {section === "mentees" && (
          <Dialog.Root
            open={selectedMenteeId !== null}
            onOpenChange={(open) => {
              if (!open) {
                setSelectedMenteeId(null);
              }
            }}
          >
            <Dialog.Portal>
              <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm" />

              <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[90vh] w-[calc(100%-2rem)] max-w-3xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-slate-200 bg-[#F8F9FA] p-5 shadow-2xl sm:p-6">
                <section>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <Dialog.Title className="text-lg font-semibold text-[#1D3557]">
                        Анкета наставляемого
                      </Dialog.Title>

                      <p className="mt-1 text-sm text-slate-500">
                        Личная информация и заполненные профильные поля.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedMenteeId(null)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
                    >
                      Закрыть
                    </button>
                  </div>

                  {menteeProfileQuery.isPending && (
                    <p className="mt-5 text-sm text-slate-500">
                      Загружаем анкету...
                    </p>
                  )}

                  {menteeProfileQuery.isError && (
                    <div className="mt-5 rounded-lg border border-red-200 bg-red-50 p-4">
                      <p className="text-sm text-red-700">
                        Не удалось загрузить анкету наставляемого.
                      </p>

                      <button
                        type="button"
                        onClick={() => void menteeProfileQuery.refetch()}
                        className="mt-2 text-sm font-medium text-[#457B9D] hover:underline"
                      >
                        Повторить загрузку
                      </button>
                    </div>
                  )}

                  {menteeProfileQuery.data && (
                    <div className="mt-5 space-y-6">
                      {(() => {
                        const profile = menteeProfileQuery.data;

                        return (
                          <>
                            <div>
                              <h3 className="font-semibold text-[#1D3557]">
                                Основная информация
                              </h3>

                              <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                                <div>
                                  <p className="text-xs text-slate-500">ФИО</p>
                                  <p className="mt-1 text-sm font-medium text-slate-800">
                                    {[
                                      profile.lastName,
                                      profile.firstName,
                                      profile.middleName,
                                    ]
                                      .filter(Boolean)
                                      .join(" ")}
                                  </p>
                                </div>

                                <div>
                                  <p className="text-xs text-slate-500">
                                    Дата рождения
                                  </p>
                                  <p className="mt-1 text-sm font-medium text-slate-800">
                                    {profile.birthDate
                                      ? formatDate(profile.birthDate)
                                      : "Не указана"}
                                  </p>
                                </div>

                                <div>
                                  <p className="text-xs text-slate-500">
                                    Учебный год
                                  </p>
                                  <p className="mt-1 text-sm font-medium text-slate-800">
                                    {profile.mentorship.academicYearName}
                                  </p>
                                </div>

                                <div>
                                  <p className="text-xs text-slate-500">
                                    Начало наставничества
                                  </p>
                                  <p className="mt-1 text-sm font-medium text-slate-800">
                                    {profile.mentorship.startedAt
                                      ? formatDate(profile.mentorship.startedAt)
                                      : "—"}
                                  </p>
                                </div>
                              </div>
                            </div>

                            <div className="border-t border-slate-200 pt-5">
                              <h3 className="font-semibold text-[#1D3557]">
                                Организационная принадлежность
                              </h3>

                              <div className="mt-4 grid gap-3 md:grid-cols-3">
                                <div className="rounded-xl border border-slate-200 bg-[#F8F9FA] p-4">
                                  <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                                    Регион
                                  </p>
                                  <p className="mt-2 font-semibold text-[#1D3557]">
                                    {profile.regionName ?? "Не указан"}
                                  </p>
                                </div>

                                <div className="rounded-xl border border-slate-200 bg-[#F8F9FA] p-4">
                                  <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                                    Муниципальное образование
                                  </p>
                                  <p className="mt-2 font-semibold text-[#1D3557]">
                                    {profile.msuName ?? "Не указано"}
                                  </p>
                                </div>

                                <div className="rounded-xl border border-slate-200 bg-[#F8F9FA] p-4">
                                  <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                                    Образовательная организация
                                  </p>
                                  <p className="mt-2 font-semibold text-[#1D3557]">
                                    {profile.educationalOrganizationName ??
                                      "Не указана"}
                                  </p>
                                </div>
                              </div>
                            </div>

                            <div className="border-t border-slate-200 pt-5">
                              <h3 className="font-semibold text-[#1D3557]">
                                Профильные поля
                              </h3>

                              <ProfileValuesList
                                items={profile.profileValues}
                                getValue={formatProfileValue}
                                emptyMessage="Наставляемый пока не заполнил профильные поля."
                              />
                            </div>
                          </>
                        );
                      })()}
                    </div>
                  )}
                </section>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        )}

        {endingMentorshipId !== null && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4">
            <section className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
              <h2 className="text-lg font-semibold text-[#1D3557]">
                Завершение наставничества
              </h2>

              <p className="mt-2 text-sm leading-6 text-slate-600">
                Укажи причину завершения наставничества. После подтверждения
                назначение перейдёт в статус «Завершено».
              </p>

              <label
                htmlFor="mentorship-end-reason"
                className="mt-5 block text-sm font-medium text-slate-700"
              >
                Причина завершения
              </label>

              <textarea
                id="mentorship-end-reason"
                value={endReason}
                onChange={(event) => setEndReason(event.target.value)}
                maxLength={2000}
                rows={4}
                placeholder="Укажи причину завершения наставничества..."
                className="mt-2 w-full resize-y rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none transition focus:border-[#457B9D] focus:ring-2 focus:ring-[#457B9D]/20"
              />

              <p className="mt-1 text-right text-xs text-slate-400">
                {endReason.length} / 2000
              </p>

              <div className="mt-5 flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  disabled={endMentorshipMutation.isPending}
                  onClick={() => {
                    setEndingMentorshipId(null);
                    setEndReason("");
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Отмена
                </button>

                <button
                  type="button"
                  disabled={
                    endMentorshipMutation.isPending || !endReason.trim()
                  }
                  onClick={() => {
                    endMentorshipMutation.mutate({
                      id: endingMentorshipId,
                      reason: endReason.trim(),
                    });
                  }}
                  className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {endMentorshipMutation.isPending
                    ? "Завершение..."
                    : "Подтвердить завершение"}
                </button>
              </div>
            </section>
          </div>
        )}

        {isLoading && (
          <p className="text-sm text-slate-500">Загружаем данные кабинета...</p>
        )}
      </div>
    </main>
  );
}
