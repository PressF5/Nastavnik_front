"use client";

import { Suspense, useState } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { makeQueryClient } from "@/lib/query-client";
import { AuthInitializer } from "@/components/auth/auth-initializer";
import { ThemeProvider, useTheme } from "@/components/theme/theme-provider";

type ProvidersProps = {
  children: React.ReactNode;
};

function AppToaster() {
  const { resolvedTheme } = useTheme();

  return (
    <Toaster
      position="top-right"
      richColors
      closeButton
      duration={7000}
      theme={resolvedTheme}
    />
  );
}

export function Providers({ children }: ProvidersProps) {
  const [queryClient] = useState(() => makeQueryClient());

  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <Suspense fallback={null}>
          <AuthInitializer />
        </Suspense>

        {children}
        <AppToaster />
      </QueryClientProvider>
    </ThemeProvider>
  );
}
