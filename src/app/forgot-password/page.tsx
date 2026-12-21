"use client";

import { useState, type ComponentProps } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api-client";

type FormSubmitEvent = Parameters<NonNullable<ComponentProps<"form">["onSubmit"]>>[0];

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [middleName, setMiddleName] = useState("");
  const [role, setRole] = useState("MENTEE");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormSubmitEvent) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);
    try {
      await apiFetch<void>("/api/password-reset-requests", {
        method: "POST",
        body: JSON.stringify({ email: email.trim(), firstName: firstName.trim(), lastName: lastName.trim(), middleName: middleName.trim() || null, role }),
      });
      setSubmitted(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Не удалось отправить заявку.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const inputClass = "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-[#457B9D] focus:ring-2 focus:ring-[#457B9D]/20";

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F8F9FA] px-4 py-10">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-9">
        <p className="text-sm font-semibold tracking-wide text-[#457B9D]">НАСТАВНИК+</p>
        <h1 className="mt-3 text-2xl font-semibold text-[#1D3557]">Запрос на сброс пароля</h1>
        {submitted ? (
          <div className="mt-5 space-y-4">
            <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
              Если данные соответствуют учётной записи, заявка будет направлена администратору, который может сбросить пароль.
            </p>
            <Link href="/login" className="block text-center text-sm font-semibold text-[#457B9D] hover:underline">Вернуться ко входу</Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <label className="block text-sm font-medium text-slate-700">Электронная почта
              <input required type="email" maxLength={250} value={email} onChange={e => setEmail(e.target.value)} className={inputClass} />
            </label>
            <label className="block text-sm font-medium text-slate-700">Фамилия
              <input required maxLength={100} value={lastName} onChange={e => setLastName(e.target.value)} className={inputClass} />
            </label>
            <label className="block text-sm font-medium text-slate-700">Имя
              <input required maxLength={100} value={firstName} onChange={e => setFirstName(e.target.value)} className={inputClass} />
            </label>
            <label className="block text-sm font-medium text-slate-700">Отчество
              <input maxLength={100} value={middleName} onChange={e => setMiddleName(e.target.value)} className={inputClass} />
            </label>
            <label className="block text-sm font-medium text-slate-700">Роль
              <select value={role} onChange={e => setRole(e.target.value)} className={inputClass}>
                <option value="MENTEE">Наставляемый</option>
                <option value="MENTOR">Наставник</option>
                <option value="OO_ADMIN">Администратор ОО</option>
                <option value="MSU_ADMIN">Администратор МСУ</option>
                <option value="REGION_ADMIN">Администратор региона</option>
              </select>
            </label>
            {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
            <button type="submit" disabled={isSubmitting} className="w-full rounded-lg bg-[#1D3557] px-4 py-3 text-sm font-semibold text-white hover:bg-[#27476f] disabled:opacity-60">
              {isSubmitting ? "Отправка..." : "Отправить заявку"}
            </button>
            <p className="text-center text-sm"><Link href="/login" className="font-semibold text-[#457B9D] hover:underline">Вернуться ко входу</Link></p>
          </form>
        )}
      </section>
    </main>
  );
}
