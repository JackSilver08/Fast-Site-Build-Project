"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Code2,
  Eye,
  EyeOff,
  KeyRound,
  Layers,
  Mail,
  Sparkles,
  User,
} from "lucide-react";

interface AuthScreenProps {
  mode: "login" | "register";
}

function OpenDoorIcon() {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      className="h-7 w-7 text-white"
      aria-hidden="true"
    >
      <path
        d="M14 8h20v32H14"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M14 8l13 4.5v23L14 40V8z" fill="currentColor" />
      <circle cx="23.5" cy="24" r="1.8" fill="#4f75ff" />
    </svg>
  );
}

export function AuthScreen({ mode }: AuthScreenProps) {
  const router = useRouter();
  const isRegister = mode === "register";

  const [identifier, setIdentifier] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (isRegister && password !== confirmPassword) {
      setError("Mật khẩu xác nhận không khớp");
      return;
    }

    setIsSubmitting(true);
    try {
      const endpoint = isRegister ? "/api/auth/register" : "/api/auth/login";
      const payload = isRegister
        ? {
            username: identifier,
            email,
            password,
          }
        : {
            identifier,
            password,
          };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Không thể xử lý yêu cầu");
        return;
      }

      router.push("/");
      router.refresh();
    } catch {
      setError("Không thể kết nối tới máy chủ, vui lòng thử lại");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="relative flex min-h-screen w-full flex-col justify-between overflow-hidden bg-white text-slate-900">
      {/* Subtle white studio backdrop: faint dot grid + soft edge wireframes */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            "radial-gradient(rgba(148, 163, 184, 0.28) 1px, transparent 1px)",
          backgroundSize: "26px 26px",
          maskImage:
            "radial-gradient(ellipse 85% 75% at 50% 50%, #000 55%, transparent 100%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 85% 75% at 50% 50%, #000 55%, transparent 100%)",
        }}
      />

      {/* Decorative faint blueprint corner accents */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 top-24 h-72 w-72 rounded-full bg-[#4f75ff]/[0.05] blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 bottom-16 h-80 w-80 rounded-full bg-[#7c3aed]/[0.06] blur-3xl"
      />

      {/* Minimalist Top Bar */}
      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-6 pt-6 sm:px-10">
        <Link href="/login" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#4f75ff] to-[#6366f1] text-white shadow-sm shadow-[#4f75ff]/25">
            <Sparkles className="h-4 w-4" />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-base font-bold tracking-tight text-slate-900">
              AI Website Builder
            </span>
            <span className="hidden rounded-full border border-[#4f75ff]/20 bg-[#4f75ff]/5 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#4f75ff] sm:inline-block">
              Studio
            </span>
          </div>
        </Link>

        <nav className="flex items-center gap-1 rounded-full border border-slate-200/90 bg-white/90 p-1 shadow-xs backdrop-blur-xs">
          <Link
            href="/login"
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              !isRegister
                ? "bg-[#4f75ff] text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Đăng nhập
          </Link>
          <Link
            href="/register"
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
              isRegister
                ? "bg-[#4f75ff] text-white shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Đăng kí
          </Link>
        </nav>
      </header>

      {/* Main Centered Content */}
      <main className="relative z-10 mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 items-center gap-10 px-6 py-8 sm:px-10 lg:grid-cols-[400px_1fr] lg:gap-12">
        {/* Left column: Minimalist Form */}
        <div className="mx-auto w-full max-w-sm lg:mx-0">
          <div className="mb-8 space-y-2">
            <h1 className="text-4xl font-bold tracking-tight text-[#4f75ff]">
              {isRegister ? "Đăng Kí" : "Đăng Nhập"}
            </h1>
            <p className="text-sm text-slate-500">
              {isRegister
                ? "Tạo tài khoản miễn phí để bắt đầu xây dựng website bằng AI."
                : "Chào mừng quay lại! Đăng nhập để vào không gian thiết kế."}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Username / Identifier */}
            <div className="flex items-center gap-3 border-b-2 border-slate-900 pb-2.5 transition focus-within:border-[#4f75ff]">
              <User className="h-5 w-5 shrink-0 fill-slate-900 text-slate-900" />
              <input
                type="text"
                name="username"
                autoComplete="username"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder={
                  isRegister
                    ? "Tên đăng nhập (vd: tuananh)..."
                    : "Tên đăng nhập hoặc email..."
                }
                className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
              />
            </div>

            {isRegister && (
              <div className="flex items-center gap-3 border-b-2 border-slate-900 pb-2.5 transition focus-within:border-[#4f75ff]">
                <Mail className="h-5 w-5 shrink-0 text-slate-900" />
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email (tùy chọn)..."
                  className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
                />
              </div>
            )}

            {/* Password */}
            <div className="flex items-center gap-3 border-b-2 border-slate-900 pb-2.5 transition focus-within:border-[#4f75ff]">
              <KeyRound className="h-5 w-5 shrink-0 fill-slate-900 text-slate-900" />
              <input
                type={showPassword ? "text" : "password"}
                name="password"
                autoComplete={isRegister ? "new-password" : "current-password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mật khẩu..."
                className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                className="text-slate-400 hover:text-slate-700"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>

            {isRegister && (
              <div className="flex items-center gap-3 border-b-2 border-slate-900 pb-2.5 transition focus-within:border-[#4f75ff]">
                <KeyRound className="h-5 w-5 shrink-0 text-slate-900" />
                <input
                  type={showPassword ? "text" : "password"}
                  name="confirmPassword"
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Nhập lại mật khẩu..."
                  className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
                />
              </div>
            )}

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-600">
                {error}
              </div>
            )}

            <div className="flex items-center justify-between pt-1">
              <div className="flex items-center gap-2 text-sm">
                <span className="font-bold text-slate-900">
                  {isRegister ? "Đã có tài khoản ?" : "Chưa có tài khoản ?"}
                </span>
                <Link
                  href={isRegister ? "/login" : "/register"}
                  className="font-semibold text-[#4f75ff] hover:underline"
                >
                  {isRegister ? "Đăng nhập" : "Đăng kí"}
                </Link>
              </div>
            </div>

            {/* Signature Blue Action Button with Open Door Icon */}
            <div className="pt-1">
              <button
                type="submit"
                disabled={isSubmitting}
                className="group inline-flex h-14 w-full items-center justify-center gap-3 rounded-2xl bg-[#4f75ff] px-6 text-sm font-semibold text-white shadow-lg shadow-[#4f75ff]/25 transition hover:bg-[#3d64f5] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? (
                  <span className="h-6 w-6 animate-spin rounded-full border-[3px] border-white/30 border-t-white" />
                ) : (
                  <>
                    <OpenDoorIcon />
                    <span>
                      {isRegister ? "Tạo tài khoản & Bắt đầu" : "Đăng nhập vào Studio"}
                    </span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

        {/* Right column: 3D Illustration anchored with ambient glow, ground shadow & floating badges */}
        <div className="relative mx-auto flex w-full max-w-[580px] items-center justify-center py-6">
          {/* Soft ambient halo behind illustration */}
          <div
            aria-hidden="true"
            className="absolute inset-6 rounded-full bg-gradient-to-tr from-[#4f75ff]/12 via-[#8b5cf6]/10 to-[#38bdf8]/12 blur-3xl"
          />
          {/* Subtle decorative studio frame ring */}
          <div
            aria-hidden="true"
            className="absolute h-[86%] w-[86%] rounded-[44px] border border-dashed border-slate-200/80"
          />

          {/* Floating feature badges */}
          <div className="absolute -left-2 top-6 z-20 hidden items-center gap-2 rounded-2xl border border-slate-200/80 bg-white/95 px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-md shadow-slate-900/5 backdrop-blur-xs sm:flex">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#eef2ff] text-[#4f75ff]">
              <Sparkles className="h-3.5 w-3.5" />
            </span>
            AI Auto-Build
          </div>

          <div className="absolute -bottom-1 left-6 z-20 hidden items-center gap-2 rounded-2xl border border-slate-200/80 bg-white/95 px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-md shadow-slate-900/5 backdrop-blur-xs sm:flex">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
              <Layers className="h-3.5 w-3.5" />
            </span>
            Kéo thả trực quan
          </div>

          <div className="absolute -right-2 bottom-10 z-20 hidden items-center gap-2 rounded-2xl border border-slate-200/80 bg-white/95 px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-md shadow-slate-900/5 backdrop-blur-xs sm:flex">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <Code2 className="h-3.5 w-3.5" />
            </span>
            Export ZIP HTML/CSS/JS
          </div>

          {/* Ground contact shadow under illustration */}
          <div
            aria-hidden="true"
            className="absolute bottom-4 h-6 w-[76%] rounded-full bg-slate-900/10 blur-md"
          />

          <img
            src="/images/builder-illustration.png"
            alt="Minh họa xây dựng website trực quan"
            className="relative z-10 h-auto w-full max-w-[520px] select-none object-contain drop-shadow-[0_14px_24px_rgba(37,99,235,0.12)]"
          />
        </div>
      </main>

      {/* Minimalist Footer */}
      <footer className="relative z-10 mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-6 pb-5 pt-2 text-xs text-slate-400 sm:px-10">
        <span>Build Fast. Edit Freely. Own Your Code.</span>
        <span className="hidden sm:inline">
          Visual Editor • AI Assistant • Static Export
        </span>
      </footer>
    </div>
  );
}
