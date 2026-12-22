"use client";

import { useEffect, useState, type ComponentProps } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, KeyRound, LoaderCircle } from "lucide-react";
import { toast } from "sonner";

import { apiFetch, ApiError } from "@/lib/api-client";
import { useAuthStore } from "@/store/auth-store";

type FormSubmitEvent = Parameters<
  NonNullable<ComponentProps<"form">["onSubmit"]>
>[0];

type ChangeInitialPasswordRequest = {
  newPassword: string;
  confirmPassword: string;
};

function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError || error instanceof Error) {
    return error.message;
  }

  return "Произошла непредвиденная ошибка.";
}

export default function ChangePasswordPage() {
  const router = useRouter();

  const user = useAuthStore((state) => state.user);
  const isInitialized = useAuthStore((state) => state.isInitialized);
  const clearAuth = useAuthStore((state) => state.clearAuth);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isInitialized) {
      return;
    }

    if (!user) {
      router.replace("/login");
      return;
    }

    if (!user.mustChangePassword) {
      router.replace("/dashboard");
    }
  }, [isInitialized, user, router]);

  async function handleSubmit(event: FormSubmitEvent) {
    event.preventDefault();
    setError("");

    if (newPassword.length < 8 || newPassword.length > 100) {
      setError("Пароль должен содержать от 8 до 100 символов.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("Пароль и подтверждение не совпадают.");
      return;
    }

    setIsSubmitting(true);

    try {
      const request: ChangeInitialPasswordRequest = {
        newPassword,
        confirmPassword,
      };

      await apiFetch<void>("/api/users/me/password/initial", {
        method: "PUT",
        body: JSON.stringify(request),
      });

      clearAuth();

      toast.success("Пароль успешно изменён. Войдите с новым паролем.");

      router.replace("/login");
    } catch (cause) {
      const message = getErrorMessage(cause);
      setError(message);

      toast.error("Не удалось изменить пароль", {
        description: message,
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  const inputClassName =
    "mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 pr-12 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#457B9D] focus:ring-2 focus:ring-[#457B9D]/20 disabled:bg-slate-100 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 dark:disabled:bg-slate-800";

  if (!isInitialized || !user || !user.mustChangePassword) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F8F9FA] dark:bg-slate-950">
        <LoaderCircle className="animate-spin text-[#457B9D]" size={24} />
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F8F9FA] px-4 py-10 dark:bg-slate-950">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-800 sm:p-9">
        <div className="mb-7">
          <div className="flex size-12 items-center justify-center rounded-xl bg-[#E8F0F5] text-[#457B9D] dark:bg-sky-900/50 dark:text-sky-200">
            <KeyRound size={23} />
          </div>

          <h1 className="mt-5 text-2xl font-semibold text-[#1D3557] dark:text-slate-100">
            Смена временного пароля
          </h1>

          <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
            Для продолжения работы необходимо установить новый пароль. После
            сохранения потребуется повторно войти в систему.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
            Новый пароль
            <span className="relative mt-1 block">
              <input
                className={inputClassName}
                type={showNewPassword ? "text" : "password"}
                autoComplete="new-password"
                required
                minLength={8}
                maxLength={100}
                value={newPassword}
                disabled={isSubmitting}
                onChange={(event) => setNewPassword(event.target.value)}
                placeholder="Введите новый пароль"
              />

              <button
                type="button"
                onClick={() => setShowNewPassword((value) => !value)}
                aria-label={
                  showNewPassword ? "Скрыть пароль" : "Показать пароль"
                }
                aria-pressed={showNewPassword}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-[#1D3557] dark:text-slate-400 dark:hover:text-slate-100"
              >
                {showNewPassword ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </span>
            <span className="mt-1 block text-xs font-normal text-slate-500 dark:text-slate-400">
              От 8 до 100 символов. Новый пароль должен отличаться от
              временного.
            </span>
          </label>

          <label className="block text-sm font-medium text-slate-700">
            Подтверждение нового пароля
            <span className="relative mt-1 block">
              <input
                className={inputClassName}
                type={showConfirmPassword ? "text" : "password"}
                autoComplete="new-password"
                required
                minLength={8}
                maxLength={100}
                value={confirmPassword}
                disabled={isSubmitting}
                onChange={(event) => setConfirmPassword(event.target.value)}
                placeholder="Повторите новый пароль"
              />

              <button
                type="button"
                onClick={() => setShowConfirmPassword((value) => !value)}
                aria-label={
                  showConfirmPassword ? "Скрыть пароль" : "Показать пароль"
                }
                aria-pressed={showConfirmPassword}
                className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-[#1D3557]"
              >
                {showConfirmPassword ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </span>
          </label>

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/70 dark:bg-red-950/50 dark:text-red-200"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#1D3557] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#27476f] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting && (
              <LoaderCircle size={17} className="animate-spin" />
            )}
            {isSubmitting ? "Сохраняем пароль..." : "Сохранить новый пароль"}
          </button>
        </form>
      </section>
    </main>
  );
}
