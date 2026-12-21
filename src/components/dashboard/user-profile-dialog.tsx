"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Dialog } from "radix-ui";
import {
  ChevronLeft,
  LoaderCircle,
  Mail,
  UserRound,
  Users,
  X,
} from "lucide-react";
import { ProfileValuesList } from "@/components/dashboard/profile-values-list";

import { apiFetch } from "@/lib/api-client";

type ProfileFieldType =
  | "TEXT"
  | "TEXTAREA"
  | "NUMBER"
  | "DATE"
  | "BOOLEAN"
  | "SELECT"
  | "MULTISELECT";

type ProfileValue = {
  id: number;
  profileFieldId: number;
  profileFieldName: string;
  fieldType: ProfileFieldType;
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

type UserProfile = {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  middleName: string | null;
  birthDate: string | null;
  position: string | null;
  role: string;
  accountStatus: string;
  isBlock: boolean;
  regionName: string | null;
  msuName: string | null;
  educationalOrganizationName: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  profileValues: ProfileValue[];
};

type AdminMentorship = {
  mentorshipId: number;
  academicYearId: number;
  academicYearName: string;
  status: "PENDING" | "ACCEPTED" | "ENDED" | "REJECTED" | "EXPIRED";
  createdAt: string | null;
  startedAt: string | null;
  endedAt: string | null;
  relatedUserId: number;
  relatedUserFirstName: string;
  relatedUserLastName: string;
  relatedUserMiddleName: string | null;
  relatedUserRole: string;
  relatedUserEducationalOrganizationName: string | null;
};

type UserProfileDialogProps = {
  userId: number;
  profileEndpoint?: string;
};

const roleLabels: Record<string, string> = {
  REGION_ADMIN: "Администратор региона",
  MSU_ADMIN: "Администратор МСУ",
  OO_ADMIN: "Администратор ОО",
  MENTOR: "Наставник",
  MENTEE: "Наставляемый",
};

const statusLabels: Record<string, string> = {
  PENDING: "Ожидает подтверждения",
  ACCEPTED: "Подтверждена",
  REJECTED: "Отклонена",
};

function formatDate(value: string | null) {
  if (!value) return "Не указана";

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);

  if (match) {
    return `${match[3]}.${match[2]}.${match[1]}`;
  }

  return new Intl.DateTimeFormat("ru-RU", {
    dateStyle: "medium",
  }).format(new Date(value));
}

function formatDateTime(value: string | null) {
  if (!value) return "Не указана";

  return new Intl.DateTimeFormat("ru-RU", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function getProfileValue(field: ProfileValue): string {
  switch (field.fieldType) {
    case "TEXT":
    case "TEXTAREA":
      return field.valueText || "Не заполнено";

    case "NUMBER":
      return field.valueNumber === null
        ? "Не заполнено"
        : String(field.valueNumber);

    case "DATE":
      return formatDate(field.valueDate);

    case "BOOLEAN":
      return field.valueBoolean === null
        ? "Не заполнено"
        : field.valueBoolean
          ? "Да"
          : "Нет";

    case "SELECT":
    case "MULTISELECT":
      return field.selectedOptions.length > 0
        ? field.selectedOptions.map((option) => option.label).join(", ")
        : "Не выбрано";
  }
}

export function UserProfileDialog({
  userId,
  profileEndpoint,
}: UserProfileDialogProps) {
  const [open, setOpen] = useState(false);
  const [profileStack, setProfileStack] = useState<number[]>([]);

  const currentUserId = profileStack[profileStack.length - 1] ?? userId;

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);

    if (nextOpen) {
      setProfileStack([userId]);
    } else {
      setProfileStack([]);
    }
  };

  const profileQuery = useQuery({
    queryKey: ["user-profile", currentUserId, profileEndpoint],
    queryFn: () =>
      apiFetch<UserProfile>(
        profileStack.length <= 1 && profileEndpoint
          ? profileEndpoint
          : `/api/admin/users/${currentUserId}/profile`,
      ),
    enabled: open && currentUserId > 0,
  });

  const profile = profileQuery.data;

  const mentorshipsQuery = useQuery({
    queryKey: ["admin-user-mentorships", currentUserId],
    queryFn: () =>
      apiFetch<AdminMentorship[]>(
        `/api/admin/users/${currentUserId}/mentorships`,
      ),
    enabled:
      open &&
      !!profile &&
      (profile.role === "MENTOR" || profile.role === "MENTEE"),
  });

  const mentorships = mentorshipsQuery.data ?? [];

  const handleRelatedUserClick = (relatedUserId: number) => {
    setProfileStack((previous) => [...previous, relatedUserId]);
  };

  const handleBack = () => {
    setProfileStack((previous) => previous.slice(0, -1));
  };

  const fullName = profile
    ? [profile.lastName, profile.firstName, profile.middleName]
        .filter(Boolean)
        .join(" ")
    : "";

  return (
    <Dialog.Root open={open} onOpenChange={handleOpenChange}>
      <Dialog.Trigger asChild>
        <button
          type="button"
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#457B9D]/30 bg-[#457B9D]/5 px-3 py-2.5 text-sm font-medium text-[#1D3557] transition hover:bg-[#457B9D]/10"
        >
          <UserRound size={16} />
          Подробнее о пользователе
        </button>
      </Dialog.Trigger>

      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm" />

        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 flex max-h-[90vh] w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-[#F8F9FA] shadow-2xl">
          <div className="flex items-start justify-between border-b border-slate-200 bg-white p-5 sm:p-6">
            <div>
              {profileStack.length > 1 && (
                <button
                  type="button"
                  onClick={handleBack}
                  className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-[#457B9D] transition hover:text-[#1D3557]"
                >
                  <ChevronLeft size={17} />
                  Назад
                </button>
              )}
              <Dialog.Title className="text-lg font-semibold text-[#1D3557]">
                Профиль пользователя
              </Dialog.Title>

              <Dialog.Description className="mt-1 text-sm text-slate-500">
                Подробная информация и заполненная анкета
              </Dialog.Description>
            </div>

            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Закрыть"
                className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
              >
                <X size={20} />
              </button>
            </Dialog.Close>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
            {profileQuery.isPending && (
              <div className="flex min-h-48 items-center justify-center gap-2 text-sm text-slate-500">
                <LoaderCircle size={20} className="animate-spin" />
                Загружаем профиль...
              </div>
            )}

            {profileQuery.isError && (
              <div className="py-10 text-center">
                <p className="text-sm text-red-700">
                  Не удалось загрузить профиль.
                </p>

                <button
                  type="button"
                  onClick={() => void profileQuery.refetch()}
                  className="mt-3 text-sm font-medium text-[#457B9D] underline"
                >
                  Повторить запрос
                </button>
              </div>
            )}

            {profile && (
              <div className="space-y-5">
                {/* Основная информация */}
                <section className="rounded-xl border border-slate-200 bg-white p-5">
                  <div className="flex items-start gap-4">
                    <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-[#457B9D]/10 text-[#457B9D]">
                      <UserRound size={24} />
                    </div>

                    <div className="min-w-0">
                      <h3 className="font-semibold text-[#1D3557]">
                        {fullName}
                      </h3>

                      <p className="mt-1 flex items-center gap-2 break-all text-sm text-slate-500">
                        <Mail size={14} />
                        {profile.email}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
                    <InfoItem
                      label="Роль"
                      value={roleLabels[profile.role] ?? profile.role}
                    />

                    <InfoItem
                      label="Статус учётной записи"
                      value={
                        statusLabels[profile.accountStatus] ??
                        profile.accountStatus
                      }
                    />

                    <InfoItem
                      label="Дата рождения"
                      value={formatDate(profile.birthDate)}
                    />

                    {(profile.role === "OO_ADMIN" ||
                      profile.role === "MENTOR" ||
                      profile.role === "MENTEE") && (
                      <InfoItem label="Должность" value={profile.position} />
                    )}

                    <InfoItem
                      label="Состояние аккаунта"
                      value={profile.isBlock ? "Заблокирован" : "Активен"}
                    />
                  </div>
                </section>

                {/* Организационная принадлежность */}
                <section className="rounded-xl border border-slate-200 bg-white p-5">
                  <h3 className="font-semibold text-[#1D3557]">
                    Организационная принадлежность
                  </h3>

                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <InfoItem label="Регион" value={profile.regionName} />

                    <InfoItem
                      label="Муниципальное управление"
                      value={profile.msuName}
                    />

                    <InfoItem
                      label="Образовательная организация"
                      value={profile.educationalOrganizationName}
                    />
                  </div>
                </section>

                {(profile.role === "MENTOR" || profile.role === "MENTEE") && (
                  <section className="rounded-xl border border-slate-200 bg-white p-5">
                    <div className="flex items-center gap-2">
                      <Users size={19} className="text-[#457B9D]" />

                      <h3 className="font-semibold text-[#1D3557]">
                        {profile.role === "MENTOR"
                          ? "Наставляемые"
                          : "Наставник"}
                      </h3>
                    </div>

                    {mentorshipsQuery.isPending && (
                      <div className="mt-4 flex items-center gap-2 text-sm text-slate-500">
                        <LoaderCircle size={17} className="animate-spin" />
                        Загружаем связи наставничества...
                      </div>
                    )}

                    {mentorshipsQuery.isError && (
                      <p className="mt-4 text-sm text-red-700">
                        Не удалось загрузить связи наставничества.
                      </p>
                    )}

                    {!mentorshipsQuery.isPending &&
                      !mentorshipsQuery.isError &&
                      mentorships.length === 0 && (
                        <p className="mt-4 text-sm text-slate-500">
                          Связи наставничества отсутствуют.
                        </p>
                      )}

                    {!mentorshipsQuery.isPending &&
                      !mentorshipsQuery.isError &&
                      mentorships.length > 0 && (
                        <div className="mt-4 space-y-5">
                          {Object.entries(
                            mentorships.reduce<
                              Record<string, AdminMentorship[]>
                            >((groups, mentorship) => {
                              const year = mentorship.academicYearName;

                              if (!groups[year]) {
                                groups[year] = [];
                              }

                              groups[year].push(mentorship);

                              return groups;
                            }, {}),
                          ).map(([year, items]) => (
                            <div key={year}>
                              <h4 className="mb-2 text-sm font-semibold text-slate-700">
                                Учебный год {year}
                              </h4>

                              <div className="space-y-2">
                                {items.map((mentorship) => {
                                  const relatedName = [
                                    mentorship.relatedUserLastName,
                                    mentorship.relatedUserFirstName,
                                    mentorship.relatedUserMiddleName,
                                  ]
                                    .filter(Boolean)
                                    .join(" ");

                                  const statusConfig: Record<
                                    string,
                                    { label: string; className: string }
                                  > = {
                                    PENDING: {
                                      label: "Ожидает подтверждения",
                                      className:
                                        "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
                                    },
                                    ACCEPTED: {
                                      label: "Действующая пара",
                                      className:
                                        "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
                                    },
                                    ENDED: {
                                      label: "Завершена",
                                      className:
                                        "bg-slate-100 text-slate-600 ring-1 ring-slate-200",
                                    },
                                    REJECTED: {
                                      label: "Отклонена",
                                      className:
                                        "bg-red-50 text-red-700 ring-1 ring-red-200",
                                    },
                                    EXPIRED: {
                                      label: "Истекла",
                                      className:
                                        "bg-slate-100 text-slate-600 ring-1 ring-slate-200",
                                    },
                                  };

                                  const status =
                                    statusConfig[mentorship.status];

                                  return (
                                    <button
                                      key={mentorship.mentorshipId}
                                      type="button"
                                      onClick={() =>
                                        handleRelatedUserClick(
                                          mentorship.relatedUserId,
                                        )
                                      }
                                      className="flex w-full items-center justify-between gap-3 rounded-lg border border-slate-200 p-3 text-left transition hover:border-[#457B9D]/50 hover:bg-[#457B9D]/5"
                                    >
                                      <div className="min-w-0">
                                        <p className="truncate text-sm font-medium text-[#1D3557]">
                                          {relatedName}
                                        </p>

                                        <p className="mt-1 text-xs text-slate-500">
                                          {mentorship.relatedUserEducationalOrganizationName ||
                                            "Организация не указана"}
                                        </p>

                                        <span
                                          className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${
                                            status?.className ??
                                            "bg-slate-100 text-slate-600"
                                          }`}
                                        >
                                          {status?.label ?? mentorship.status}
                                        </span>
                                      </div>

                                      <ChevronLeft
                                        size={18}
                                        className="shrink-0 rotate-180 text-slate-400"
                                      />
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                  </section>
                )}

                {/* Динамическая анкета */}
                <section className="rounded-xl border border-slate-200 bg-white p-5">
                  <h3 className="font-semibold text-[#1D3557]">
                    Анкета профиля
                  </h3>

                  <ProfileValuesList
                    items={profile.profileValues}
                    getValue={getProfileValue}
                    emptyMessage="Пользователь пока не заполнил анкету."
                    variant="rows"
                  />
                </section>

                {/* Служебная информация */}
                <section className="rounded-xl border border-slate-200 bg-white p-5">
                  <h3 className="font-semibold text-[#1D3557]">
                    Служебная информация
                  </h3>

                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <InfoItem
                      label="Дата регистрации"
                      value={formatDateTime(profile.createdAt)}
                    />

                    <InfoItem
                      label="Последнее обновление"
                      value={formatDateTime(profile.updatedAt)}
                    />
                  </div>
                </section>
              </div>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function InfoItem({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
        {label}
      </p>

      <p className="mt-1 text-sm font-medium text-slate-800">
        {value || "Не указано"}
      </p>
    </div>
  );
}
