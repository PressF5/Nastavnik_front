"use client";

import { useState } from "react";
import { Bell, CheckCheck, X } from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";

import {
  useNotifications,
  useUnreadNotificationCount,
  useMarkNotificationAsRead,
  useMarkAllNotificationsAsRead,
} from "@/hooks/use-notifications";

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

export function NotificationCenter() {
  const [isOpen, setIsOpen] = useState(false);

  const notificationsQuery = useNotifications(0, 10);
  const unreadQuery = useUnreadNotificationCount();

  const markAsReadMutation = useMarkNotificationAsRead();
  const markAllMutation = useMarkAllNotificationsAsRead();

  const notifications = notificationsQuery.data?.content ?? [];
  const unreadCount = unreadQuery.data?.count ?? 0;

  function markAsRead(notificationId: number) {
    markAsReadMutation.mutate(notificationId, {
      onError: (error) => toast.error(error.message),
    });
  }

  function markAllAsRead() {
    markAllMutation.mutate(undefined, {
      onSuccess: () => toast.success("Все уведомления прочитаны."),
      onError: (error) => toast.error(error.message),
    });
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((current) => !current)}
        aria-label="Уведомления"
        aria-expanded={isOpen}
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
      >
        <Bell size={19} />

        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex min-h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-semibold text-white">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 top-12 z-50 w-[min(420px,calc(100vw-2rem))] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-slate-100 p-4">
            <div>
              <h2 className="font-semibold text-[#1D3557]">Уведомления</h2>

              <p className="mt-0.5 text-xs text-slate-500">
                Непрочитанных: {unreadCount}
              </p>
            </div>

            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllAsRead}
                  disabled={markAllMutation.isPending}
                  title="Отметить все как прочитанные"
                  className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
                >
                  <CheckCheck size={18} />
                </button>
              )}

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Закрыть уведомления"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          <div className="max-h-105 overflow-y-auto">
            {notificationsQuery.isPending ? (
              <p className="p-5 text-center text-sm text-slate-500">
                Загружаем уведомления...
              </p>
            ) : notificationsQuery.isError ? (
              <div className="p-5 text-center">
                <p className="text-sm text-red-600">
                  Не удалось загрузить уведомления.
                </p>

                <button
                  type="button"
                  onClick={() => void notificationsQuery.refetch()}
                  className="mt-2 text-sm font-medium text-[#457B9D]"
                >
                  Повторить
                </button>
              </div>
            ) : notifications.length === 0 ? (
              <p className="p-5 text-center text-sm text-slate-500">
                Уведомлений пока нет.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {notifications.map((notification) => (
                  <button
                    key={notification.id}
                    type="button"
                    disabled={notification.read || markAsReadMutation.isPending}
                    onClick={() => markAsRead(notification.id)}
                    className={`block w-full px-4 py-3 text-left transition hover:bg-slate-50 ${
                      notification.read ? "bg-white" : "bg-blue-50/50"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <span
                        className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                          notification.read ? "bg-slate-200" : "bg-blue-600"
                        }`}
                      />

                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-slate-800">
                          {notification.title}
                        </p>

                        <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">
                          {notification.message}
                        </p>

                        {notification.actorName && (
                          <p className="mt-2 text-xs text-slate-500">
                            Автор: {notification.actorName}
                          </p>
                        )}

                        <p className="mt-1 text-xs text-slate-400">
                          {formatDate(notification.createdAt)}
                        </p>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {notifications.length > 0 && (
            <div className="border-t border-slate-100 px-4 py-3">
              <Link
                href="/dashboard/notifications"
                onClick={() => setIsOpen(false)}
                className="block text-center text-sm font-medium text-[#457B9D] hover:text-[#1D3557]"
              >
                Все уведомления
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
