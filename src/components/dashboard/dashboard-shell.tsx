"use client";

import { Suspense, useEffect, useState, type ReactNode } from "react";
import { Menu, Moon, PanelLeft, Sun, Monitor } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";

import { apiFetch } from "@/lib/api-client";
import { useAuthStore } from "@/store/auth-store";
import {
  DashboardShellProvider,
  useDashboardShell,
} from "@/components/dashboard/dashboard-shell-context";
import { DashboardSidebar } from "@/components/dashboard/dashboard-sidebar";
import { useQueryClient } from "@tanstack/react-query";
import { NotificationCenter } from "@/components/notifications/notification-center";
import { useTheme } from "@/components/theme/theme-provider";

function DashboardShellContent({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();

  const clearAuth = useAuthStore((state) => state.clearAuth);
  const user = useAuthStore((state) => state.user);

  const { section, setSection, collapsed, setMobileOpen } =
    useDashboardShell();
  const { mode, setMode } = useTheme();

  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isMounted, setIsMounted] = useState(false);

  const isInitialized = useAuthStore((state) => state.isInitialized);
  const queryClient = useQueryClient();

  useEffect(() => {
    setIsMounted(true);
  }, []);

  useEffect(() => {
    if (user) {
      setSection("overview");
    }
  }, [user?.id, user?.role, setSection]);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname, setMobileOpen]);

  async function handleLogout() {
    setIsLoggingOut(true);

    try {
      await apiFetch<void>("/api/auth/logout", {
        method: "POST",
      });
    } catch (error) {
      console.error("Не удалось завершить сессию на сервере.", error);
    } finally {
      queryClient.clear();
      clearAuth();
      router.replace("/login");
      setIsLoggingOut(false);
    }
  }

  const pageTitle = !isMounted
    ? "Панель управления"
    : pathname === "/dashboard/profile-fields"
      ? "Конструктор анкет"
      : pathname === "/dashboard/events"
        ? "Мероприятия"
        : pathname === "/dashboard/users"
          ? "Пользователи"
          : pathname.includes("/profile")
            ? "Мой профиль"
            : pathname.includes("/msus/")
              ? "Муниципальное управление"
              : "Панель управления";

  const themeLabel =
    mode === "light"
      ? "Светлая тема"
      : mode === "dark"
        ? "Тёмная тема"
        : "Системная тема";

  const ThemeIcon =
    mode === "light" ? Sun : mode === "dark" ? Moon : Monitor;

  if (!isInitialized || !user || user.mustChangePassword) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F8F9FA]">
        <p className="text-sm text-slate-600">Проверяем авторизацию...</p>
      </main>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#F8F9FA] text-slate-900">
      <DashboardSidebar onLogout={handleLogout} isLoggingOut={isLoggingOut} />

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex min-h-16 items-center gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Открыть или свернуть меню"
            title="Открыть или свернуть меню"
            className="inline-flex shrink-0 items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-50 lg:hidden"
          >
            {collapsed ? <PanelLeft size={20} /> : <Menu size={20} />}
          </button>

          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-[#1D3557]">
              НАСТАВНИК+
            </p>
            <p className="truncate text-xs text-slate-500">{pageTitle}</p>
          </div>

          <div className="ml-auto flex shrink-0 items-center gap-2">
            <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 text-slate-700">
              <ThemeIcon size={17} aria-hidden="true" />
              <label htmlFor="theme-mode" className="sr-only">
                Тема оформления
              </label>
              <select
                id="theme-mode"
                value={mode}
                onChange={(event) =>
                  setMode(event.target.value as "light" | "dark" | "system")
                }
                aria-label={`Тема оформления: ${themeLabel}`}
                className="h-9 cursor-pointer bg-transparent pr-1 text-sm font-medium outline-none"
              >
                <option value="light">Светлая тема</option>
                <option value="dark">Тёмная тема</option>
                <option value="system">Системная тема</option>
              </select>
            </div>
            <NotificationCenter />
          </div>
        </header>

        {children}
      </div>
    </div>
  );
}

export function DashboardShell({ children }: { children: ReactNode }) {
  return (
    <DashboardShellProvider>
      <Suspense fallback={<div className="min-h-screen bg-[#F8F9FA]" />}>
        <DashboardShellContent>{children}</DashboardShellContent>
      </Suspense>
    </DashboardShellProvider>
  );
}
