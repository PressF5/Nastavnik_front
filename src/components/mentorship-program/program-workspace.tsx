"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import {
  useCreateProfessionalDeficit,
  useUpdateProfessionalDeficit,
  useReviewProfessionalDeficit,
  useProfessionalDeficits,
  useProfessionalDeficitReviews,
  useProgramTasks,
  useCreateProgramTask,
  useUpdateProgramTask,
  useUpdateProgramTaskResult,
  useSubmitProgramTask,
  useReviewProgramTask,
  useProgramTaskComments,
  useCreateProgramTaskComment,
  useProgramTaskMaterials,
  useCreateProgramTaskMaterial,
  useUpdateProgramTaskMaterial,
  useDeleteProgramTaskMaterial,
  useProgramEvents,
  useAvailableProgramEvents,
  useAddProgramEvent,
  useUpdateProgramEvent,
  useDeleteProgramEvent,
  useAddProgramEventToTask,
  useRemoveProgramEventFromTask,
} from "@/hooks/use-mentorship-program";

import type {
  MentorshipProgram,
  ProfessionalDeficit,
  ProgramTask,
  ProgramStage,
  SaveProfessionalDeficitRequest,
  CreateProgramTaskRequest,
  ProgramTaskReviewDecision,
  ProfessionalDeficitReviewDecision,
  ProgramTaskMaterial,
  ProgramEvent,
  ProgramTaskEvent,
} from "@/types/mentorship-program";

type Props = {
  program: MentorshipProgram;
  isMentor: boolean;
  isMentee: boolean;
};

const inputClass =
  "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 outline-none focus:border-[#457B9D] disabled:bg-slate-50";

const buttonClass =
  "inline-flex items-center justify-center rounded-lg px-4 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50";

const deficitStatusNames: Record<string, string> = {
  PENDING_REVIEW: "Ожидает согласования",
  REVISION_REQUIRED: "Требует доработки",
  APPROVED: "Согласован",
  REJECTED: "Отклонён",
};

const taskStatusNames: Record<string, string> = {
  PLANNED: "Запланирована",
  IN_PROGRESS: "В работе",
  SUBMITTED: "На проверке",
  REVISION_REQUIRED: "Требует доработки",
  COMPLETED: "Завершена",
};

const deficitStatusClasses: Record<string, string> = {
  PENDING_REVIEW: "bg-amber-100 text-amber-800",
  REVISION_REQUIRED: "bg-orange-100 text-orange-800",
  APPROVED: "bg-emerald-100 text-emerald-800",
  REJECTED: "bg-red-100 text-red-800",
};

const taskStatusClasses: Record<string, string> = {
  PLANNED: "bg-slate-100 text-slate-700",
  IN_PROGRESS: "bg-blue-100 text-blue-800",
  SUBMITTED: "bg-amber-100 text-amber-800",
  REVISION_REQUIRED: "bg-orange-100 text-orange-800",
  COMPLETED: "bg-emerald-100 text-emerald-800",
};

function Field({
  label,
  value,
  onChange,
  disabled,
  multiline = false,
  required = false,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  multiline?: boolean;
  required?: boolean;
  type?: string;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-slate-700">
        {label}
        {required && <span className="text-red-600"> *</span>}
      </span>

      {multiline ? (
        <textarea
          value={value}
          onChange={(event) => onChange(event.target.value)}
          disabled={disabled}
          required={required}
          rows={3}
          className={inputClass}
        />
      ) : (
        <input
          type={type}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          disabled={disabled}
          required={required}
          className={inputClass}
        />
      )}
    </label>
  );
}

function Status({
  value,
  names,
  classes,
}: {
  value: string;
  names: Record<string, string>;
  classes: Record<string, string>;
}) {
  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${
        classes[value] ?? "bg-slate-100 text-slate-700"
      }`}
    >
      {names[value] ?? value}
    </span>
  );
}

function DeficitCard({
  deficit,
  programId,
  canEdit,
  isMentor,
}: {
  deficit: ProfessionalDeficit;
  programId: number;
  canEdit: boolean;
  isMentor: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [showReviews, setShowReviews] = useState(false);
  const [comment, setComment] = useState("");
  const [decision, setDecision] =
    useState<ProfessionalDeficitReviewDecision>("APPROVED");
  const searchParams = useSearchParams();
  const targetDeficitId = searchParams.get("deficitId");
  const isTargetDeficit = targetDeficitId === String(deficit.id);

  useEffect(() => {
    if (!targetDeficitId || Number(targetDeficitId) !== deficit.id) {
      return;
    }

    document.getElementById(`program-deficit-${deficit.id}`)?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, [targetDeficitId, deficit.id]);

  const [form, setForm] = useState<SaveProfessionalDeficitRequest>({
    title: deficit.title,
    description: deficit.description,
    diagnosticResult: deficit.diagnosticResult,
    targetResult: deficit.targetResult,
    priority: deficit.priority,
  });

  const updateMutation = useUpdateProfessionalDeficit();
  const reviewMutation = useReviewProfessionalDeficit();

  const reviewsQuery = useProfessionalDeficitReviews(
    programId,
    deficit.id,
    showReviews,
  );

  function updateField(
    field: keyof SaveProfessionalDeficitRequest,
    value: string,
  ) {
    setForm((current) => ({
      ...current,
      [field]:
        field === "priority" ? (value === "" ? null : Number(value)) : value,
    }));
  }

  function save() {
    if (
      !form.title.trim() ||
      !form.description.trim() ||
      !form.diagnosticResult.trim() ||
      !form.targetResult.trim()
    ) {
      toast.error("Заполните все обязательные поля дефицита.");
      return;
    }

    updateMutation.mutate(
      {
        programId,
        deficitId: deficit.id,
        request: {
          ...form,
          title: form.title.trim(),
          description: form.description.trim(),
          diagnosticResult: form.diagnosticResult.trim(),
          targetResult: form.targetResult.trim(),
        },
      },
      {
        onSuccess: () => {
          toast.success("Профессиональный дефицит обновлён.");
          setEditing(false);
        },
        onError: (error) => toast.error(error.message),
      },
    );
  }

  function review() {
    if (decision !== "APPROVED" && !comment.trim()) {
      toast.error("Для возврата или отклонения укажите комментарий.");
      return;
    }

    reviewMutation.mutate(
      {
        programId,
        deficitId: deficit.id,
        request: {
          decision,
          comment: comment.trim() || null,
        },
      },
      {
        onSuccess: () => {
          toast.success("Решение по дефициту сохранено.");
          setComment("");
        },
        onError: (error) => toast.error(error.message),
      },
    );
  }

  return (
    <article
      id={`program-deficit-${deficit.id}`}
      className={`scroll-mt-24 rounded-xl border p-5 transition-colors ${
        isTargetDeficit
          ? "border-[#457B9D] bg-sky-50 ring-2 ring-[#457B9D] shadow-md"
          : "border-slate-200 bg-white"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold text-[#1D3557]">{deficit.title}</h3>
          <p className="mt-1 text-xs text-slate-500">
            Добавил: {deficit.createdByName}
          </p>
        </div>

        <Status
          value={deficit.status}
          names={deficitStatusNames}
          classes={deficitStatusClasses}
        />
      </div>

      {editing ? (
        <div className="mt-4 space-y-3">
          <Field
            label="Название"
            value={form.title}
            onChange={(value) => updateField("title", value)}
            required
          />
          <Field
            label="Описание"
            value={form.description}
            onChange={(value) => updateField("description", value)}
            multiline
            required
          />
          <Field
            label="Результат диагностики"
            value={form.diagnosticResult}
            onChange={(value) => updateField("diagnosticResult", value)}
            multiline
            required
          />
          <Field
            label="Целевой результат"
            value={form.targetResult}
            onChange={(value) => updateField("targetResult", value)}
            multiline
            required
          />
          <Field
            label="Приоритет"
            type="number"
            value={form.priority?.toString() ?? ""}
            onChange={(value) => updateField("priority", value)}
          />

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={save}
              disabled={updateMutation.isPending}
              className={`${buttonClass} bg-[#1D3557] text-white`}
            >
              Сохранить
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className={`${buttonClass} border border-slate-300 text-slate-700`}
            >
              Отмена
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="mt-4 space-y-3 text-sm">
            <div>
              <p className="font-medium text-slate-700">Описание</p>
              <p className="mt-1 whitespace-pre-wrap text-slate-600">
                {deficit.description}
              </p>
            </div>
            <div>
              <p className="font-medium text-slate-700">
                Результат диагностики
              </p>
              <p className="mt-1 whitespace-pre-wrap text-slate-600">
                {deficit.diagnosticResult}
              </p>
            </div>
            <div>
              <p className="font-medium text-slate-700">Целевой результат</p>
              <p className="mt-1 whitespace-pre-wrap text-slate-600">
                {deficit.targetResult}
              </p>
            </div>
            {deficit.priority != null && (
              <p className="text-slate-500">Приоритет: {deficit.priority}</p>
            )}
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {canEdit && (
              <button
                type="button"
                onClick={() => setEditing(true)}
                className={`${buttonClass} border border-slate-300 text-slate-700`}
              >
                Редактировать
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowReviews((value) => !value)}
              className={`${buttonClass} border border-slate-300 text-slate-700`}
            >
              {showReviews ? "Скрыть историю" : "История решений"}
            </button>
          </div>
        </>
      )}

      {isMentor && canEdit && deficit.status === "PENDING_REVIEW" && (
        <div className="mt-5 border-t border-slate-100 pt-4">
          <h4 className="font-medium text-slate-800">Решение наставника</h4>

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="text-sm text-slate-700">
              Решение
              <select
                value={decision}
                onChange={(event) =>
                  setDecision(
                    event.target.value as ProfessionalDeficitReviewDecision,
                  )
                }
                className={inputClass}
              >
                <option value="APPROVED">Согласовать</option>
                <option value="REVISION_REQUESTED">Вернуть на доработку</option>
                <option value="REJECTED">Отклонить</option>
              </select>
            </label>

            <Field label="Комментарий" value={comment} onChange={setComment} />
          </div>

          <button
            type="button"
            onClick={review}
            disabled={reviewMutation.isPending}
            className={`${buttonClass} mt-3 bg-[#1D3557] text-white`}
          >
            Сохранить решение
          </button>
        </div>
      )}

      {showReviews && (
        <div className="mt-4 border-t border-slate-100 pt-4">
          <h4 className="font-medium text-slate-800">История решений</h4>

          {reviewsQuery.isPending ? (
            <p className="mt-2 text-sm text-slate-500">Загружаем историю...</p>
          ) : reviewsQuery.isError ? (
            <p className="mt-2 text-sm text-red-600">
              Не удалось загрузить историю решений.
            </p>
          ) : reviewsQuery.data?.length ? (
            <div className="mt-3 space-y-3">
              {reviewsQuery.data.map((review) => (
                <div key={review.id} className="rounded-lg bg-slate-50 p-3">
                  <p className="text-sm font-medium text-slate-800">
                    {review.reviewerName}
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    {review.decision === "APPROVED"
                      ? "Согласовано"
                      : review.decision === "REVISION_REQUESTED"
                        ? "Возвращено на доработку"
                        : "Отклонено"}
                  </p>
                  {review.comment && (
                    <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">
                      {review.comment}
                    </p>
                  )}
                  <p className="mt-2 text-xs text-slate-400">
                    {new Date(review.createdAt).toLocaleString("ru-RU")}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-sm text-slate-500">Решений пока нет.</p>
          )}
        </div>
      )}
    </article>
  );
}

function TaskMaterials({
  programId,
  taskId,
  programStatus,
  taskStatus,
  isMentor,
  isMentee,
}: {
  programId: number;
  taskId: number;
  programStatus: MentorshipProgram["status"];
  taskStatus: ProgramTask["status"];
  isMentor: boolean;
  isMentee: boolean;
}) {
  const [showForm, setShowForm] = useState(false);
  const [editingMaterialId, setEditingMaterialId] = useState<number | null>(
    null,
  );
  const [deletingMaterialId, setDeletingMaterialId] = useState<number | null>(
    null,
  );

  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");

  const materialsQuery = useProgramTaskMaterials(programId, taskId);
  const createMutation = useCreateProgramTaskMaterial();
  const updateMutation = useUpdateProgramTaskMaterial();
  const deleteMutation = useDeleteProgramTaskMaterial();

  const searchParams = useSearchParams();
  const targetMaterialId = searchParams.get("materialId");

  const isTargetMaterial = (materialId: number) =>
    targetMaterialId === String(materialId);

  useEffect(() => {
    if (!targetMaterialId || !materialsQuery.isSuccess) {
      return;
    }

    const materialId = Number(targetMaterialId);

    if (!(materialsQuery.data ?? []).some((item) => item.id === materialId)) {
      return;
    }

    document
      .getElementById(`program-task-material-${materialId}`)
      ?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
  }, [targetMaterialId, materialsQuery.isSuccess, materialsQuery.data]);

  const canManage =
    programStatus === "IN_PROGRESS" &&
    ["PLANNED", "IN_PROGRESS", "REVISION_REQUIRED"].includes(taskStatus);

  // Тип материала определяется ролью пользователя.
  const ownMaterialType = isMentor
    ? "REFERENCE"
    : isMentee
      ? "WORK_RESULT"
      : null;

  const materials = materialsQuery.data ?? [];

  const references = materials.filter(
    (material) => material.materialType === "REFERENCE",
  );

  const workResults = materials.filter(
    (material) => material.materialType === "WORK_RESULT",
  );

  const isPending =
    createMutation.isPending ||
    updateMutation.isPending ||
    deleteMutation.isPending;

  function resetForm() {
    setTitle("");
    setUrl("");
    setEditingMaterialId(null);
    setShowForm(false);
  }

  function startEditing(material: ProgramTaskMaterial) {
    setTitle(material.title);
    setUrl(material.url);
    setEditingMaterialId(material.id);
    setDeletingMaterialId(null);
    setShowForm(true);
  }

  function saveMaterial(event: { preventDefault: () => void }) {
    event.preventDefault();

    const trimmedTitle = title.trim();
    const trimmedUrl = url.trim();

    if (!trimmedTitle || !trimmedUrl) {
      toast.error("Заполните название и ссылку.");
      return;
    }

    if (trimmedTitle.length > 300) {
      toast.error("Название не должно превышать 300 символов.");
      return;
    }

    if (trimmedUrl.length > 2000) {
      toast.error("Ссылка не должна превышать 2000 символов.");
      return;
    }

    try {
      const parsedUrl = new URL(trimmedUrl);

      if (
        !parsedUrl.hostname ||
        !["http:", "https:"].includes(parsedUrl.protocol)
      ) {
        toast.error("Укажите корректную ссылку с http:// или https://.");
        return;
      }
    } catch {
      toast.error("Укажите корректную ссылку с http:// или https://.");
      return;
    }

    const request = {
      title: trimmedTitle,
      url: trimmedUrl,
    };

    if (editingMaterialId !== null) {
      updateMutation.mutate(
        {
          programId,
          taskId,
          materialId: editingMaterialId,
          request,
        },
        {
          onSuccess: () => {
            toast.success("Материал обновлён.");
            resetForm();
          },
          onError: (error) => toast.error(error.message),
        },
      );

      return;
    }

    createMutation.mutate(
      {
        programId,
        taskId,
        request,
      },
      {
        onSuccess: () => {
          toast.success("Материал добавлен.");
          resetForm();
        },
        onError: (error) => toast.error(error.message),
      },
    );
  }

  function deleteMaterial(materialId: number) {
    deleteMutation.mutate(
      {
        programId,
        taskId,
        materialId,
      },
      {
        onSuccess: () => {
          toast.success("Материал удалён.");
          setDeletingMaterialId(null);
        },
        onError: (error) => {
          toast.error(error.message);
          setDeletingMaterialId(null);
        },
      },
    );
  }

  function renderMaterialList(items: ProgramTaskMaterial[], emptyText: string) {
    if (items.length === 0) {
      return <p className="mt-2 text-sm text-slate-500">{emptyText}</p>;
    }

    return (
      <div className="mt-3 space-y-2">
        {items.map((material) => {
          const canEditMaterial =
            canManage && material.materialType === ownMaterialType;

          return (
            <article
              key={material.id}
              id={`program-task-material-${material.id}`}
              className={`scroll-mt-24 rounded-lg border p-3 transition-colors ${
                isTargetMaterial(material.id)
                  ? "border-[#457B9D] bg-sky-50 ring-2 ring-[#457B9D] shadow-md"
                  : "border-slate-200 bg-slate-50"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <a
                    href={material.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="wrap-break-words font-medium text-[#457B9D] hover:underline"
                  >
                    {material.title}
                  </a>

                  <p className="mt-1 break-all text-xs text-slate-500">
                    {material.url}
                  </p>

                  <p className="mt-2 text-xs text-slate-400">
                    Добавил: {material.createdByName}
                  </p>
                </div>

                {canEditMaterial && (
                  <div className="flex shrink-0 flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => startEditing(material)}
                      disabled={isPending}
                      className={`${buttonClass} border border-slate-300 text-slate-700`}
                    >
                      Редактировать
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setDeletingMaterialId(material.id);
                        setShowForm(false);
                        setEditingMaterialId(null);
                      }}
                      disabled={isPending}
                      className={`${buttonClass} border border-red-200 text-red-700`}
                    >
                      Удалить
                    </button>
                  </div>
                )}
              </div>

              {deletingMaterialId === material.id && (
                <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3">
                  <p className="text-sm text-red-800">
                    Удалить эту ссылку? Действие нельзя будет отменить.
                  </p>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => deleteMaterial(material.id)}
                      disabled={deleteMutation.isPending}
                      className={`${buttonClass} bg-red-600 text-white`}
                    >
                      Подтвердить удаление
                    </button>

                    <button
                      type="button"
                      onClick={() => setDeletingMaterialId(null)}
                      disabled={deleteMutation.isPending}
                      className={`${buttonClass} border border-slate-300 text-slate-700`}
                    >
                      Отмена
                    </button>
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>
    );
  }

  return (
    <section className="mt-5 border-t border-slate-100 pt-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h5 className="font-medium text-slate-800">
          Материалы и результаты работ
        </h5>

        {canManage && ownMaterialType !== null && (
          <button
            type="button"
            onClick={() => {
              if (showForm) {
                resetForm();
              } else {
                setDeletingMaterialId(null);
                setShowForm(true);
              }
            }}
            className={`${buttonClass} bg-[#1D3557] text-white`}
          >
            {showForm ? "Скрыть форму" : "Добавить ссылку"}
          </button>
        )}
      </div>

      {showForm && (
        <form
          onSubmit={saveMaterial}
          className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4"
        >
          <h6 className="font-medium text-slate-800">
            {editingMaterialId !== null
              ? "Редактирование ссылки"
              : ownMaterialType === "REFERENCE"
                ? "Новый материал или источник"
                : "Новый результат работы"}
          </h6>

          <div className="mt-3 space-y-3">
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-slate-700">
                Название
              </span>

              <input
                type="text"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={300}
                required
                className={inputClass}
                placeholder="Введите название"
              />
            </label>

            <label className="block">
              <span className="mb-1 block text-sm font-medium text-slate-700">
                Ссылка
              </span>

              <input
                type="url"
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                maxLength={2000}
                required
                className={inputClass}
                placeholder="https://example.com"
              />
            </label>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={isPending || !title.trim() || !url.trim()}
              className={`${buttonClass} bg-[#1D3557] text-white`}
            >
              {editingMaterialId !== null ? "Сохранить" : "Добавить"}
            </button>

            <button
              type="button"
              onClick={resetForm}
              disabled={isPending}
              className={`${buttonClass} border border-slate-300 text-slate-700`}
            >
              Отмена
            </button>
          </div>
        </form>
      )}

      {materialsQuery.isPending ? (
        <p className="mt-3 text-sm text-slate-500">Загружаем материалы...</p>
      ) : materialsQuery.isError ? (
        <p className="mt-3 text-sm text-red-600">
          Не удалось загрузить материалы задачи.
        </p>
      ) : (
        <div className="mt-4 space-y-5">
          <div>
            <h6 className="text-sm font-medium text-slate-700">
              Материалы и источники наставника
            </h6>

            {renderMaterialList(
              references,
              "Наставник пока не добавил материалы и источники.",
            )}
          </div>

          <div>
            <h6 className="text-sm font-medium text-slate-700">
              Результаты работы наставляемого
            </h6>

            {renderMaterialList(
              workResults,
              "Наставляемый пока не добавил результаты работы.",
            )}
          </div>
        </div>
      )}

      {!canManage && (
        <p className="mt-3 text-xs text-slate-500">
          Добавление и изменение материалов недоступно для текущего статуса
          задачи или ИПН.
        </p>
      )}
    </section>
  );
}

function TaskComments({
  programId,
  taskId,
  programStatus,
}: {
  programId: number;
  taskId: number;
  programStatus: MentorshipProgram["status"];
}) {
  const [content, setContent] = useState("");

  const commentsQuery = useProgramTaskComments(programId, taskId);
  const createMutation = useCreateProgramTaskComment();

  const canComment = programStatus !== "COMPLETED";

  function submitComment(event: { preventDefault: () => void }) {
    event.preventDefault();

    const trimmedContent = content.trim();

    if (!trimmedContent) {
      toast.error("Введите текст комментария.");
      return;
    }

    createMutation.mutate(
      {
        programId,
        taskId,
        request: {
          content: trimmedContent,
        },
      },
      {
        onSuccess: () => {
          setContent("");
          toast.success("Комментарий добавлен.");
        },
        onError: (error) => {
          toast.error(error.message);
        },
      },
    );
  }

  return (
    <section className="mt-5 border-t border-slate-100 pt-4">
      <h5 className="font-medium text-slate-800">Обсуждение задачи</h5>

      {commentsQuery.isPending ? (
        <p className="mt-3 text-sm text-slate-500">Загружаем комментарии...</p>
      ) : commentsQuery.isError ? (
        <p className="mt-3 text-sm text-red-600">
          Не удалось загрузить комментарии.
        </p>
      ) : commentsQuery.data?.length ? (
        <div className="mt-3 space-y-3">
          {commentsQuery.data.map((comment) => (
            <article key={comment.id} className="rounded-lg bg-slate-50 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium text-slate-800">
                  {comment.authorName}
                </p>

                <time
                  dateTime={comment.createdAt}
                  className="text-xs text-slate-400"
                >
                  {new Date(comment.createdAt).toLocaleString("ru-RU")}
                </time>
              </div>

              <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">
                {comment.content}
              </p>
            </article>
          ))}
        </div>
      ) : (
        <p className="mt-3 text-sm text-slate-500">Комментариев пока нет.</p>
      )}

      {canComment ? (
        <form onSubmit={submitComment} className="mt-4 space-y-3">
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-slate-700">
              Новый комментарий
            </span>

            <textarea
              value={content}
              onChange={(event) => setContent(event.target.value)}
              rows={3}
              maxLength={5000}
              placeholder="Введите комментарий..."
              className={inputClass}
            />
          </label>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-slate-400">{content.length}/5000</p>

            <button
              type="submit"
              disabled={createMutation.isPending || !content.trim()}
              className={`${buttonClass} bg-[#1D3557] text-white`}
            >
              Добавить комментарий
            </button>
          </div>
        </form>
      ) : (
        <p className="mt-3 text-sm text-slate-500">
          ИПН завершена. Добавление комментариев недоступно.
        </p>
      )}
    </section>
  );
}

const eventLevelNames: Record<string, string> = {
  FEDERAL: "Федеральное",
  REGIONAL: "Региональное",
  MUNICIPAL: "Муниципальное",
};

const eventFormatNames: Record<string, string> = {
  ONLINE: "Онлайн",
  OFFLINE: "Очно",
  HYBRID: "Смешанный формат",
};

function formatEventDate(value: string) {
  return new Date(value).toLocaleString("ru-RU", {
    dateStyle: "short",
    timeStyle: "short",
  });
}

function ProgramEventsSection({
  programId,
  programStatus,
  isMentor,
}: {
  programId: number;
  programStatus: MentorshipProgram["status"];
  isMentor: boolean;
}) {
  const [selectedEventId, setSelectedEventId] = useState("");
  const [editingEventId, setEditingEventId] = useState<number | null>(null);
  const [deletingEventId, setDeletingEventId] = useState<number | null>(null);
  const [participationResult, setParticipationResult] = useState("");
  const [notes, setNotes] = useState("");

  const eventsQuery = useProgramEvents(programId);

  const availableEventsQuery = useAvailableProgramEvents(
    programId,
    isMentor && programStatus === "IN_PROGRESS",
  );

  const addMutation = useAddProgramEvent();
  const updateMutation = useUpdateProgramEvent();
  const deleteMutation = useDeleteProgramEvent();

  const canManage = isMentor && programStatus === "IN_PROGRESS";
  const events = eventsQuery.data ?? [];
  const availableEvents = availableEventsQuery.data ?? [];

  const searchParams = useSearchParams();
  const targetProgramEventId = searchParams.get("programEventId");
  const isTargetProgramEvent = (eventId: number) =>
    targetProgramEventId === String(eventId);

  useEffect(() => {
    if (!targetProgramEventId || !eventsQuery.isSuccess) {
      return;
    }

    const eventId = Number(targetProgramEventId);

    if (!events.some((item) => item.id === eventId)) {
      return;
    }

    document.getElementById(`program-event-${eventId}`)?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, [targetProgramEventId, eventsQuery.isSuccess, events]);

  function addEvent() {
    const eventId = Number(selectedEventId);

    if (!eventId) {
      toast.error("Выберите мероприятие.");
      return;
    }

    addMutation.mutate(
      {
        programId,
        request: { eventId },
      },
      {
        onSuccess: () => {
          toast.success("Мероприятие добавлено в ИПН.");
          setSelectedEventId("");
        },
        onError: (error) => toast.error(error.message),
      },
    );
  }

  function startEditing(event: ProgramEvent) {
    setEditingEventId(event.id);
    setParticipationResult(event.participationResult ?? "");
    setNotes(event.notes ?? "");
    setDeletingEventId(null);
  }

  function cancelEditing() {
    setEditingEventId(null);
    setParticipationResult("");
    setNotes("");
  }

  function saveEvent(eventId: number) {
    updateMutation.mutate(
      {
        programId,
        programEventId: eventId,
        request: {
          participationResult: participationResult.trim() || null,
          notes: notes.trim() || null,
        },
      },
      {
        onSuccess: () => {
          toast.success("Информация о мероприятии обновлена.");
          cancelEditing();
        },
        onError: (error) => toast.error(error.message),
      },
    );
  }

  function deleteEvent(eventId: number) {
    deleteMutation.mutate(
      {
        programId,
        programEventId: eventId,
      },
      {
        onSuccess: () => {
          toast.success("Мероприятие удалено из ИПН.");
          setDeletingEventId(null);
        },
        onError: (error) => {
          toast.error(error.message);
          setDeletingEventId(null);
        },
      },
    );
  }

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold text-[#1D3557]">
          Мероприятия ИПН
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Мероприятия, используемые для профессионального развития участников
          пары.
        </p>
      </div>

      {canManage && (
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <h3 className="font-medium text-slate-800">Добавить мероприятие</h3>

          {availableEventsQuery.isPending ? (
            <p className="mt-3 text-sm text-slate-500">
              Загружаем доступные мероприятия...
            </p>
          ) : availableEventsQuery.isError ? (
            <p className="mt-3 text-sm text-red-600">
              Не удалось загрузить доступные мероприятия.
            </p>
          ) : availableEvents.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">
              Нет доступных мероприятий для этой пары и учебного года.
            </p>
          ) : (
            <div className="mt-3 flex flex-col gap-3 sm:flex-row">
              <select
                value={selectedEventId}
                onChange={(event) => setSelectedEventId(event.target.value)}
                className={inputClass}
              >
                <option value="">Выберите мероприятие</option>
                {availableEvents.map((event) => (
                  <option key={event.id} value={event.id}>
                    {event.name} — {formatEventDate(event.startAt)}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={addEvent}
                disabled={!selectedEventId || addMutation.isPending}
                className={`${buttonClass} shrink-0 bg-[#1D3557] text-white`}
              >
                Добавить в ИПН
              </button>
            </div>
          )}
        </div>
      )}

      {eventsQuery.isPending ? (
        <p className="text-sm text-slate-500">Загружаем мероприятия ИПН...</p>
      ) : eventsQuery.isError ? (
        <p className="text-sm text-red-600">
          Не удалось загрузить мероприятия ИПН.
        </p>
      ) : events.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
          В программу пока не добавлены мероприятия.
        </div>
      ) : (
        <div className="space-y-3">
          {events.map((programEvent) => {
            const event = programEvent.event;
            const isEditing = editingEventId === programEvent.id;
            const isDeleting = deletingEventId === programEvent.id;

            return (
              <article
                key={programEvent.id}
                id={`program-event-${programEvent.id}`}
                className={`scroll-mt-24 rounded-xl border p-5 transition-colors ${
                  isTargetProgramEvent(programEvent.id)
                    ? "border-[#457B9D] bg-sky-50 ring-2 ring-[#457B9D] shadow-md"
                    : "border-slate-200 bg-white"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold text-[#1D3557]">
                      {event.name}
                    </h3>

                    <p className="mt-1 text-xs text-slate-500">
                      {eventLevelNames[event.level] ?? event.level}
                      {" · "}
                      {eventFormatNames[event.format] ?? event.format}
                    </p>
                  </div>

                  <span
                    className={`rounded-full px-3 py-1 text-xs font-medium ${
                      event.active
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-red-100 text-red-800"
                    }`}
                  >
                    {event.active ? "Активно" : "Неактивно"}
                  </span>
                </div>

                <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                  <div>
                    <p className="font-medium text-slate-700">Начало</p>
                    <p className="mt-1 text-slate-600">
                      {formatEventDate(event.startAt)}
                    </p>
                  </div>

                  <div>
                    <p className="font-medium text-slate-700">Окончание</p>
                    <p className="mt-1 text-slate-600">
                      {formatEventDate(event.endAt)}
                    </p>
                  </div>

                  <div>
                    <p className="font-medium text-slate-700">Организатор</p>
                    <p className="mt-1 text-slate-600">
                      {event.organizerOrganizationName || "Не указан"}
                    </p>
                  </div>

                  <div>
                    <p className="font-medium text-slate-700">
                      Ответственное лицо
                    </p>
                    <p className="mt-1 text-slate-600">
                      {event.organizerPersonName || "Не указано"}
                    </p>
                  </div>
                </div>

                {event.description && (
                  <div className="mt-4">
                    <p className="text-sm font-medium text-slate-700">
                      Описание
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">
                      {event.description}
                    </p>
                  </div>
                )}

                {event.location && (
                  <p className="mt-3 text-sm text-slate-600">
                    <span className="font-medium text-slate-700">
                      Место проведения:
                    </span>{" "}
                    {event.location}
                  </p>
                )}

                {event.url && (
                  <p className="mt-3 text-sm">
                    <a
                      href={event.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="break-all text-[#457B9D] hover:underline"
                    >
                      Ссылка на мероприятие
                    </a>
                  </p>
                )}

                {event.speakers.length > 0 && (
                  <div className="mt-4">
                    <p className="text-sm font-medium text-slate-700">
                      Спикеры
                    </p>
                    <ul className="mt-2 space-y-1 text-sm text-slate-600">
                      {event.speakers.map((speaker) => (
                        <li key={speaker.id}>
                          {speaker.fullName}
                          {speaker.position ? ` — ${speaker.position}` : ""}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {event.materialLinks.length > 0 && (
                  <div className="mt-4">
                    <p className="text-sm font-medium text-slate-700">
                      Материалы мероприятия
                    </p>
                    <ul className="mt-2 space-y-2 text-sm">
                      {event.materialLinks.map((material) => (
                        <li key={material.id}>
                          <a
                            href={material.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="break-all text-[#457B9D] hover:underline"
                          >
                            {material.name}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {isEditing ? (
                  <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
                    <Field
                      label="Результат участия"
                      value={participationResult}
                      onChange={setParticipationResult}
                      multiline
                    />

                    <Field
                      label="Примечания наставника"
                      value={notes}
                      onChange={setNotes}
                      multiline
                    />

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => saveEvent(programEvent.id)}
                        disabled={updateMutation.isPending}
                        className={`${buttonClass} bg-[#1D3557] text-white`}
                      >
                        Сохранить
                      </button>

                      <button
                        type="button"
                        onClick={cancelEditing}
                        disabled={updateMutation.isPending}
                        className={`${buttonClass} border border-slate-300 text-slate-700`}
                      >
                        Отмена
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-4 space-y-3 border-t border-slate-100 pt-4">
                    <div>
                      <p className="text-sm font-medium text-slate-700">
                        Результат участия
                      </p>
                      <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">
                        {programEvent.participationResult || "Пока не указан"}
                      </p>
                    </div>

                    <div>
                      <p className="text-sm font-medium text-slate-700">
                        Примечания наставника
                      </p>
                      <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">
                        {programEvent.notes || "Нет примечаний"}
                      </p>
                    </div>
                  </div>
                )}

                {canManage && !isEditing && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => startEditing(programEvent)}
                      className={`${buttonClass} border border-slate-300 text-slate-700`}
                    >
                      Изменить результат
                    </button>

                    <button
                      type="button"
                      onClick={() => setDeletingEventId(programEvent.id)}
                      className={`${buttonClass} border border-red-200 text-red-700`}
                    >
                      Удалить из ИПН
                    </button>
                  </div>
                )}

                {isDeleting && (
                  <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3">
                    <p className="text-sm text-red-800">
                      Удалить мероприятие из ИПН? Если оно привязано к задачам,
                      сначала потребуется удалить эти привязки.
                    </p>

                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => deleteEvent(programEvent.id)}
                        disabled={deleteMutation.isPending}
                        className={`${buttonClass} bg-red-600 text-white`}
                      >
                        Подтвердить удаление
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeletingEventId(null)}
                        disabled={deleteMutation.isPending}
                        className={`${buttonClass} border border-slate-300 text-slate-700`}
                      >
                        Отмена
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

function TaskEventLinks({
  programId,
  task,
  programEvents,
  programStatus,
  isMentor,
}: {
  programId: number;
  task: ProgramTask;
  programEvents: ProgramEvent[];
  programStatus: MentorshipProgram["status"];
  isMentor: boolean;
}) {
  const [selectedEventId, setSelectedEventId] = useState("");
  const [removingEventId, setRemovingEventId] = useState<number | null>(null);

  const addMutation = useAddProgramEventToTask();
  const removeMutation = useRemoveProgramEventFromTask();

  const canManage =
    isMentor &&
    programStatus === "IN_PROGRESS" &&
    ["PLANNED", "IN_PROGRESS", "REVISION_REQUIRED"].includes(task.status);

  const linkedIds = new Set(task.events.map((item) => item.programEvent.id));

  const availableEvents = programEvents.filter(
    (item) => !linkedIds.has(item.id),
  );

  const searchParams = useSearchParams();
  const targetTaskEventId = searchParams.get("taskEventId");
  const isTargetTaskEvent = (eventLinkId: number) =>
    targetTaskEventId === String(eventLinkId);

  useEffect(() => {
    if (!targetTaskEventId) {
      return;
    }

    const eventLinkId = Number(targetTaskEventId);

    if (!task.events.some((item) => item.id === eventLinkId)) {
      return;
    }

    document
      .getElementById(`program-task-event-${eventLinkId}`)
      ?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
  }, [targetTaskEventId, task.events]);

  function addEvent() {
    const programEventId = Number(selectedEventId);

    if (!programEventId) {
      toast.error("Выберите мероприятие.");
      return;
    }

    addMutation.mutate(
      {
        programId,
        taskId: task.id,
        programEventId,
      },
      {
        onSuccess: () => {
          toast.success("Мероприятие привязано к задаче.");
          setSelectedEventId("");
        },
        onError: (error) => toast.error(error.message),
      },
    );
  }

  function removeEvent(programEventId: number) {
    removeMutation.mutate(
      {
        programId,
        taskId: task.id,
        programEventId,
      },
      {
        onSuccess: () => {
          toast.success("Мероприятие отвязано от задачи.");
          setRemovingEventId(null);
        },
        onError: (error) => {
          toast.error(error.message);
          setRemovingEventId(null);
        },
      },
    );
  }

  return (
    <section className="mt-5 border-t border-slate-100 pt-4">
      <h5 className="font-medium text-slate-800">
        Мероприятия, связанные с задачей
      </h5>

      {task.events.length === 0 ? (
        <p className="mt-2 text-sm text-slate-500">
          К этой задаче пока не привязаны мероприятия.
        </p>
      ) : (
        <div className="mt-3 space-y-2">
          {task.events.map((link: ProgramTaskEvent) => {
            const event = link.programEvent.event;
            const isRemoving = removingEventId === link.programEvent.id;

            return (
              <article
                key={link.id}
                id={`program-task-event-${link.id}`}
                className={`scroll-mt-24 rounded-lg border p-3 transition-colors ${
                  isTargetTaskEvent(link.id)
                    ? "border-[#457B9D] bg-sky-50 ring-2 ring-[#457B9D] shadow-md"
                    : "border-slate-200 bg-slate-50"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-slate-800">{event.name}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {formatEventDate(event.startAt)}
                      {" · "}
                      {eventFormatNames[event.format] ?? event.format}
                    </p>
                  </div>

                  {canManage && (
                    <button
                      type="button"
                      onClick={() =>
                        setRemovingEventId(
                          isRemoving ? null : link.programEvent.id,
                        )
                      }
                      className="text-sm text-red-600 hover:underline"
                    >
                      Отвязать
                    </button>
                  )}
                </div>

                {event.url && (
                  <a
                    href={event.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-block break-all text-sm text-[#457B9D] hover:underline"
                  >
                    Открыть мероприятие
                  </a>
                )}

                {isRemoving && (
                  <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3">
                    <p className="text-sm text-red-800">
                      Удалить связь мероприятия с этой задачей? Само мероприятие
                      останется в ИПН.
                    </p>

                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => removeEvent(link.programEvent.id)}
                        disabled={removeMutation.isPending}
                        className={`${buttonClass} bg-red-600 text-white`}
                      >
                        Подтвердить
                      </button>

                      <button
                        type="button"
                        onClick={() => setRemovingEventId(null)}
                        disabled={removeMutation.isPending}
                        className={`${buttonClass} border border-slate-300 text-slate-700`}
                      >
                        Отмена
                      </button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {canManage && (
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <select
            value={selectedEventId}
            onChange={(event) => setSelectedEventId(event.target.value)}
            className={inputClass}
          >
            <option value="">Выберите мероприятие из ИПН</option>
            {availableEvents.map((item) => (
              <option key={item.id} value={item.id}>
                {item.event.name} — {formatEventDate(item.event.startAt)}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={addEvent}
            disabled={!selectedEventId || addMutation.isPending}
            className={`${buttonClass} shrink-0 bg-[#1D3557] text-white`}
          >
            Привязать
          </button>
        </div>
      )}

      {canManage && availableEvents.length === 0 && task.events.length > 0 && (
        <p className="mt-2 text-xs text-slate-500">
          Все мероприятия ИПН уже привязаны к этой задаче.
        </p>
      )}
    </section>
  );
}

function TaskCard({
  task,
  programId,
  isMentor,
  isMentee,
  programStatus,
  stages,
  approvedDeficits,
  programEvents,
}: {
  task: ProgramTask;
  programId: number;
  isMentor: boolean;
  isMentee: boolean;
  programStatus: MentorshipProgram["status"];
  stages: ProgramStage[];
  approvedDeficits: ProfessionalDeficit[];
  programEvents: ProgramEvent[];
}) {
  const [editing, setEditing] = useState(false);
  const [actualResult, setActualResult] = useState(task.actualResult ?? "");
  const [executionDescription, setExecutionDescription] = useState(
    task.executionDescription ?? "",
  );
  const [reviewComment, setReviewComment] = useState("");
  const [reviewDecision, setReviewDecision] =
    useState<ProgramTaskReviewDecision>("APPROVED");

  const resultMutation = useUpdateProgramTaskResult();
  const submitMutation = useSubmitProgramTask();
  const reviewMutation = useReviewProgramTask();

  const searchParams = useSearchParams();
  const targetTaskId = searchParams.get("taskId");
  const isTargetTask =
    targetTaskId === String(task.id) &&
    !searchParams.has("materialId") &&
    !searchParams.has("taskEventId");

  const canEditResult =
    programStatus === "IN_PROGRESS" &&
    isMentee &&
    ["PLANNED", "IN_PROGRESS", "REVISION_REQUIRED"].includes(task.status);

  const canReview =
    programStatus === "IN_PROGRESS" && isMentor && task.status === "SUBMITTED";

  const [editForm, setEditForm] = useState({
    stageId: task.stageId,
    title: task.title,
    direction: task.direction ?? "",
    description: task.description ?? "",
    goal: task.goal,
    mentorActivity: task.mentorActivity ?? "",
    menteeActivity: task.menteeActivity ?? "",
    startDate: task.startDate ?? "",
    dueDate: task.dueDate,
    expectedResult: task.expectedResult,
    deficitIds: task.deficits
      .filter((item) => item.status === "APPROVED")
      .map((item) => item.deficitId),
  });

  const updateMutation = useUpdateProgramTask();

  const canEditTask =
    programStatus === "IN_PROGRESS" &&
    isMentor &&
    ["PLANNED", "IN_PROGRESS", "REVISION_REQUIRED"].includes(task.status);

  function saveResult() {
    if (!actualResult.trim() || !executionDescription.trim()) {
      toast.error("Заполните результат и описание выполнения.");
      return;
    }

    resultMutation.mutate(
      {
        programId,
        taskId: task.id,
        request: {
          actualResult: actualResult.trim(),
          executionDescription: executionDescription.trim(),
        },
      },
      {
        onSuccess: () => toast.success("Результат задачи сохранён."),
        onError: (error) => toast.error(error.message),
      },
    );
  }

  function submitResult() {
    submitMutation.mutate(
      { programId, taskId: task.id },
      {
        onSuccess: () => toast.success("Результат отправлен наставнику."),
        onError: (error) => toast.error(error.message),
      },
    );
  }

  function reviewTask() {
    if (reviewDecision === "REVISION_REQUESTED" && !reviewComment.trim()) {
      toast.error("Для возврата задачи укажите комментарий.");
      return;
    }

    reviewMutation.mutate(
      {
        programId,
        taskId: task.id,
        request: {
          decision: reviewDecision,
          comment: reviewComment.trim() || null,
        },
      },
      {
        onSuccess: () => {
          toast.success(
            reviewDecision === "APPROVED"
              ? "Задача завершена."
              : "Задача возвращена на доработку.",
          );
          setReviewComment("");
        },
        onError: (error) => toast.error(error.message),
      },
    );
  }

  function saveTask() {
    if (
      !editForm.title.trim() ||
      !editForm.goal.trim() ||
      !editForm.dueDate ||
      !editForm.expectedResult.trim()
    ) {
      toast.error("Заполните обязательные поля задачи.");
      return;
    }

    if (editForm.startDate && editForm.startDate > editForm.dueDate) {
      toast.error("Дата начала не может быть позже срока выполнения.");
      return;
    }

    updateMutation.mutate(
      {
        programId,
        taskId: task.id,
        request: {
          ...editForm,
          title: editForm.title.trim(),
          goal: editForm.goal.trim(),
          expectedResult: editForm.expectedResult.trim(),
          direction: editForm.direction.trim() || null,
          description: editForm.description.trim() || null,
          mentorActivity: editForm.mentorActivity.trim() || null,
          menteeActivity: editForm.menteeActivity.trim() || null,
          startDate: editForm.startDate || null,
          deficitIds: editForm.deficitIds,
        },
      },
      {
        onSuccess: () => {
          toast.success("Задача обновлена.");
          setEditing(false);
        },
        onError: (error) => toast.error(error.message),
      },
    );
  }

  return (
    <article
      id={`program-task-${task.id}`}
      className={`scroll-mt-24 rounded-xl border p-5 transition-colors ${
        isTargetTask
          ? "border-[#457B9D] bg-sky-50 ring-2 ring-[#457B9D] shadow-md"
          : "border-slate-200 bg-white"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h4 className="font-semibold text-[#1D3557]">{task.title}</h4>
          <p className="mt-1 text-xs text-slate-500">
            Срок:{" "}
            {new Date(`${task.dueDate}T00:00:00`).toLocaleDateString("ru-RU")}
          </p>
        </div>

        <Status
          value={task.status}
          names={taskStatusNames}
          classes={taskStatusClasses}
        />
      </div>

      {editing ? (
        <div className="mt-4 space-y-3">
          <label className="block text-sm font-medium text-slate-700">
            Этап программы
            <select
              value={editForm.stageId}
              onChange={(event) =>
                setEditForm((current) => ({
                  ...current,
                  stageId: Number(event.target.value),
                }))
              }
              className={inputClass}
              required
            >
              {stages.map((stage, index) => (
                <option key={stage.id} value={stage.id}>
                  {index + 1}. {stage.title}
                </option>
              ))}
            </select>
          </label>
          <Field
            label="Название"
            value={editForm.title}
            onChange={(value) =>
              setEditForm((current) => ({ ...current, title: value }))
            }
            required
          />
          <Field
            label="Направление"
            value={editForm.direction}
            onChange={(value) =>
              setEditForm((current) => ({ ...current, direction: value }))
            }
          />
          <Field
            label="Описание"
            value={editForm.description}
            onChange={(value) =>
              setEditForm((current) => ({ ...current, description: value }))
            }
            multiline
          />
          <Field
            label="Цель задачи"
            value={editForm.goal}
            onChange={(value) =>
              setEditForm((current) => ({ ...current, goal: value }))
            }
            multiline
            required
          />
          <Field
            label="Деятельность наставника"
            value={editForm.mentorActivity}
            onChange={(value) =>
              setEditForm((current) => ({ ...current, mentorActivity: value }))
            }
            multiline
          />
          <Field
            label="Деятельность наставляемого"
            value={editForm.menteeActivity}
            onChange={(value) =>
              setEditForm((current) => ({ ...current, menteeActivity: value }))
            }
            multiline
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label="Дата начала"
              type="date"
              value={editForm.startDate}
              onChange={(value) =>
                setEditForm((current) => ({ ...current, startDate: value }))
              }
            />
            <Field
              label="Срок выполнения"
              type="date"
              value={editForm.dueDate}
              onChange={(value) =>
                setEditForm((current) => ({ ...current, dueDate: value }))
              }
              required
            />
          </div>
          <Field
            label="Ожидаемый результат"
            value={editForm.expectedResult}
            onChange={(value) =>
              setEditForm((current) => ({ ...current, expectedResult: value }))
            }
            multiline
            required
          />

          <div>
            <p className="mb-2 text-sm font-medium text-slate-700">
              Связанные согласованные дефициты
            </p>

            {approvedDeficits.length > 0 ? (
              <div className="space-y-2 rounded-lg border border-slate-200 p-3">
                {approvedDeficits.map((deficit) => (
                  <label
                    key={deficit.id}
                    className="flex items-start gap-2 text-sm text-slate-700"
                  >
                    <input
                      type="checkbox"
                      checked={editForm.deficitIds.includes(deficit.id)}
                      onChange={(event) => {
                        setEditForm((current) => ({
                          ...current,
                          deficitIds: event.target.checked
                            ? [...current.deficitIds, deficit.id]
                            : current.deficitIds.filter(
                                (id) => id !== deficit.id,
                              ),
                        }));
                      }}
                      className="mt-1"
                    />
                    <span>{deficit.title}</span>
                  </label>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500">
                Нет согласованных дефицитов.
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={saveTask}
              disabled={updateMutation.isPending}
              className={`${buttonClass} bg-[#1D3557] text-white`}
            >
              Сохранить задачу
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className={`${buttonClass} border border-slate-300 text-slate-700`}
            >
              Отмена
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="mt-4 space-y-3 text-sm">
            {task.direction && (
              <p>
                <span className="font-medium">Направление:</span>{" "}
                {task.direction}
              </p>
            )}
            {task.description && (
              <p className="whitespace-pre-wrap text-slate-600">
                {task.description}
              </p>
            )}
            <p>
              <span className="font-medium">Цель:</span> {task.goal}
            </p>
            {task.mentorActivity && (
              <p>
                <span className="font-medium">Деятельность наставника:</span>{" "}
                {task.mentorActivity}
              </p>
            )}
            {task.menteeActivity && (
              <p>
                <span className="font-medium">Деятельность наставляемого:</span>{" "}
                {task.menteeActivity}
              </p>
            )}
            <p>
              <span className="font-medium">Ожидаемый результат:</span>{" "}
              {task.expectedResult}
            </p>

            {task.deficits.length > 0 && (
              <div>
                <p className="font-medium">Связанные дефициты:</p>
                <ul className="mt-1 list-inside list-disc text-slate-600">
                  {task.deficits.map((deficit) => (
                    <li key={deficit.deficitId}>{deficit.title}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {canEditTask && (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className={`${buttonClass} mt-4 border border-slate-300 text-slate-700`}
            >
              Редактировать задачу
            </button>
          )}
        </>
      )}

      {(task.actualResult || task.executionDescription) && (
        <div className="mt-4 rounded-lg bg-slate-50 p-4 text-sm">
          <h5 className="font-medium text-slate-800">Результат выполнения</h5>
          {task.actualResult && (
            <p className="mt-2 whitespace-pre-wrap text-slate-600">
              {task.actualResult}
            </p>
          )}
          {task.executionDescription && (
            <p className="mt-2 whitespace-pre-wrap text-slate-600">
              {task.executionDescription}
            </p>
          )}
        </div>
      )}

      {task.reviewComment && (
        <div className="mt-3 rounded-lg border border-orange-200 bg-orange-50 p-3 text-sm text-orange-900">
          <p className="font-medium">Комментарий наставника</p>
          <p className="mt-1 whitespace-pre-wrap">{task.reviewComment}</p>
        </div>
      )}

      {canEditResult && !editing && (
        <div className="mt-5 border-t border-slate-100 pt-4">
          <h5 className="font-medium text-slate-800">Заполнение результата</h5>

          <div className="mt-3 space-y-3">
            <Field
              label="Полученный результат"
              value={actualResult}
              onChange={setActualResult}
              multiline
              required
            />
            <Field
              label="Описание выполнения"
              value={executionDescription}
              onChange={setExecutionDescription}
              multiline
              required
            />
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={saveResult}
              disabled={resultMutation.isPending}
              className={`${buttonClass} bg-[#1D3557] text-white`}
            >
              Сохранить результат
            </button>

            <button
              type="button"
              onClick={submitResult}
              disabled={
                submitMutation.isPending ||
                !actualResult.trim() ||
                !executionDescription.trim()
              }
              className={`${buttonClass} bg-[#457B9D] text-white`}
            >
              Отправить наставнику
            </button>
          </div>
        </div>
      )}

      {canReview && (
        <div className="mt-5 border-t border-slate-100 pt-4">
          <h5 className="font-medium text-slate-800">Проверка результата</h5>

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="text-sm text-slate-700">
              Решение
              <select
                value={reviewDecision}
                onChange={(event) =>
                  setReviewDecision(
                    event.target.value as ProgramTaskReviewDecision,
                  )
                }
                className={inputClass}
              >
                <option value="APPROVED">Принять результат</option>
                <option value="REVISION_REQUESTED">Вернуть на доработку</option>
              </select>
            </label>

            <Field
              label="Комментарий"
              value={reviewComment}
              onChange={setReviewComment}
            />
          </div>

          <button
            type="button"
            onClick={reviewTask}
            disabled={reviewMutation.isPending}
            className={`${buttonClass} mt-3 bg-[#1D3557] text-white`}
          >
            Сохранить решение
          </button>
        </div>
      )}

      <TaskEventLinks
        programId={programId}
        task={task}
        programEvents={programEvents}
        programStatus={programStatus}
        isMentor={isMentor}
      />

      <TaskMaterials
        programId={programId}
        taskId={task.id}
        programStatus={programStatus}
        taskStatus={task.status}
        isMentor={isMentor}
        isMentee={isMentee}
      />

      <TaskComments
        programId={programId}
        taskId={task.id}
        programStatus={programStatus}
      />
    </article>
  );
}

export function ProgramWorkspace({ program, isMentor, isMentee }: Props) {
  const canEditDeficits = [
    "DRAFT",
    "REVISION_REQUIRED",
    "IN_PROGRESS",
  ].includes(program.status);

  const canCreateTasks = isMentor && program.status === "IN_PROGRESS";

  const deficitsQuery = useProfessionalDeficits(program.id);
  const tasksQuery = useProgramTasks(program.id);

  const programEventsQuery = useProgramEvents(program.id);
  const programEvents = programEventsQuery.data ?? [];

  const createDeficitMutation = useCreateProfessionalDeficit();
  const createTaskMutation = useCreateProgramTask();

  const [showDeficitForm, setShowDeficitForm] = useState(false);
  const [showTaskForm, setShowTaskForm] = useState(false);

  const searchParams = useSearchParams();
  const targetTaskId = searchParams.get("taskId");

  useEffect(() => {
    if (!targetTaskId || !tasksQuery.isSuccess) {
      return;
    }

    // Если требуется открыть вложенный элемент задачи,
    // прокрутку выполнит соответствующий дочерний компонент.
    if (searchParams.has("materialId") || searchParams.has("taskEventId")) {
      return;
    }

    const taskId = Number(targetTaskId);

    if (!Number.isInteger(taskId) || taskId <= 0) {
      return;
    }

    const taskElement = document.getElementById(`program-task-${taskId}`);

    taskElement?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, [targetTaskId, searchParams, tasksQuery.isSuccess, tasksQuery.data]);

  const [deficitForm, setDeficitForm] =
    useState<SaveProfessionalDeficitRequest>({
      title: "",
      description: "",
      diagnosticResult: "",
      targetResult: "",
      priority: null,
    });

  const [taskForm, setTaskForm] = useState<CreateProgramTaskRequest>({
    title: "",
    direction: "",
    description: "",
    goal: "",
    mentorActivity: "",
    menteeActivity: "",
    startDate: "",
    dueDate: "",
    expectedResult: "",
    deficitIds: [],
  });

  const [selectedStageId, setSelectedStageId] = useState<number>(
    program.stages[0]?.id ?? 0,
  );

  function resetDeficitForm() {
    setDeficitForm({
      title: "",
      description: "",
      diagnosticResult: "",
      targetResult: "",
      priority: null,
    });
    setShowDeficitForm(false);
  }

  function createDeficit(event: { preventDefault: () => void }) {
    event.preventDefault();

    if (
      !deficitForm.title.trim() ||
      !deficitForm.description.trim() ||
      !deficitForm.diagnosticResult.trim() ||
      !deficitForm.targetResult.trim()
    ) {
      toast.error("Заполните все обязательные поля дефицита.");
      return;
    }

    createDeficitMutation.mutate(
      {
        programId: program.id,
        request: {
          ...deficitForm,
          title: deficitForm.title.trim(),
          description: deficitForm.description.trim(),
          diagnosticResult: deficitForm.diagnosticResult.trim(),
          targetResult: deficitForm.targetResult.trim(),
        },
      },
      {
        onSuccess: () => {
          toast.success("Профессиональный дефицит добавлен.");
          resetDeficitForm();
        },
        onError: (error) => toast.error(error.message),
      },
    );
  }

  function createTask(event: { preventDefault: () => void }) {
    event.preventDefault();

    if (
      !taskForm.title.trim() ||
      !taskForm.goal.trim() ||
      !taskForm.dueDate ||
      !taskForm.expectedResult.trim() ||
      !selectedStageId
    ) {
      toast.error("Заполните обязательные поля задачи и выберите этап.");
      return;
    }

    if (taskForm.startDate && taskForm.startDate > taskForm.dueDate) {
      toast.error("Дата начала не может быть позже срока выполнения.");
      return;
    }

    createTaskMutation.mutate(
      {
        programId: program.id,
        stageId: selectedStageId,
        request: {
          ...taskForm,
          title: taskForm.title.trim(),
          goal: taskForm.goal.trim(),
          expectedResult: taskForm.expectedResult.trim(),
          direction: taskForm.direction?.trim() || null,
          description: taskForm.description?.trim() || null,
          mentorActivity: taskForm.mentorActivity?.trim() || null,
          menteeActivity: taskForm.menteeActivity?.trim() || null,
          startDate: taskForm.startDate || null,
        },
      },
      {
        onSuccess: () => {
          toast.success("Задача добавлена.");
          setTaskForm({
            title: "",
            direction: "",
            description: "",
            goal: "",
            mentorActivity: "",
            menteeActivity: "",
            startDate: "",
            dueDate: "",
            expectedResult: "",
            deficitIds: [],
          });
          setShowTaskForm(false);
        },
        onError: (error) => toast.error(error.message),
      },
    );
  }

  const approvedDeficits =
    deficitsQuery.data?.filter((item) => item.status === "APPROVED") ?? [];

  return (
    <div className="space-y-6">
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold text-[#1D3557]">
              Профессиональные дефициты
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Определение профессиональных затруднений и планируемых
              результатов.
            </p>
          </div>

          {canEditDeficits && (
            <button
              type="button"
              onClick={() => setShowDeficitForm((value) => !value)}
              className={`${buttonClass} bg-[#1D3557] text-white`}
            >
              {showDeficitForm ? "Скрыть форму" : "Добавить дефицит"}
            </button>
          )}
        </div>

        {showDeficitForm && (
          <form
            onSubmit={createDeficit}
            className="rounded-xl border border-slate-200 bg-white p-5"
          >
            <h3 className="font-semibold text-[#1D3557]">
              Новый профессиональный дефицит
            </h3>

            <div className="mt-4 grid gap-4">
              <Field
                label="Название"
                value={deficitForm.title}
                onChange={(value) =>
                  setDeficitForm((current) => ({ ...current, title: value }))
                }
                required
              />
              <Field
                label="Описание"
                value={deficitForm.description}
                onChange={(value) =>
                  setDeficitForm((current) => ({
                    ...current,
                    description: value,
                  }))
                }
                multiline
                required
              />
              <Field
                label="Результат диагностики"
                value={deficitForm.diagnosticResult}
                onChange={(value) =>
                  setDeficitForm((current) => ({
                    ...current,
                    diagnosticResult: value,
                  }))
                }
                multiline
                required
              />
              <Field
                label="Целевой результат"
                value={deficitForm.targetResult}
                onChange={(value) =>
                  setDeficitForm((current) => ({
                    ...current,
                    targetResult: value,
                  }))
                }
                multiline
                required
              />
              <Field
                label="Приоритет"
                type="number"
                value={deficitForm.priority?.toString() ?? ""}
                onChange={(value) =>
                  setDeficitForm((current) => ({
                    ...current,
                    priority: value === "" ? null : Number(value),
                  }))
                }
              />
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={createDeficitMutation.isPending}
                className={`${buttonClass} bg-[#1D3557] text-white`}
              >
                Добавить
              </button>
              <button
                type="button"
                onClick={resetDeficitForm}
                className={`${buttonClass} border border-slate-300 text-slate-700`}
              >
                Отмена
              </button>
            </div>
          </form>
        )}

        {deficitsQuery.isPending ? (
          <p className="text-sm text-slate-500">
            Загружаем профессиональные дефициты...
          </p>
        ) : deficitsQuery.isError ? (
          <p className="text-sm text-red-600">
            Не удалось загрузить профессиональные дефициты.
          </p>
        ) : deficitsQuery.data?.length ? (
          <div className="space-y-3">
            {deficitsQuery.data.map((deficit) => (
              <DeficitCard
                key={deficit.id}
                deficit={deficit}
                programId={program.id}
                canEdit={canEditDeficits}
                isMentor={isMentor}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
            Профессиональные дефициты пока не добавлены.
          </div>
        )}
      </section>

      <ProgramEventsSection
        programId={program.id}
        programStatus={program.status}
        isMentor={isMentor}
      />

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold text-[#1D3557]">
              Задачи программы
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Задачи распределены по трём этапам ИПН.
            </p>
          </div>

          {canCreateTasks && (
            <button
              type="button"
              onClick={() => setShowTaskForm((value) => !value)}
              className={`${buttonClass} bg-[#1D3557] text-white`}
            >
              {showTaskForm ? "Скрыть форму" : "Добавить задачу"}
            </button>
          )}
        </div>

        {showTaskForm && (
          <form
            onSubmit={createTask}
            className="rounded-xl border border-slate-200 bg-white p-5"
          >
            <h3 className="font-semibold text-[#1D3557]">Новая задача</h3>

            <div className="mt-4 space-y-4">
              <label className="block text-sm font-medium text-slate-700">
                Этап программы
                <select
                  value={selectedStageId}
                  onChange={(event) =>
                    setSelectedStageId(Number(event.target.value))
                  }
                  className={inputClass}
                  required
                >
                  {program.stages.map((stage, index) => (
                    <option key={stage.id} value={stage.id}>
                      {index + 1}. {stage.title}
                    </option>
                  ))}
                </select>
              </label>

              <Field
                label="Название задачи"
                value={taskForm.title}
                onChange={(value) =>
                  setTaskForm((current) => ({ ...current, title: value }))
                }
                required
              />
              <Field
                label="Направление"
                value={taskForm.direction ?? ""}
                onChange={(value) =>
                  setTaskForm((current) => ({ ...current, direction: value }))
                }
              />
              <Field
                label="Описание"
                value={taskForm.description ?? ""}
                onChange={(value) =>
                  setTaskForm((current) => ({
                    ...current,
                    description: value,
                  }))
                }
                multiline
              />
              <Field
                label="Цель задачи"
                value={taskForm.goal}
                onChange={(value) =>
                  setTaskForm((current) => ({ ...current, goal: value }))
                }
                multiline
                required
              />
              <Field
                label="Деятельность наставника"
                value={taskForm.mentorActivity ?? ""}
                onChange={(value) =>
                  setTaskForm((current) => ({
                    ...current,
                    mentorActivity: value,
                  }))
                }
                multiline
              />
              <Field
                label="Деятельность наставляемого"
                value={taskForm.menteeActivity ?? ""}
                onChange={(value) =>
                  setTaskForm((current) => ({
                    ...current,
                    menteeActivity: value,
                  }))
                }
                multiline
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Дата начала"
                  type="date"
                  value={taskForm.startDate ?? ""}
                  onChange={(value) =>
                    setTaskForm((current) => ({ ...current, startDate: value }))
                  }
                />
                <Field
                  label="Срок выполнения"
                  type="date"
                  value={taskForm.dueDate}
                  onChange={(value) =>
                    setTaskForm((current) => ({ ...current, dueDate: value }))
                  }
                  required
                />
              </div>

              <Field
                label="Ожидаемый результат"
                value={taskForm.expectedResult}
                onChange={(value) =>
                  setTaskForm((current) => ({
                    ...current,
                    expectedResult: value,
                  }))
                }
                multiline
                required
              />

              <div>
                <p className="mb-2 text-sm font-medium text-slate-700">
                  Связанные согласованные дефициты
                </p>

                {approvedDeficits.length ? (
                  <div className="space-y-2 rounded-lg border border-slate-200 p-3">
                    {approvedDeficits.map((deficit) => (
                      <label
                        key={deficit.id}
                        className="flex items-start gap-2 text-sm text-slate-700"
                      >
                        <input
                          type="checkbox"
                          checked={
                            taskForm.deficitIds?.includes(deficit.id) ?? false
                          }
                          onChange={(event) => {
                            setTaskForm((current) => {
                              const ids = current.deficitIds ?? [];
                              return {
                                ...current,
                                deficitIds: event.target.checked
                                  ? [...ids, deficit.id]
                                  : ids.filter((id) => id !== deficit.id),
                              };
                            });
                          }}
                          className="mt-1"
                        />
                        <span>{deficit.title}</span>
                      </label>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-slate-500">
                    Нет согласованных дефицитов. Задачу можно создать без
                    привязки к ним.
                  </p>
                )}
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={createTaskMutation.isPending}
                className={`${buttonClass} bg-[#1D3557] text-white`}
              >
                Создать задачу
              </button>
              <button
                type="button"
                onClick={() => setShowTaskForm(false)}
                className={`${buttonClass} border border-slate-300 text-slate-700`}
              >
                Отмена
              </button>
            </div>
          </form>
        )}

        {tasksQuery.isPending ? (
          <p className="text-sm text-slate-500">Загружаем задачи...</p>
        ) : tasksQuery.isError ? (
          <p className="text-sm text-red-600">
            Не удалось загрузить задачи программы.
          </p>
        ) : (
          <div className="space-y-5">
            {program.stages.map((stage: ProgramStage, index) => {
              const stageTasks =
                tasksQuery.data?.filter((task) => task.stageId === stage.id) ??
                [];

              return (
                <section
                  key={stage.id}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-5"
                >
                  <div className="mb-4">
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                      Этап {index + 1}
                    </p>
                    <h3 className="mt-1 font-semibold text-[#1D3557]">
                      {stage.title}
                    </h3>
                    {stage.description && (
                      <p className="mt-1 text-sm text-slate-600">
                        {stage.description}
                      </p>
                    )}
                  </div>

                  {stageTasks.length ? (
                    <div className="space-y-3">
                      {stageTasks.map((task) => (
                        <TaskCard
                          key={task.id}
                          task={task}
                          programId={program.id}
                          isMentor={isMentor}
                          isMentee={isMentee}
                          programStatus={program.status}
                          stages={program.stages}
                          approvedDeficits={approvedDeficits}
                          programEvents={programEvents}
                        />
                      ))}
                    </div>
                  ) : (
                    <p className="rounded-lg border border-dashed border-slate-300 bg-white p-4 text-sm text-slate-500">
                      На этом этапе пока нет задач.
                    </p>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
