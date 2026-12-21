"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Eye,
  EyeOff,
  KeyRound,
  LoaderCircle,
  Pencil,
  Save,
  UserRound,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { apiFetch, ApiError } from "@/lib/api-client";
import { useAuthStore } from "@/store/auth-store";

type MyProfile = {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  middleName: string | null;
  birthDate: string;
  position: string | null;
  role: string;
  accountStatus: string;
};

type UpdateProfileRequest = {
  firstName: string;
  lastName: string;
  middleName: string | null;
  birthDate: string;
  email: string;
  position: string | null;
};

type ChangePasswordRequest = {
  currentPassword: string;
  newPassword: string;
};

const inputClass =
  "mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-[#457B9D] focus:ring-2 focus:ring-[#457B9D]/20";

function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError || error instanceof Error) {
    return error.message;
  }

  return "Произошла непредвиденная ошибка.";
}

export function MyProfileSettings() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const user = useAuthStore((state) => state.user);
  const updateUser = useAuthStore((state) => state.updateUser);
  const clearAuth = useAuthStore((state) => state.clearAuth);

  const [isEditing, setIsEditing] = useState(false);

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [middleName, setMiddleName] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [position, setPosition] = useState("");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [isChangingPassword, setIsChangingPassword] = useState(false);

  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [email, setEmail] = useState("");

  const profileQuery = useQuery({
    queryKey: ["profile", "me"],
    queryFn: () => apiFetch<MyProfile>("/api/users/me"),
    enabled: Boolean(user),
  });

  const profile = profileQuery.data;

  useEffect(() => {
    if (!profile) return;

    setFirstName(profile.firstName);
    setLastName(profile.lastName);
    setMiddleName(profile.middleName ?? "");
    setBirthDate(profile.birthDate);
    setEmail(profile.email);
    setPosition(profile.position ?? "");
  }, [profile]);

  const updateProfileMutation = useMutation({
    mutationFn: (request: UpdateProfileRequest) =>
      apiFetch<MyProfile>("/api/users/me", {
        method: "PUT",
        body: JSON.stringify(request),
      }),

    onSuccess: async (updatedProfile) => {
      const emailChanged =
        profile?.email.toLowerCase() !== updatedProfile.email.toLowerCase();

      await queryClient.setQueryData(["profile", "me"], updatedProfile);

      setIsEditing(false);

      if (emailChanged) {
        clearAuth();

        toast.success("Email изменён. Войдите в систему с новым адресом.");

        router.replace("/login");
        return;
      }

      updateUser({
        firstName: updatedProfile.firstName,
        lastName: updatedProfile.lastName,
        middleName: updatedProfile.middleName,
        email: updatedProfile.email,
        role: updatedProfile.role,
        accountStatus: updatedProfile.accountStatus,
      });

      toast.success("Личные данные успешно сохранены.");
    },

    onError: (error) => {
      toast.error("Не удалось сохранить профиль", {
        description: getErrorMessage(error),
      });
    },
  });

  const changePasswordMutation = useMutation({
    mutationFn: (request: ChangePasswordRequest) =>
      apiFetch<void>("/api/users/me/password", {
        method: "PUT",
        body: JSON.stringify(request),
      }),

    onSuccess: () => {
      clearAuth();

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");

      toast.success("Пароль изменён. Войдите с новым паролем.");

      router.replace("/login");
    },

    onError: (error) => {
      toast.error("Не удалось изменить пароль", {
        description: getErrorMessage(error),
      });
    },
  });

  function handleProfileSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();

    updateProfileMutation.mutate({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      middleName: middleName.trim() || null,
      birthDate,
      email: email.trim(),
      position: position.trim() || null,
    });
  }

  function handlePasswordSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();

    if (newPassword !== confirmPassword) {
      toast.error("Новый пароль и подтверждение не совпадают.");
      return;
    }

    if (currentPassword === newPassword) {
      toast.error("Новый пароль должен отличаться от текущего.");
      return;
    }

    changePasswordMutation.mutate({
      currentPassword,
      newPassword,
    });
  }

  function cancelEditing() {
    if (!profile) return;

    setFirstName(profile.firstName);
    setLastName(profile.lastName);
    setMiddleName(profile.middleName ?? "");
    setBirthDate(profile.birthDate);
    setEmail(profile.email);
    setPosition(profile.position ?? "");

    setIsEditing(false);
  }

  if (profileQuery.isPending) {
    return (
      <section className="mt-6 flex min-h-40 items-center justify-center rounded-xl border border-slate-200 bg-white">
        <LoaderCircle className="animate-spin text-[#457B9D]" size={22} />
      </section>
    );
  }

  if (profileQuery.isError || !profile) {
    return (
      <section className="mt-6 rounded-xl border border-slate-200 bg-white p-6">
        <p className="text-sm text-red-700">
          Не удалось загрузить личные данные.
        </p>

        <button
          type="button"
          onClick={() => void profileQuery.refetch()}
          className="mt-3 text-sm font-medium text-[#457B9D] underline"
        >
          Повторить запрос
        </button>
      </section>
    );
  }

  return (
    <>
      <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
        <div className="flex flex-col gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#E8F0F5] text-[#457B9D]">
              <UserRound size={21} />
            </div>

            <div className="min-w-0">
              <h2 className="text-lg font-semibold text-[#1D3557]">
                Личные данные
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Здесь можно изменить информацию своей учётной записи.
              </p>
            </div>
          </div>

          {!isEditing && (
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 sm:w-auto"
            >
              <Pencil size={16} />
              Редактировать
            </button>
          )}
        </div>

        {isEditing ? (
          <form onSubmit={handleProfileSubmit}>
            <div className="grid gap-5 py-6 sm:grid-cols-2">
              <label className="block text-sm font-medium text-slate-700">
                Фамилия
                <input
                  className={inputClass}
                  value={lastName}
                  disabled={updateProfileMutation.isPending}
                  required
                  maxLength={100}
                  onChange={(event) => setLastName(event.target.value)}
                />
              </label>

              <label className="block text-sm font-medium text-slate-700">
                Имя
                <input
                  className={inputClass}
                  value={firstName}
                  disabled={updateProfileMutation.isPending}
                  required
                  maxLength={100}
                  onChange={(event) => setFirstName(event.target.value)}
                />
              </label>

              <label className="block text-sm font-medium text-slate-700">
                Отчество
                <input
                  className={inputClass}
                  value={middleName}
                  disabled={updateProfileMutation.isPending}
                  maxLength={100}
                  onChange={(event) => setMiddleName(event.target.value)}
                />
              </label>

              {(profile.role === "OO_ADMIN" ||
                profile.role === "MENTOR" ||
                profile.role === "MENTEE") && (
                <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
                  Должность
                  <input
                    className={inputClass}
                    value={position}
                    disabled={updateProfileMutation.isPending}
                    required
                    maxLength={150}
                    onChange={(event) => setPosition(event.target.value)}
                  />
                </label>
              )}

              <label className="block text-sm font-medium text-slate-700">
                Дата рождения
                <input
                  type="date"
                  className={inputClass}
                  value={birthDate}
                  disabled={updateProfileMutation.isPending}
                  required
                  max={new Date().toLocaleDateString("en-CA")}
                  onChange={(event) => setBirthDate(event.target.value)}
                />
              </label>

              <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
                Электронная почта
                <input
                  type="email"
                  className={inputClass}
                  value={email}
                  disabled={updateProfileMutation.isPending}
                  required
                  maxLength={250}
                  autoComplete="email"
                  onChange={(event) => setEmail(event.target.value)}
                />
                <span className="mt-1 block text-xs font-normal text-slate-500">
                  При изменении адреса потребуется повторно войти в систему.
                </span>
              </label>
            </div>

            <div className="flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-5">
              <button
                type="button"
                onClick={cancelEditing}
                disabled={updateProfileMutation.isPending}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                <X size={16} />
                Отмена
              </button>

              <button
                type="submit"
                disabled={updateProfileMutation.isPending}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#1D3557] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#27476f] disabled:opacity-50"
              >
                {updateProfileMutation.isPending ? (
                  <LoaderCircle size={16} className="animate-spin" />
                ) : (
                  <Save size={16} />
                )}
                Сохранить
              </button>
            </div>
          </form>
        ) : (
          <div className="grid gap-5 py-6 sm:grid-cols-2">
            <div>
              <p className="text-xs text-slate-500">Фамилия</p>
              <p className="mt-1 text-sm font-medium text-slate-800">
                {profile.lastName}
              </p>
            </div>

            <div>
              <p className="text-xs text-slate-500">Имя</p>
              <p className="mt-1 text-sm font-medium text-slate-800">
                {profile.firstName}
              </p>
            </div>

            <div>
              <p className="text-xs text-slate-500">Отчество</p>
              <p className="mt-1 text-sm font-medium text-slate-800">
                {profile.middleName || "Не указано"}
              </p>
            </div>

            <div>
              <p className="text-xs text-slate-500">Дата рождения</p>
              <p className="mt-1 text-sm font-medium text-slate-800">
                {profile.birthDate
                  ? new Date(
                      `${profile.birthDate}T00:00:00`,
                    ).toLocaleDateString("ru-RU")
                  : "Не указана"}
              </p>
            </div>

            {(profile.role === "OO_ADMIN" ||
              profile.role === "MENTOR" ||
              profile.role === "MENTEE") && (
              <div className="sm:col-span-2">
                <p className="text-xs text-slate-500">Должность</p>
                <p className="mt-1 text-sm font-medium text-slate-800">
                  {profile.position || "Не указана"}
                </p>
              </div>
            )}

            <div className="sm:col-span-2">
              <p className="text-xs text-slate-500">Электронная почта</p>
              <p className="mt-1 text-sm font-medium text-slate-800">
                {profile.email}
              </p>
            </div>
          </div>
        )}
      </section>

      <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
        <div className="flex flex-col gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#E8F0F5] text-[#457B9D]">
              <KeyRound size={21} />
            </div>

            <div className="min-w-0">
              <h2 className="text-lg font-semibold text-[#1D3557]">
                Изменение пароля
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                После изменения пароля потребуется войти заново.
              </p>
            </div>
          </div>

          {!isChangingPassword && (
            <button
              type="button"
              onClick={() => setIsChangingPassword(true)}
              className="inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 sm:w-auto"
            >
              <KeyRound size={16} />
              Изменить пароль
            </button>
          )}
        </div>

        {isChangingPassword && (
          <form onSubmit={handlePasswordSubmit} className="space-y-5 pt-6">
            <label className="block text-sm font-medium text-slate-700">
              Текущий пароль
              <div className="relative mt-1.5">
                <input
                  type={showCurrentPassword ? "text" : "password"}
                  autoComplete="current-password"
                  className={`${inputClass} pr-11`}
                  value={currentPassword}
                  required
                  onChange={(event) => setCurrentPassword(event.target.value)}
                />

                <button
                  type="button"
                  onClick={() =>
                    setShowCurrentPassword((previous) => !previous)
                  }
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 transition hover:text-[#457B9D]"
                  aria-label={
                    showCurrentPassword ? "Скрыть пароль" : "Показать пароль"
                  }
                >
                  {showCurrentPassword ? (
                    <EyeOff size={18} />
                  ) : (
                    <Eye size={18} />
                  )}
                </button>
              </div>
            </label>

            <div className="grid gap-5 sm:grid-cols-2">
              <label className="block text-sm font-medium text-slate-700">
                Новый пароль
                <div className="relative mt-1.5">
                  <input
                    type={showNewPassword ? "text" : "password"}
                    autoComplete="new-password"
                    className={`${inputClass} pr-11`}
                    value={newPassword}
                    required
                    minLength={8}
                    maxLength={100}
                    onChange={(event) => setNewPassword(event.target.value)}
                  />

                  <button
                    type="button"
                    onClick={() => setShowNewPassword((previous) => !previous)}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 transition hover:text-[#457B9D]"
                    aria-label={
                      showNewPassword ? "Скрыть пароль" : "Показать пароль"
                    }
                  >
                    {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </label>

              <label className="block text-sm font-medium text-slate-700">
                Подтверждение нового пароля
                <div className="relative mt-1.5">
                  <input
                    type={showConfirmPassword ? "text" : "password"}
                    autoComplete="new-password"
                    className={`${inputClass} pr-11`}
                    value={confirmPassword}
                    required
                    minLength={8}
                    maxLength={100}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                  />

                  <button
                    type="button"
                    onClick={() =>
                      setShowConfirmPassword((previous) => !previous)
                    }
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 transition hover:text-[#457B9D]"
                    aria-label={
                      showConfirmPassword ? "Скрыть пароль" : "Показать пароль"
                    }
                  >
                    {showConfirmPassword ? (
                      <EyeOff size={18} />
                    ) : (
                      <Eye size={18} />
                    )}
                  </button>
                </div>
              </label>
            </div>

            <div className="flex justify-end gap-3 border-t border-slate-100 pt-5">
              <button
                type="button"
                onClick={() => {
                  setCurrentPassword("");
                  setNewPassword("");
                  setConfirmPassword("");
                  setIsChangingPassword(false);
                  setShowCurrentPassword(false);
                  setShowNewPassword(false);
                  setShowConfirmPassword(false);
                }}
                disabled={changePasswordMutation.isPending}
                className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Отмена
              </button>

              <button
                type="submit"
                disabled={changePasswordMutation.isPending}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#1D3557] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#27476f] disabled:opacity-50"
              >
                {changePasswordMutation.isPending ? (
                  <LoaderCircle size={16} className="animate-spin" />
                ) : (
                  <KeyRound size={16} />
                )}
                {changePasswordMutation.isPending
                  ? "Изменяем..."
                  : "Сохранить пароль"}
              </button>
            </div>
          </form>
        )}
      </section>
    </>
  );
}
