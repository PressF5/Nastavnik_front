"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCheck, ChevronLeft, ChevronRight, Bell } from "lucide-react";
import { toast } from "sonner";

import { DashboardPageHeader } from "@/components/dashboard/dashboard-page-header";
import {
  useNotifications,
  useMarkNotificationAsRead,
  useMarkAllNotificationsAsRead,
  useUnreadNotificationCount,
} from "@/hooks/use-notifications";
import { notificationApi } from "@/lib/mentorship-program-api";

const PAGE_SIZE = 20;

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

export default function NotificationsPage() {
  const router = useRouter();

  const [page, setPage] = useState(0);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [openingId, setOpeningId] = useState<number | null>(null);

  const notificationsQuery = useNotifications(page, PAGE_SIZE, unreadOnly);

  const markAsReadMutation = useMarkNotificationAsRead();
  const markAllMutation = useMarkAllNotificationsAsRead();

  const notifications = notificationsQuery.data?.content ?? [];
  const totalPages = notificationsQuery.data?.totalPages ?? 0;
  const totalElements = notificationsQuery.data?.totalElements ?? 0;

  const unreadCountQuery = useUnreadNotificationCount();
  const unreadCount = unreadCountQuery.data?.count ?? 0;

  useEffect(() => {
    if (notificationsQuery.isPending || notificationsQuery.isError) {
      return;
    }

    if (totalPages === 0 && page !== 0) {
      setPage(0);
      return;
    }

    if (totalPages > 0 && page >= totalPages) {
      setPage(totalPages - 1);
    }
  }, [
    page,
    totalPages,
    notificationsQuery.isPending,
    notificationsQuery.isError,
  ]);

  async function openNotification(notificationId: number, isRead: boolean) {
    if (openingId !== null) return;

    setOpeningId(notificationId);

    try {
      const target = await notificationApi.getTarget(notificationId);

      if (!isRead) {
        await markAsReadMutation.mutateAsync(notificationId);
      }

      if (target.targetType === "NONE" || !target.mentorshipId) {
        toast.info("Для этого уведомления переход не предусмотрен.");
        return;
      }

      const params = new URLSearchParams();

      switch (target.targetType) {
        case "TASK":
          if (target.taskId) {
            params.set("taskId", String(target.taskId));
          }
          break;

        case "DEFICIT":
          if (target.relatedEntityId) {
            params.set("deficitId", String(target.relatedEntityId));
          }
          break;

        case "PROGRAM_EVENT":
          if (target.relatedEntityId) {
            params.set("programEventId", String(target.relatedEntityId));
          }
          break;

        case "TASK_MATERIAL":
          if (target.taskId) {
            params.set("taskId", String(target.taskId));
          }
          if (target.relatedEntityId) {
            params.set("materialId", String(target.relatedEntityId));
          }
          break;

        case "TASK_EVENT":
          if (target.taskId) {
            params.set("taskId", String(target.taskId));
          }
          if (target.relatedEntityId) {
            params.set("taskEventId", String(target.relatedEntityId));
          }
          break;

        case "PROGRAM":
          break;
      }

      const query = params.toString();

      router.push(
        `/dashboard/mentorships/${target.mentorshipId}/program${
          query ? `?${query}` : ""
        }`,
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Не удалось открыть уведомление.",
      );
    } finally {
      setOpeningId(null);
    }
  }

  function markAllAsRead() {
    markAllMutation.mutate(undefined, {
      onSuccess: () => {
        toast.success("Все уведомления прочитаны.");
      },
      onError: (error) => toast.error(error.message),
    });
  }

  function changeFilter(value: boolean) {
    setUnreadOnly(value);
    setPage(0);
  }

  return (
    <main className="space-y-6 p-4 sm:p-6 lg:p-8">
      <DashboardPageHeader
        title="Уведомления"
        description="История событий и изменений, связанных с вашей работой в системе."
        action={
          <button
            type="button"
            onClick={markAllAsRead}
            disabled={markAllMutation.isPending || unreadCount === 0}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <CheckCheck size={17} />
            Прочитать все
          </button>
        }
      />

      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => changeFilter(false)}
              className={`rounded-lg px-4 py-2 text-sm font-medium ${
                !unreadOnly
                  ? "bg-[#1D3557] text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              Все
            </button>

            <button
              type="button"
              onClick={() => changeFilter(true)}
              className={`rounded-lg px-4 py-2 text-sm font-medium ${
                unreadOnly
                  ? "bg-[#1D3557] text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              Непрочитанные
            </button>
          </div>

          <p className="text-sm text-slate-500">Всего: {totalElements}</p>
        </div>

        {notificationsQuery.isPending ? (
          <p className="p-8 text-center text-sm text-slate-500">
            Загружаем уведомления...
          </p>
        ) : notificationsQuery.isError ? (
          <div className="p-8 text-center">
            <p className="text-sm text-red-600">
              Не удалось загрузить уведомления.
            </p>

            <button
              type="button"
              onClick={() => void notificationsQuery.refetch()}
              className="mt-3 text-sm font-medium text-[#457B9D]"
            >
              Повторить
            </button>
          </div>
        ) : notifications.length === 0 ? (
          <div className="flex flex-col items-center gap-3 p-12 text-center">
            <Bell size={32} className="text-slate-300" />

            <p className="font-medium text-slate-700">
              {unreadOnly
                ? "Непрочитанных уведомлений нет."
                : "Уведомлений пока нет."}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {notifications.map((notification) => (
              <button
                key={notification.id}
                type="button"
                onClick={() =>
                  void openNotification(notification.id, notification.read)
                }
                disabled={openingId !== null}
                className={`block w-full p-5 text-left transition hover:bg-slate-50 disabled:opacity-60 ${
                  notification.read ? "bg-white" : "bg-blue-50/40"
                }`}
              >
                <div className="flex items-start gap-3">
                  <span
                    className={`mt-2 h-2.5 w-2.5 shrink-0 rounded-full ${
                      notification.read ? "bg-slate-200" : "bg-blue-600"
                    }`}
                  />

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-semibold text-slate-800">
                        {notification.title}
                      </h3>

                      <span className="text-xs text-slate-400">
                        {formatDate(notification.createdAt)}
                      </span>
                    </div>

                    <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">
                      {notification.message}
                    </p>

                    {notification.actorName && (
                      <p className="mt-2 text-xs text-slate-500">
                        Автор: {notification.actorName}
                      </p>
                    )}

                    {openingId === notification.id && (
                      <p className="mt-2 text-xs text-[#457B9D]">
                        Открываем...
                      </p>
                    )}
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 p-4">
            <p className="text-sm text-slate-500">
              Страница {page + 1} из {totalPages}
            </p>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPage((current) => Math.max(0, current - 1))}
                disabled={page === 0 || notificationsQuery.isFetching}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:opacity-40"
              >
                <ChevronLeft size={16} />
                Назад
              </button>

              <button
                type="button"
                onClick={() =>
                  setPage((current) => Math.min(totalPages - 1, current + 1))
                }
                disabled={
                  page >= totalPages - 1 || notificationsQuery.isFetching
                }
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:opacity-40"
              >
                Далее
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
