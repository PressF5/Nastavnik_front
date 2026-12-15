"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Save, Send, Check, RotateCcw } from "lucide-react";
import { toast } from "sonner";

import { ApiError } from "@/lib/api-client";
import { useAuthStore } from "@/store/auth-store";
import { DashboardPageHeader } from "@/components/dashboard/dashboard-page-header";

import {
  useMentorshipProgram,
  useCreateMentorshipProgram,
  useUpdateMentorshipProgram,
  useProgramHistory,
  useProgramApprovals,
  useSubmitMentorshipProgramForApproval,
  useReviewMentorshipProgram,
} from "@/hooks/use-mentorship-program";

import type {
  ProgramStage,
  ProgramChangeHistory,
  UpdateMentorshipProgramRequest,
} from "@/types/mentorship-program";

import { ProgramWorkspace } from "@/components/mentorship-program/program-workspace";

import { ProgramCompletionSection } from "@/components/mentorship-program/program-completion-section";

const stageNames: Record<string, string> = {
  ADAPTATION: "Адаптационный этап",
  MAIN: "Основной этап",
  CONTROL_EVALUATION: "Контрольно-оценочный этап",
};

const statusNames: Record<string, string> = {
  DRAFT: "Черновик",
  PENDING_MENTEE_APPROVAL: "Ожидает согласования наставляемым",
  REVISION_REQUIRED: "Требуется доработка",
  IN_PROGRESS: "В реализации",
  COMPLETED: "Завершена",
};

function formatDate(value: string) {
  if (!value) return "—";

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);

  if (match) {
    return `${match[3]}.${match[2]}.${match[1]}`;
  }

  const date = new Date(value);

  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("ru-RU");
}

function formatDateTime(value: string) {
  if (!value) return "—";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function isNotFound(error: unknown) {
  return error instanceof ApiError && error.status === 404;
}

const historyEntityNames: Record<string, string> = {
  PROGRAM: "Программа",
  STAGE: "Этап программы",
  TASK: "Задача",
  TASK_MATERIAL: "Материал задачи",
  DEFICIT: "Профессиональный дефицит",
  EVENT: "Мероприятие",
  TASK_EVENT: "Мероприятие задачи",
  PROGRAM_EVENT: "Мероприятие программы",
};

const historyFieldNames: Record<string, string> = {
  id: "Идентификатор",
  title: "Название",
  goal: "Цель",
  description: "Описание",
  directions: "Направления работы",
  direction: "Направление",
  mentorActivities: "Деятельность наставника",
  menteeActivities: "Деятельность наставляемого",
  mentorActivity: "Действия наставника",
  menteeActivity: "Действия наставляемого",
  expectedResults: "Ожидаемые результаты",
  expectedResult: "Ожидаемый результат",
  startDate: "Дата начала",
  endDate: "Дата окончания",
  dueDate: "Срок выполнения",
  status: "Статус",
  actualResult: "Фактический результат",
  executionDescription: "Описание выполнения",
  diagnosticResult: "Результат диагностики",
  targetResult: "Целевой результат",
  priority: "Приоритет",
  reviewComment: "Комментарий наставника",
  completionType: "Тип завершения",
  completionReason: "Причина завершения",
  finalConclusion: "Итоговое заключение",
  completedAt: "Дата завершения",
  stageId: "Идентификатор этапа",
  stageType: "Тип этапа",
  deficits: "Связанные профессиональные дефициты",
  eventId: "Идентификатор мероприятия",
  eventName: "Название мероприятия",
  participationResult: "Результат участия",
  notes: "Примечания",
  taskId: "Идентификатор задачи",
  taskTitle: "Название задачи",
  programEventId: "Идентификатор мероприятия в ППН",
  url: "Ссылка",
  materialType: "Тип материала",
  sortOrder: "Порядок отображения",
};

const historyEnumValueNames: Record<string, string> = {
  DRAFT: "Черновик",
  PENDING_MENTEE_APPROVAL: "Ожидает согласования наставляемым",
  REVISION_REQUIRED: "На доработке",
  IN_PROGRESS: "В реализации",
  COMPLETED: "Завершена",

  PLANNED: "Запланирована",
  SUBMITTED: "Отправлена на проверку",

  PENDING_REVIEW: "Ожидает проверки",
  APPROVED: "Согласован",
  REJECTED: "Отклонён",

  ADAPTATION: "Адаптационный этап",
  MAIN: "Основной этап",
  CONTROL_EVALUATION: "Контрольно-оценочный этап",

  REFERENCE: "Методический материал",
  WORK_RESULT: "Результат работы",

  SUCCESSFUL: "Успешное завершение",
  EARLY_TERMINATION: "Досрочное завершение",

  REVISION_REQUESTED: "Возвращено на доработку",
};

function formatHistoryValue(value: unknown): string {
  if (value === null || value === undefined) {
    return "Не указано";
  }

  if (typeof value === "boolean") {
    return value ? "Да" : "Нет";
  }

  if (typeof value === "string") {
    return historyEnumValueNames[value] ?? value;
  }

  if (typeof value === "number") {
    return String(value);
  }

  if (Array.isArray(value)) {
    if (value.length === 0) {
      return "Нет данных";
    }

    return value.map((item) => formatHistoryValue(item)).join("; ");
  }

  if (typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>);

    if (entries.length === 0) {
      return "Нет данных";
    }

    return entries
      .map(([nestedKey, nestedValue]) => {
        const label = historyFieldNames[nestedKey] ?? nestedKey;

        return `${label}: ${formatHistoryValue(nestedValue)}`;
      })
      .join("; ");
  }

  return String(value);
}

function getHistoryChanges(
  oldValues: Record<string, unknown> | null,
  newValues: Record<string, unknown> | null,
) {
  const oldData = oldValues ?? {};
  const newData = newValues ?? {};

  const keys = new Set([...Object.keys(oldData), ...Object.keys(newData)]);

  return Array.from(keys)
    .filter(
      (key) => JSON.stringify(oldData[key]) !== JSON.stringify(newData[key]),
    )
    .map((key) => ({
      key,
      label: historyFieldNames[key] ?? key,
      oldValue: oldData[key],
      newValue: newData[key],
    }));
}

function getHistoryEntityTitle(item: ProgramChangeHistory): string | null {
  const values = item.newValues ?? item.oldValues;

  if (!values) {
    return null;
  }

  const getString = (key: string): string | null => {
    const value = values[key];

    return typeof value === "string" && value.trim() ? value.trim() : null;
  };

  switch (item.entityType) {
    case "PROGRAM":
    case "STAGE":
    case "TASK":
    case "DEFICIT":
    case "TASK_MATERIAL":
      return getString("title");

    case "EVENT":
    case "PROGRAM_EVENT":
      return getString("eventName") ?? getString("name");

    case "TASK_EVENT": {
      const taskTitle = getString("taskTitle");
      const eventName = getString("eventName");

      if (taskTitle && eventName) {
        return `Мероприятие «${eventName}» в задаче «${taskTitle}»`;
      }

      return eventName ?? taskTitle;
    }

    default:
      return null;
  }
}

export default function MentorshipProgramPage() {
  const params = useParams<{ mentorshipId: string }>();
  const router = useRouter();

  const user = useAuthStore((state) => state.user);

  const mentorshipId = Number(params.mentorshipId);
  const isMentor = user?.role === "MENTOR";
  const isMentee = user?.role === "MENTEE";

  const programQuery = useMentorshipProgram(mentorshipId);
  const createMutation = useCreateMentorshipProgram();
  const updateMutation = useUpdateMentorshipProgram();
  const submitMutation = useSubmitMentorshipProgramForApproval();
  const reviewMutation = useReviewMentorshipProgram();

  const programId = programQuery.data?.id ?? 0;

  const historyQuery = useProgramHistory(programId, programId > 0);
  const approvalsQuery = useProgramApprovals(programId, programId > 0);

  const [title, setTitle] = useState("");
  const [goal, setGoal] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [stages, setStages] = useState<ProgramStage[]>([]);
  const [initializedProgramId, setInitializedProgramId] = useState(0);

  const [reviewComment, setReviewComment] = useState("");

  const program = programQuery.data;

  useEffect(() => {
    if (!program || initializedProgramId === program.id) return;

    setTitle(program.title);
    setGoal(program.goal);
    setStartDate(program.startDate);
    setEndDate(program.endDate);
    setStages(program.stages);
    setInitializedProgramId(program.id);
  }, [program, initializedProgramId]);

  const isEditable =
    program?.status === "DRAFT" ||
    program?.status === "REVISION_REQUIRED" ||
    program?.status === "IN_PROGRESS";

  const isSaving = createMutation.isPending || updateMutation.isPending;

  function updateStage(
    stageId: number,
    field: keyof ProgramStage,
    value: string,
  ) {
    setStages((current) =>
      current.map((stage) =>
        stage.id === stageId ? { ...stage, [field]: value || null } : stage,
      ),
    );
  }

  function handleCreate(event: { preventDefault: () => void }) {
    event.preventDefault();

    if (!title.trim() || !goal.trim() || !startDate || !endDate) {
      toast.error("Заполните название, цель и период программы.");
      return;
    }

    if (startDate > endDate) {
      toast.error("Дата начала не может быть позже даты окончания.");
      return;
    }

    createMutation.mutate(
      {
        mentorshipId,
        request: {
          title: title.trim(),
          goal: goal.trim(),
          startDate,
          endDate,
        },
      },
      {
        onSuccess: () => {
          toast.success("ППН создана.");
          void programQuery.refetch();
        },
        onError: (error) => toast.error(error.message),
      },
    );
  }

  function handleUpdate(event: { preventDefault: () => void }) {
    event.preventDefault();

    if (!program) return;

    if (!title.trim() || !goal.trim() || !startDate || !endDate) {
      toast.error("Заполните обязательные поля.");
      return;
    }

    if (startDate > endDate) {
      toast.error("Дата начала не может быть позже даты окончания.");
      return;
    }

    const request: UpdateMentorshipProgramRequest = {
      title: title.trim(),
      goal: goal.trim(),
      startDate,
      endDate,
      stages: stages.map((stage) => ({
        id: stage.id,
        title: stage.title,
        description: stage.description,
        directions: stage.directions,
        mentorActivities: stage.mentorActivities,
        menteeActivities: stage.menteeActivities,
        startDate: stage.startDate,
        endDate: stage.endDate,
        expectedResults: stage.expectedResults,
      })),
    };

    updateMutation.mutate(
      {
        programId: program.id,
        mentorshipId,
        request,
      },
      {
        onSuccess: () => toast.success("Изменения программы сохранены."),
        onError: (error) => toast.error(error.message),
      },
    );
  }

  function handleSubmitForApproval() {
    if (!program) return;

    submitMutation.mutate(program.id, {
      onSuccess: () => toast.success("ППН отправлена на согласование."),
      onError: (error) => toast.error(error.message),
    });
  }

  function handleReview(decision: "APPROVED" | "REVISION_REQUESTED") {
    if (!program) return;

    const comment = reviewComment.trim();

    if (decision === "REVISION_REQUESTED" && !comment) {
      toast.error("Укажите причину возврата программы на доработку.");
      return;
    }

    reviewMutation.mutate(
      {
        programId: program.id,
        request: {
          decision,
          comment: comment || null,
        },
      },
      {
        onSuccess: () => {
          toast.success(
            decision === "APPROVED"
              ? "ППН согласована."
              : "ППН возвращена на доработку.",
          );
          setReviewComment("");
        },
        onError: (error) => toast.error(error.message),
      },
    );
  }

  if (!user) {
    return null;
  }

  if (!Number.isInteger(mentorshipId) || mentorshipId <= 0) {
    return (
      <main className="p-6">
        <p className="text-red-700">Некорректный идентификатор пары.</p>
      </main>
    );
  }

  if (programQuery.isPending) {
    return (
      <main className="p-6">
        <p className="text-sm text-slate-500">Загружаем программу...</p>
      </main>
    );
  }

  const programNotFound =
    programQuery.isError && isNotFound(programQuery.error);

  if (programQuery.isError && !programNotFound) {
    return (
      <main className="space-y-4 p-6">
        <p className="text-red-700">Не удалось загрузить ППН.</p>
        <button
          type="button"
          onClick={() => void programQuery.refetch()}
          className="text-sm font-medium text-[#457B9D]"
        >
          Повторить загрузку
        </button>
      </main>
    );
  }

  if (programNotFound && !isMentor) {
    return (
      <main className="space-y-4 p-6">
        <p className="text-slate-700">
          Наставник ещё не создал программу профессионального наставничества.
        </p>
        <button
          type="button"
          onClick={() => router.back()}
          className="text-sm font-medium text-[#457B9D]"
        >
          Вернуться назад
        </button>
      </main>
    );
  }

  return (
    <main className="space-y-6 p-4 sm:p-6">
      <DashboardPageHeader
        title="Программа профессионального наставничества"
        description="Планирование, согласование и реализация индивидуальной программы."
        action={
          <button
            type="button"
            onClick={() => router.back()}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft size={16} />
            Назад
          </button>
        }
      />

      {programNotFound ? (
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-lg font-semibold text-[#1D3557]">
            Создание программы
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Программу создаёт наставник для действующей пары наставничества.
          </p>

          <form onSubmit={handleCreate} className="mt-5 space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Название программы
              </label>
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                required
                maxLength={255}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Цель программы
              </label>
              <textarea
                value={goal}
                onChange={(event) => setGoal(event.target.value)}
                required
                rows={4}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Дата начала
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(event) => setStartDate(event.target.value)}
                  required
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Дата окончания
                </label>
                <input
                  type="date"
                  value={endDate}
                  min={startDate || undefined}
                  onChange={(event) => setEndDate(event.target.value)}
                  required
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={createMutation.isPending}
              className="inline-flex items-center gap-2 rounded-lg bg-[#1D3557] px-5 py-2.5 text-sm font-medium text-white disabled:opacity-50"
            >
              <Save size={16} />
              {createMutation.isPending ? "Создание..." : "Создать ППН"}
            </button>
          </form>
        </section>
      ) : program ? (
        <>
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Статус программы
                </p>
                <h2 className="mt-1 text-lg font-semibold text-[#1D3557]">
                  {statusNames[program.status] ?? program.status}
                </h2>
              </div>

              <span className="rounded-full bg-slate-100 px-3 py-1.5 text-sm text-slate-700">
                {formatDate(program.startDate)} — {formatDate(program.endDate)}
              </span>
            </div>
          </section>

          <form onSubmit={handleUpdate} className="space-y-6">
            <section className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="text-lg font-semibold text-[#1D3557]">
                Основная информация
              </h2>

              <div className="mt-4 space-y-4">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Название программы
                  </label>
                  <input
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    disabled={!isEditable}
                    required
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">
                    Цель программы
                  </label>
                  <textarea
                    value={goal}
                    onChange={(event) => setGoal(event.target.value)}
                    disabled={!isEditable}
                    required
                    rows={4}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">
                      Дата начала
                    </label>
                    <input
                      type="date"
                      value={startDate}
                      onChange={(event) => setStartDate(event.target.value)}
                      disabled={!isEditable}
                      required
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-sm font-medium text-slate-700">
                      Дата окончания
                    </label>
                    <input
                      type="date"
                      value={endDate}
                      min={startDate || undefined}
                      onChange={(event) => setEndDate(event.target.value)}
                      disabled={!isEditable}
                      required
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
                    />
                  </div>
                </div>
              </div>
            </section>

            <section className="space-y-4">
              <h2 className="text-lg font-semibold text-[#1D3557]">
                Этапы программы
              </h2>

              {stages.map((stage, index) => (
                <article
                  key={stage.id}
                  className="rounded-xl border border-slate-200 bg-white p-5"
                >
                  <div className="mb-4">
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                      Этап {index + 1}
                    </p>
                    <h3 className="mt-1 font-semibold text-[#1D3557]">
                      {stageNames[stage.stageType] ?? stage.title}
                    </h3>
                  </div>

                  <div className="space-y-4">
                    {(
                      [
                        ["title", "Название этапа"],
                        ["description", "Описание"],
                        ["directions", "Направления работы"],
                        ["mentorActivities", "Деятельность наставника"],
                        ["menteeActivities", "Деятельность наставляемого"],
                        ["expectedResults", "Ожидаемые результаты"],
                      ] as const
                    ).map(([field, label]) => (
                      <div key={field}>
                        <label className="mb-1 block text-sm font-medium text-slate-700">
                          {label}
                        </label>
                        <textarea
                          value={stage[field] ?? ""}
                          onChange={(event) =>
                            updateStage(stage.id, field, event.target.value)
                          }
                          disabled={!isEditable}
                          rows={field === "title" ? 2 : 3}
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
                        />
                      </div>
                    ))}

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-sm font-medium text-slate-700">
                          Начало этапа
                        </label>
                        <input
                          type="date"
                          value={stage.startDate ?? ""}
                          onChange={(event) =>
                            updateStage(
                              stage.id,
                              "startDate",
                              event.target.value,
                            )
                          }
                          disabled={!isEditable}
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-sm font-medium text-slate-700">
                          Окончание этапа
                        </label>
                        <input
                          type="date"
                          value={stage.endDate ?? ""}
                          onChange={(event) =>
                            updateStage(stage.id, "endDate", event.target.value)
                          }
                          disabled={!isEditable}
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
                        />
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </section>

            {isEditable && (
              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#1D3557] px-5 py-2.5 text-sm font-medium text-white disabled:opacity-50"
                >
                  <Save size={16} />
                  Сохранить изменения
                </button>

                {isMentor &&
                  (program.status === "DRAFT" ||
                    program.status === "REVISION_REQUIRED") && (
                    <button
                      type="button"
                      onClick={handleSubmitForApproval}
                      disabled={submitMutation.isPending}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#457B9D] px-5 py-2.5 text-sm font-medium text-white disabled:opacity-50"
                    >
                      <Send size={16} />
                      Отправить на согласование
                    </button>
                  )}
              </div>
            )}
          </form>

          <ProgramWorkspace
            program={program}
            isMentor={isMentor}
            isMentee={isMentee}
          />

          <ProgramCompletionSection program={program} isMentor={isMentor} />

          {isMentee && program.status === "PENDING_MENTEE_APPROVAL" && (
            <section className="rounded-xl border border-amber-200 bg-amber-50 p-5">
              <h2 className="font-semibold text-amber-900">
                Требуется ваше решение
              </h2>
              <p className="mt-1 text-sm text-amber-800">
                Проверьте содержание программы и согласуйте её либо верните
                наставнику на доработку.
              </p>

              <div className="mt-4">
                <label className="mb-1 block text-sm font-medium text-slate-700">
                  Комментарий к решению
                </label>

                <textarea
                  value={reviewComment}
                  onChange={(event) => setReviewComment(event.target.value)}
                  rows={3}
                  maxLength={5000}
                  placeholder="Укажите замечания к программе. При возврате на доработку комментарий обязателен."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => handleReview("APPROVED")}
                  disabled={reviewMutation.isPending}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"
                >
                  <Check size={16} />
                  Согласовать
                </button>

                <button
                  type="button"
                  onClick={() => handleReview("REVISION_REQUESTED")}
                  disabled={reviewMutation.isPending}
                  className="inline-flex items-center gap-2 rounded-lg border border-amber-300 bg-white px-4 py-2.5 text-sm font-medium text-amber-900 disabled:opacity-50"
                >
                  <RotateCcw size={16} />
                  Вернуть на доработку
                </button>
              </div>
            </section>
          )}

          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-lg font-semibold text-[#1D3557]">
              История согласования
            </h2>

            {approvalsQuery.isPending ? (
              <p className="mt-3 text-sm text-slate-500">
                Загружаем историю...
              </p>
            ) : approvalsQuery.data?.length ? (
              <div className="mt-4 space-y-3">
                {approvalsQuery.data.map((approval) => (
                  <div
                    key={approval.id}
                    className="rounded-lg border border-slate-200 p-4"
                  >
                    <p className="font-medium text-slate-800">
                      {approval.reviewerName}
                    </p>
                    <p className="mt-1 text-sm text-slate-600">
                      {approval.reviewerSide === "MENTOR"
                        ? "Наставник"
                        : "Наставляемый"}
                      {" · "}
                      {approval.decision === "APPROVED"
                        ? "Согласовано"
                        : "Возвращено на доработку"}
                    </p>
                    {approval.comment && (
                      <p className="mt-2 text-sm text-slate-600">
                        {approval.comment}
                      </p>
                    )}
                    <p className="mt-2 text-xs text-slate-400">
                      {formatDateTime(approval.createdAt)}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-sm text-slate-500">
                История согласования пока пуста.
              </p>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-lg font-semibold text-[#1D3557]">
              История изменений программы
            </h2>

            {historyQuery.isPending ? (
              <p className="mt-3 text-sm text-slate-500">
                Загружаем историю изменений...
              </p>
            ) : historyQuery.isError ? (
              <div className="mt-3 space-y-2">
                <p className="text-sm text-red-700">
                  Не удалось загрузить историю изменений.
                </p>
                <button
                  type="button"
                  onClick={() => void historyQuery.refetch()}
                  className="text-sm font-medium text-[#457B9D]"
                >
                  Повторить загрузку
                </button>
              </div>
            ) : historyQuery.data?.length ? (
              <div className="mt-4 space-y-3">
                {historyQuery.data.map((item) => {
                  const changes = getHistoryChanges(
                    item.oldValues,
                    item.newValues,
                  );

                  const entityTitle = getHistoryEntityTitle(item);

                  return (
                    <div
                      key={item.id}
                      className="rounded-lg border border-slate-200 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-medium text-slate-800">
                          {item.changedBy}
                        </p>

                        <span className="text-xs text-slate-400">
                          {formatDateTime(item.createdAt)}
                        </span>
                      </div>

                      <p className="mt-2 text-sm font-medium text-slate-700">
                        {item.action === "CREATED"
                          ? "Создание"
                          : item.action === "UPDATED"
                            ? "Изменение"
                            : "Удаление"}
                        {" · "}
                        {historyEntityNames[item.entityType] ?? item.entityType}
                        {entityTitle
                          ? `: ${entityTitle}`
                          : ` №${item.entityId}`}
                      </p>

                      {changes.length > 0 && (
                        <div className="mt-3 space-y-3 border-t border-slate-100 pt-3">
                          {changes.map((change) => (
                            <div key={change.key}>
                              <p className="text-sm font-medium text-slate-700">
                                {change.label}
                              </p>

                              {item.action !== "CREATED" && (
                                <p className="mt-1 text-sm text-slate-500 whitespace-pre-wrap wrap-break-word">
                                  <span className="font-medium">Было:</span>{" "}
                                  {formatHistoryValue(change.oldValue)}
                                </p>
                              )}

                              {item.action !== "DELETED" && (
                                <p className="mt-1 text-sm text-slate-700 whitespace-pre-wrap wrap-break-word">
                                  <span className="font-medium">Стало:</span>{" "}
                                  {formatHistoryValue(change.newValue)}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      {changes.length === 0 && (
                        <p className="mt-2 text-sm text-slate-500">
                          Подробности изменения отсутствуют.
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="mt-3 text-sm text-slate-500">
                История изменений пока пуста.
              </p>
            )}
          </section>
        </>
      ) : null}
    </main>
  );
}
