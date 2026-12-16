"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

import { refreshSession } from "@/lib/api-client";
import { useAuthStore } from "@/store/auth-store";

export function AuthInitializer() {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    const isLoginPage = pathname === "/login";
    const isPasswordChangePage = pathname === "/change-password";
    const isDashboardPage =
      pathname === "/dashboard" || pathname.startsWith("/dashboard/");

    const isAuthManagedPage =
      isLoginPage || isPasswordChangePage || isDashboardPage;

    if (!isAuthManagedPage) {
      return;
    }

    let cancelled = false;

    const store = useAuthStore.getState();

    if (store.accessToken && store.user) {
      store.setInitialized(true);

      if (store.user.mustChangePassword && !isPasswordChangePage) {
        router.replace("/change-password");
      } else if (!store.user.mustChangePassword && isPasswordChangePage) {
        router.replace("/dashboard");
      } else if (isLoginPage) {
        router.replace(
          store.user.mustChangePassword ? "/change-password" : "/dashboard",
        );
      }

      return;
    }

    store.setInitialized(false);

    void refreshSession()
      .then((response) => {
        if (cancelled) {
          return;
        }

        const { accessToken, ...user } = response;

        useAuthStore.getState().setAuth(accessToken, user);

        if (user.mustChangePassword) {
          router.replace("/change-password");
          return;
        }

        if (isLoginPage || isPasswordChangePage) {
          router.replace("/dashboard");
        }
      })
      .catch(() => {
        if (cancelled) {
          return;
        }

        useAuthStore.getState().clearAuth();

        if (isDashboardPage || isPasswordChangePage) {
          router.replace("/login");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [pathname, router]);

  return null;
}
