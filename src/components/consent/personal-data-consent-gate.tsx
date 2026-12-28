"use client";

import { useState, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Dialog } from "radix-ui";
import {
  AlertCircle,
  FileCheck2,
  LoaderCircle,
  ShieldCheck,
} from "lucide-react";

import { apiFetch, ApiError } from "@/lib/api-client";
import { PersonalDataConsentDocument } from "@/components/consent/personal-data-consent-document";

type ConsentStatus = {
  required: boolean;
  acceptedAt: string | null;
  version: string;
};

function errorMessage(error: unknown): string {
  if (error instanceof ApiError || error instanceof Error) return error.message;
  return "Не удалось выполнить запрос. Попробуйте ещё раз.";
}

export function PersonalDataConsentGate({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [checked, setChecked] = useState(false);

  const statusQuery = useQuery({
    queryKey: ["personal-data-consent", "status"],
    queryFn: () => apiFetch<ConsentStatus>("/api/personal-data-consent/status"),
    staleTime: 0,
    refetchOnWindowFocus: true,
  });

  const acceptMutation = useMutation({
    mutationFn: () =>
      apiFetch<ConsentStatus>("/api/personal-data-consent/accept", {
        method: "POST",
      }),
    onSuccess: async (status) => {
      queryClient.setQueryData(["personal-data-consent", "status"], status);
      await queryClient.invalidateQueries({
        queryKey: ["personal-data-consent"],
      });
    },
  });

  if (statusQuery.isPending) {
    return (
      <main className="flex min-h-[70vh] items-center justify-center p-6">
        <div className="flex items-center gap-3 text-sm text-slate-600">
          <LoaderCircle className="animate-spin" size={20} />
          Проверяем согласие на обработку персональных данных...
        </div>
      </main>
    );
  }

  if (statusQuery.isError) {
    return (
      <main className="flex min-h-[70vh] items-center justify-center p-6">
        <section className="w-full max-w-xl rounded-xl border border-red-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2 font-semibold text-red-700">
            <AlertCircle size={20} />
            Не удалось проверить согласие
          </div>
          <p className="mt-2 text-sm text-slate-600">
            {errorMessage(statusQuery.error)}
          </p>
          <button
            type="button"
            onClick={() => void statusQuery.refetch()}
            className="mt-5 rounded-lg bg-[#1D3557] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#27476f]"
          >
            Повторить проверку
          </button>
        </section>
      </main>
    );
  }

  if (!statusQuery.data.required) return <>{children}</>;

  return (
    <Dialog.Root open onOpenChange={() => {}}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-100 bg-slate-950/65 backdrop-blur-sm" />
        <Dialog.Content
          className="fixed left-1/2 top-1/2 z-101 max-h-[calc(100dvh-1rem)] w-[calc(100%-1.5rem)] max-w-4xl -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl outline-none"
          onEscapeKeyDown={(event) => event.preventDefault()}
          onPointerDownOutside={(event) => event.preventDefault()}
          onInteractOutside={(event) => event.preventDefault()}
        >
          <section className="flex max-h-[calc(100dvh-1rem)] min-h-0 flex-col overflow-y-auto overscroll-contain p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:p-8">
            <div className="flex items-start gap-3 border-b border-slate-100 pb-5">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-[#E8F0F5] text-[#457B9D]">
                <ShieldCheck size={25} />
              </div>
              <div className="min-w-0">
                <Dialog.Title className="text-xl font-semibold text-[#1D3557] sm:text-2xl">
                  Согласие на обработку персональных данных
                </Dialog.Title>
                <Dialog.Description className="mt-2 text-sm leading-6 text-slate-600">
                  Для продолжения работы на платформе «Наставник+» ознакомьтесь с
                  документом и подтвердите согласие. До подтверждения заполнение
                  профиля и использование основных разделов платформы недоступны.
                </Dialog.Description>
              </div>
            </div>

            <div className="my-5 flex items-center gap-2 text-sm font-medium text-slate-700">
              <FileCheck2 size={18} className="shrink-0 text-[#457B9D]" />
              Документ, версия {statusQuery.data.version}
            </div>

            <PersonalDataConsentDocument />

            <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-4">
              <input
                type="checkbox"
                checked={checked}
                onChange={(event) => setChecked(event.target.checked)}
                className="mt-1 size-4 shrink-0 accent-[#1D3557]"
              />
              <span className="text-sm leading-6 text-slate-700">
                Я ознакомлен(а) с документом и даю согласие ГБОУ ДПО «ДОНРИРО» на
                обработку моих персональных данных на изложенных условиях.
              </span>
            </label>

            {acceptMutation.isError && (
              <p role="alert" className="mt-3 text-sm text-red-700">
                Не удалось сохранить согласие: {errorMessage(acceptMutation.error)}
              </p>
            )}

            <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs leading-5 text-slate-500">
                После подтверждения дата и версия документа будут сохранены в
                системе.
              </p>
              <button
                type="button"
                disabled={!checked || acceptMutation.isPending}
                onClick={() => acceptMutation.mutate()}
                className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#1D3557] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#27476f] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {acceptMutation.isPending && (
                  <LoaderCircle size={17} className="animate-spin" />
                )}
                Принимаю и продолжаю
              </button>
            </div>
          </section>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
