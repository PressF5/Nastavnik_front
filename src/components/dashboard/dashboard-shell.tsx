"use client";

import { Suspense, useEffect, useState, type ReactNode } from "react";
import { Menu, Moon, PanelLeft, Sun, Monitor, ChevronDown } from "lucide-react";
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
import { PersonalDataConsentGate } from "@/components/consent/personal-data-consent-gate";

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
  const [isThemeMenuOpen, setIsThemeMenuOpen] = useState(false);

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
        : pathname === "/dashboard/statistics"
          ? "Статистика и выгрузки"
          : pathname === "/dashboard/users"
          ? "Пользователи"
          : pathname.includes("/profile")
            ? "Мой профиль"
            : pathname.includes("/msus/")
              ? "Муниципальное управление"
              : "Панель управления";

  const themeOptions = [
    { value: "light", label: "Светлая тема", Icon: Sun },
    { value: "dark", label: "Тёмная тема", Icon: Moon },
    { value: "system", label: "Системная тема", Icon: Monitor },
  ] as const;
  const selectedTheme = themeOptions.find((option) => option.value === mode) ?? themeOptions[2];
  const SelectedThemeIcon = selectedTheme.Icon;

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
            <div
              className="relative"
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                  setIsThemeMenuOpen(false);
                }
              }}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  setIsThemeMenuOpen(false);
                }
              }}
            >
              <button
                type="button"
                aria-haspopup="true"
                aria-expanded={isThemeMenuOpen}
                aria-label={`Тема оформления: ${selectedTheme.label}`}
                onClick={() => setIsThemeMenuOpen((open) => !open)}
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              >
                <SelectedThemeIcon size={17} aria-hidden="true" />
                <span className="hidden sm:inline">{selectedTheme.label}</span>
                <ChevronDown size={15} aria-hidden="true" />
              </button>

              {isThemeMenuOpen && (
                <div
                  role="menu"
                  aria-label="Выбор темы оформления"
                  className="absolute right-0 top-full z-50 mt-2 min-w-48 rounded-lg border border-slate-200 bg-white p-1.5 shadow-lg"
                >
                  {themeOptions.map(({ value, label, Icon }) => (
                    <button
                      key={value}
                      type="button"
                      role="menuitemradio"
                      aria-checked={mode === value}
                      onClick={() => {
                        setMode(value);
                        setIsThemeMenuOpen(false);
                      }}
                      className={`flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm transition-colors ${
                        mode === value
                          ? "bg-blue-50 font-semibold text-blue-700"
                          : "text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      <Icon size={17} aria-hidden="true" />
                      <span>{label}</span>
                      {mode === value && (
                        <span className="ml-auto text-xs" aria-hidden="true">✓</span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <NotificationCenter />
          </div>
        </header>

        <PersonalDataConsentGate>{children}</PersonalDataConsentGate>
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
