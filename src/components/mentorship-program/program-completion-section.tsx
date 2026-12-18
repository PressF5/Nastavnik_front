"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";

import {
  useCompleteMentorshipProgram,
  useGenerateProgramDocument,
  useProgramDocumentHistory,
} from "@/hooks/use-mentorship-program";

import type {
  CompleteMentorshipProgramRequest,
  MentorshipProgram,
  ProgramCompletionType,
} from "@/types/mentorship-program";

type Props = {
  program: MentorshipProgram;
  isMentor: boolean;
};

const buttonClass =
  "inline-flex items-center justify-center rounded-lg px-4 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50";

function formatDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleString("ru-RU", {
    dateStyle: "short",
    timeStyle: "short",
  });
}

export function ProgramCompletionSection({ program, isMentor }: Props) {
  const [completionType, setCompletionType] =
    useState<ProgramCompletionType>("SUCCESSFUL");

  const [finalConclusion, setFinalConclusion] = useState("");
  const [completionReason, setCompletionReason] = useState("");
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [pdfObjectUrl, setPdfObjectUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!pdfObjectUrl) {
      return;
    }

    return () => {
      URL.revokeObjectURL(pdfObjectUrl);
    };
  }, [pdfObjectUrl]);

  const completeMutation = useCompleteMentorshipProgram();
  const documentMutation = useGenerateProgramDocument();

  const isCompleted = program.status === "COMPLETED";

  const historyQuery = useProgramDocumentHistory(program.id, isCompleted);

  function completeProgram() {
    const request: CompleteMentorshipProgramRequest = {
      completionType,
      finalConclusion: finalConclusion.trim() || null,
      completionReason:
        completionType === "EARLY_TERMINATION"
          ? completionReason.trim() || null
          : null,
    };

    if (completionType === "EARLY_TERMINATION" && !completionReason.trim()) {
      toast.error("Укажите причину досрочного завершения.");
      return;
    }

    completeMutation.mutate(
      {
        programId: program.id,
        request,
      },
      {
        onSuccess: () => {
          toast.success("ИПН завершена.");
          setShowConfirmation(false);
        },
        onError: (error) => toast.error(error.message),
      },
    );
  }

  function generatePdf() {
    documentMutation.mutate(program.id, {
      onSuccess: (blob) => {
        const url = URL.createObjectURL(blob);
        setPdfObjectUrl(url);

        const link = document.createElement("a");
        link.href = url;
        link.download = `PPN-${program.id}.pdf`;

        document.body.appendChild(link);

        try {
          link.click();
        } finally {
          link.remove();
        }

        toast.success("PDF сформирован.");
      },
      onError: (error) => toast.error(error.message),
    });
  }

  return (
    <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5">
      <div>
        <h2 className="text-lg font-semibold text-[#1D3557]">
          Завершение программы
        </h2>

        <p className="mt-1 text-sm text-slate-500">
          Завершение ИПН фиксирует итоговые результаты. После этого
          редактирование программы и её задач будет недоступно.
        </p>
      </div>

      {!isCompleted && isMentor && program.status === "IN_PROGRESS" && (
        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Тип завершения
            </label>

            <select
              value={completionType}
              onChange={(event) =>
                setCompletionType(event.target.value as ProgramCompletionType)
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="SUCCESSFUL">Успешное завершение</option>
              <option value="EARLY_TERMINATION">Досрочное завершение</option>
            </select>
          </div>

          {completionType === "EARLY_TERMINATION" && (
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Причина досрочного завершения
              </label>

              <textarea
                value={completionReason}
                onChange={(event) => setCompletionReason(event.target.value)}
                rows={3}
                maxLength={5000}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                placeholder="Укажите причину досрочного завершения..."
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Итоговое заключение наставника
            </label>

            <textarea
              value={finalConclusion}
              onChange={(event) => setFinalConclusion(event.target.value)}
              rows={5}
              maxLength={10000}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              placeholder="Итоговые результаты работы по программе..."
            />
          </div>

          <button
            type="button"
            onClick={() => setShowConfirmation(true)}
            disabled={
              completionType === "EARLY_TERMINATION" && !completionReason.trim()
            }
            className={`${buttonClass} bg-[#1D3557] text-white`}
          >
            Завершить ИПН
          </button>
        </div>
      )}

      {showConfirmation && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-4">
          <h3 className="font-semibold text-amber-900">
            Подтверждение завершения
          </h3>

          <p className="mt-2 text-sm text-amber-800">
            После завершения программы изменить её содержание, задачи и
            результаты будет нельзя. Подтвердите завершение ИПН.
          </p>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={completeProgram}
              disabled={completeMutation.isPending}
              className={`${buttonClass} bg-red-600 text-white`}
            >
              {completeMutation.isPending
                ? "Завершение..."
                : "Подтвердить завершение"}
            </button>

            <button
              type="button"
              onClick={() => setShowConfirmation(false)}
              disabled={completeMutation.isPending}
              className={`${buttonClass} border border-slate-300 bg-white text-slate-700`}
            >
              Отмена
            </button>
          </div>
        </div>
      )}

      {isCompleted && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4">
          <p className="font-medium text-emerald-900">Программа завершена</p>

          <p className="mt-1 text-sm text-emerald-800">
            {program.completionType === "EARLY_TERMINATION"
              ? "Досрочное завершение"
              : "Успешное завершение"}
            {" · "}
            {program.completedAt
              ? formatDate(program.completedAt)
              : "Дата не указана"}
          </p>

          {program.completionReason && (
            <p className="mt-3 whitespace-pre-wrap text-sm text-emerald-900">
              Причина: {program.completionReason}
            </p>
          )}

          {program.finalConclusion && (
            <p className="mt-3 whitespace-pre-wrap text-sm text-emerald-900">
              {program.finalConclusion}
            </p>
          )}
        </div>
      )}

      {isCompleted && (
        <div className="border-t border-slate-100 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-semibold text-slate-800">
                Итоговый документ ИПН
              </h3>

              <p className="mt-1 text-sm text-slate-500">
                PDF формируется на основании сохранённых данных программы.
              </p>
            </div>

            <button
              type="button"
              onClick={generatePdf}
              disabled={documentMutation.isPending}
              className={`${buttonClass} bg-[#1D3557] text-white`}
            >
              {documentMutation.isPending
                ? "Формирование..."
                : "Сформировать PDF"}
            </button>
          </div>

          <div className="mt-4">
            <h4 className="text-sm font-medium text-slate-700">
              История генераций
            </h4>

            {historyQuery.isPending ? (
              <p className="mt-2 text-sm text-slate-500">
                Загружаем историю...
              </p>
            ) : historyQuery.isError ? (
              <p className="mt-2 text-sm text-red-600">
                Не удалось загрузить историю генераций.
              </p>
            ) : historyQuery.data?.length ? (
              <div className="mt-3 space-y-2">
                {historyQuery.data.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap justify-between gap-2 rounded-lg border border-slate-200 p-3"
                  >
                    <span className="text-sm text-slate-700">
                      {item.generatedByName}
                    </span>

                    <span className="text-xs text-slate-500">
                      {formatDate(item.generatedAt)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-sm text-slate-500">
                Документы ещё не формировались.
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
