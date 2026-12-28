"use client";

import { Dialog } from "radix-ui";
import { X, ShieldCheck } from "lucide-react";
import { PersonalDataConsentDocument } from "@/components/consent/personal-data-consent-document";

export function RegistrationConsentDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm" />
        <Dialog.Content
          className="fixed left-1/2 top-1/2 z-51 flex max-h-[calc(100dvh-2rem)] w-[calc(100%-1.5rem)] max-w-3xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-2xl outline-none sm:p-7"
          onEscapeKeyDown={(event) => event.preventDefault()}
        >
          <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <ShieldCheck className="shrink-0 text-[#457B9D]" size={25} />
              <div>
                <Dialog.Title className="text-xl font-semibold text-[#1D3557]">
                  Согласие на обработку персональных данных
                </Dialog.Title>
                <Dialog.Description className="mt-1 text-sm text-slate-500">
                  Действующая редакция документа, версия 2026-12-24-v1
                </Dialog.Description>
              </div>
            </div>
            <Dialog.Close asChild>
              <button type="button" aria-label="Закрыть документ" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100">
                <X size={20} />
              </button>
            </Dialog.Close>
          </div>

                    <PersonalDataConsentDocument />

          <div className="mt-4 flex justify-end">
            <Dialog.Close asChild>
              <button type="button" className="rounded-lg bg-[#1D3557] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#27476f]">
                Закрыть
              </button>
            </Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
