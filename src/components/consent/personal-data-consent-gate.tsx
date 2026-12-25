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
        <Dialog.Overlay className="fixed inset-0 z-[100] bg-slate-950/65 backdrop-blur-sm" />
        <Dialog.Content
          className="fixed left-1/2 top-1/2 z-[101] max-h-[calc(100dvh-2rem)] w-[calc(100%-1.5rem)] max-w-4xl -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl outline-none"
          onEscapeKeyDown={(event) => event.preventDefault()}
          onPointerDownOutside={(event) => event.preventDefault()}
          onInteractOutside={(event) => event.preventDefault()}
        >
          <section className="flex min-h-0 flex-col p-5 sm:p-8">
        <div className="flex items-start gap-3 border-b border-slate-100 pb-5">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-[#E8F0F5] text-[#457B9D]">
            <ShieldCheck size={25} />
          </div>
          <div>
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
          <FileCheck2 size={18} className="text-[#457B9D]" />
          Документ, версия {statusQuery.data.version}
        </div>

        <article className="max-h-[min(52vh,calc(100dvh-24rem))] overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-6 text-slate-700 sm:p-6">
          <h2 className="text-center font-semibold text-slate-900">
            СОГЛАСИЕ НА ОБРАБОТКУ ПЕРСОНАЛЬНЫХ ДАННЫХ
          </h2>
          <p className="mt-4">
            Я, субъект персональных данных, действуя свободно, своей волей и в
            своём интересе, даю согласие Государственному бюджетному
            образовательному учреждению дополнительного профессионального
            образования «Донецкий республиканский институт развития образования»
            (ГБОУ ДПО «ДОНРИРО»), ИНН 9303013196, адрес: 283001, Донецкая
            Народная Республика, г. Донецк, ул. Артёма, д. 129А (далее — Оператор), на обработку моих
            персональных данных при использовании информационной системы
            «Наставник+».
          </p>

          <h3 className="mt-5 font-semibold text-slate-900">
            1. Цели обработки
          </h3>
          <p>Персональные данные обрабатываются в целях:</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>
              регистрации, идентификации пользователей и предоставления доступа
              к платформе;
            </li>
            <li>ведения учётных записей и профилей пользователей;</li>
            <li>организации и сопровождения наставнических пар;</li>
            <li>
              формирования, согласования, реализации и контроля индивидуальных
              программ наставничества;
            </li>
            <li>
              организации взаимодействия между наставниками, наставляемыми и
              уполномоченными администраторами;
            </li>
            <li>
              направления сервисных уведомлений и обеспечения работы платформы;
            </li>
            <li>
              формирования статистической, аналитической и отчётной информации,
              в том числе в обезличенном виде.
            </li>
          </ul>

          <h3 className="mt-5 font-semibold text-slate-900">
            2. Перечень персональных данных
          </h3>
          <p>
            Оператор может обрабатывать следующие данные, предоставленные мной
            или сформированные при использовании платформы:
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>фамилия, имя, отчество, дата рождения;</li>
            <li>адрес электронной почты и номер телефона, если он указан;</li>
            <li>
              должность, сведения об образовательной организации, МСУ и регионе;
            </li>
            <li>
              сведения об образовании, квалификации, профессиональной
              деятельности, педагогическом стаже и опыте наставничества;
            </li>
            <li>
              сведения, которые я указываю в полях профиля и индивидуальной
              анкеты;
            </li>
            <li>
              сведения о наставнических парах, индивидуальных программах
              наставничества, задачах, мероприятиях и результатах их выполнения;
            </li>
            <li>
              технические сведения и записи действий в системе, необходимые для
              безопасности, аудита и подтверждения действий пользователей.
            </li>
          </ul>

          <h3 className="mt-5 font-semibold text-slate-900">
            3. Действия с персональными данными
          </h3>
          <p>
            Согласие предоставляется на сбор, запись, систематизацию,
            накопление, хранение, уточнение (обновление, изменение), извлечение,
            использование, передачу (предоставление доступа) уполномоченным
            пользователям платформы в соответствии с их ролями и полномочиями,
            обезличивание, блокирование, удаление и уничтожение персональных
            данных. Обработка может осуществляться с использованием средств
            автоматизации и без их использования.
          </p>

          <h3 className="mt-5 font-semibold text-slate-900">
            4. Доступ и защита данных
          </h3>
          <p>
            Доступ к данным в платформе предоставляется пользователям и
            администраторам только в пределах их функциональных полномочий.
            Оператор принимает меры, направленные на защиту персональных данных
            от неправомерного или случайного доступа, изменения, раскрытия,
            блокирования, копирования, предоставления, распространения и иных
            неправомерных действий.
          </p>

          <h3 className="mt-5 font-semibold text-slate-900">
            5. Срок обработки и хранения
          </h3>
          <p>
            Обработка осуществляется в течение срока, необходимого для
            достижения указанных целей, либо в течение сроков, установленных
            законодательством Российской Федерации. По достижении целей
            обработки или при наступлении иных законных оснований персональные
            данные подлежат удалению или уничтожению, если их дальнейшее
            хранение не требуется по закону.
          </p>

          <h3 className="mt-5 font-semibold text-slate-900">
            6. Отзыв согласия
          </h3>
          <p>
            Согласие может быть отозвано путём направления Оператору письменного
            обращения по указанному выше адресу либо личном обращении. Отзыв
            согласия не влияет на законность обработки, осуществлённой до его
            получения. После отзыва Оператор прекращает обработку на основании
            настоящего согласия, если отсутствуют иные предусмотренные
            законодательством основания для продолжения обработки.
          </p>

          <h3 className="mt-5 font-semibold text-slate-900">
            7. Подтверждение
          </h3>
          <p>
            Подтверждая согласие в интерфейсе платформы «Наставник+», я
            подтверждаю, что ознакомился(лась) с настоящим документом, понимаю
            его содержание и добровольно предоставляю согласие на обработку моих
            персональных данных на изложенных условиях.
          </p>
        </article>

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
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#1D3557] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#27476f] disabled:cursor-not-allowed disabled:opacity-50"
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
