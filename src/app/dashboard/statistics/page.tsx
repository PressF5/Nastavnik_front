"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, FileSpreadsheet } from "lucide-react";
import { toast } from "sonner";

import { DashboardPageHeader } from "@/components/dashboard/dashboard-page-header";
import { ApiError, apiFetch } from "@/lib/api-client";
import { useAuthStore } from "@/store/auth-store";

type ExportItem = {
  id: string;
  title: string;
  description: string;
  endpoint: string;
  filename: string;
};

const exports: ExportItem[] = [
  {
    id: "mentors",
    title: "Данные о наставниках",
    description: "Список всех наставников региона, включая участников без наставнической пары.",
    endpoint: "mentors.xlsx",
    filename: "dannye-o-nastavnikakh.xlsx",
  },
  {
    id: "mentees",
    title: "Данные о наставляемых",
    description: "Список всех наставляемых региона, включая участников без наставнической пары.",
    endpoint: "mentees.xlsx",
    filename: "dannye-o-nastavlyaemykh.xlsx",
  },
  {
    id: "oo-administrators",
    title: "Списки администраторов ОО",
    description: "Актуальный список администраторов образовательных организаций региона.",
    endpoint: "oo-administrators.xlsx",
    filename: "administratory-oo.xlsx",
  },
  {
    id: "msu-administrators",
    title: "Списки администраторов МСУ",
    description: "Актуальный список администраторов муниципальных управлений региона.",
    endpoint: "msu-administrators.xlsx",
    filename: "administratory-msu.xlsx",
  },
];

function getErrorMessage(error: unknown) {
  if (error instanceof ApiError || error instanceof Error) return error.message;
  return "Не удалось сформировать Excel-файл.";
}

export default function StatisticsPage() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const isInitialized = useAuthStore((state) => state.isInitialized);
  const [downloading, setDownloading] = useState<string | null>(null);

  const canAccess = user?.role === "REGION_ADMIN";

  useEffect(() => {
    if (isInitialized && !user) {
      router.replace("/login");
    } else if (isInitialized && user && !canAccess) {
      router.replace("/dashboard");
    }
  }, [isInitialized, user, canAccess, router]);

  async function downloadExport(item: ExportItem) {
    setDownloading(item.id);
    try {
      const blob = await apiFetch<Blob>(`/api/admin/statistics/${item.endpoint}`);
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = item.filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => window.URL.revokeObjectURL(url), 1000);
      toast.success("Файл сформирован и загружен.");
    } catch (error) {
      toast.error("Не удалось сформировать файл.", {
        description: getErrorMessage(error),
      });
    } finally {
      setDownloading(null);
    }
  }

  if (!isInitialized || !user || !canAccess) return null;

  return (
    <main className="bg-[#F8F9FA] text-slate-900">
      <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-8">
        <DashboardPageHeader
          title="Статистика и выгрузки"
          description="Формирование актуальных Excel-отчётов по участникам наставничества и администраторам региона."
        />

        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
          <div className="mb-5">
            <h2 className="font-semibold text-[#1D3557]">Доступные выгрузки</h2>
            <p className="mt-1 text-sm leading-6 text-slate-500">
              Каждый файл формируется непосредственно из текущих данных системы в момент нажатия кнопки. Выбор учебного года или периода не требуется.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {exports.map((item) => {
              const isDownloading = downloading === item.id;
              return (
                <article
                  key={item.id}
                  className="flex h-full flex-col rounded-xl border border-slate-200 bg-white p-5 transition hover:border-[#457B9D]/50"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-[#E8F0F5] text-[#1D3557]">
                      <FileSpreadsheet size={21} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-semibold text-[#1D3557]">{item.title}</h3>
                      <p className="mt-1 text-sm leading-6 text-slate-500">{item.description}</p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => void downloadExport(item)}
                    disabled={downloading !== null}
                    className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#1D3557] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#27476f] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Download size={17} />
                    {isDownloading ? "Формируем файл..." : "Скачать Excel"}
                  </button>
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </main>
  );
}
