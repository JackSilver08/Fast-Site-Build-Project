"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  Snowflake,
  Sparkles,
  User,
} from "lucide-react";
import { FrostedIceFrame, WinterSnowBackdrop } from "./WinterSnowBackdrop";
import { ConstructionScene } from "./ConstructionScene";
import { OrbitFeatureBadges } from "./OrbitFeatureBadges";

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
  const stageRef = useRef<HTMLDivElement | null>(null);
  const isRegister = mode === "register";

  const [identifier, setIdentifier] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [snowEnabled, setSnowEnabled] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function triggerCardSnowShed() {
    window.dispatchEvent(
      new CustomEvent("winter:shed", { detail: { kind: "primary" } })
    );
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    triggerCardSnowShed();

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
    <div
      ref={stageRef}
      className="winter-auth-stage relative flex min-h-screen w-full flex-col justify-between overflow-hidden bg-[#14151b] text-slate-100"
    >
      {/* Atmospheric dark winter sky backdrop (dynamic aurora clouds render on canvas) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            "radial-gradient(ellipse 55% 45% at 70% 68%, rgba(22, 100, 134, 0.2), transparent 76%), radial-gradient(ellipse 48% 55% at 20% 48%, rgba(49, 72, 128, 0.14), transparent 80%), linear-gradient(180deg, #0a1220 0%, #0e1a2b 58%, #09111f 100%)",
        }}
      />

      {/* Interactive Canvas 2D: stochastic aurora clouds, micro-dots, snowfall & shedding snowbanks */}
      <WinterSnowBackdrop containerRef={stageRef} enabled={snowEnabled} />

      {/* Minimalist Top Bar (preserved layout) */}
      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-6 pt-6 sm:px-10 xl:max-w-[1320px]">
        <Link
          href="/login"
          className="flex items-center gap-2.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6d8eff]"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#4f75ff] to-[#6366f1] text-white shadow-[0_8px_20px_-6px_rgba(79,117,255,0.65)]">
            <Sparkles className="h-4 w-4" />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-base font-bold tracking-tight text-slate-100">
              AI Website Builder
            </span>
            <span className="hidden rounded-full border border-[#7da3ff]/25 bg-[#4f75ff]/12 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#9db9ff] sm:inline-block">
              Studio
            </span>
          </div>
        </Link>

        <nav className="flex items-center gap-1 rounded-full border border-sky-200/20 bg-[#0f2036]/45 p-1 shadow-[0_8px_24px_-8px_rgba(0,0,0,0.6)] backdrop-blur-md">
          <Link
            href="/login"
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6d8eff] ${
              !isRegister
                ? "bg-[#4f75ff] text-white shadow-[0_6px_16px_-4px_rgba(79,117,255,0.65)]"
                : "text-slate-300 hover:text-white"
            }`}
          >
            Đăng nhập
          </Link>
          <Link
            href="/register"
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6d8eff] ${
              isRegister
                ? "bg-[#4f75ff] text-white shadow-[0_6px_16px_-4px_rgba(79,117,255,0.65)]"
                : "text-slate-300 hover:text-white"
            }`}
          >
            Đăng kí
          </Link>
        </nav>
      </header>

      {/* Main Centered Content (preserved 2-column grid layout) */}
      <main className="relative z-10 mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 items-center gap-10 px-6 py-8 sm:px-10 lg:grid-cols-[420px_1fr] lg:gap-12 xl:max-w-[1320px] xl:grid-cols-[500px_1fr] xl:gap-16">
        {/* Left column: Cracked Glacial Ice Auth Card — primary snow ledge */}
        <div
          data-snow-ledge="primary"
          className="winter-auth-card relative mx-auto w-full max-w-[420px] overflow-hidden rounded-[26px] border p-7 sm:p-8 lg:mx-0 xl:max-w-[500px] xl:p-10"
        >
          {/* Procedural 3D cracked glacial ice border & frozen corner crust */}
          <FrostedIceFrame />

          <div className="relative z-10">
            <div className="mb-8 space-y-2">
              <h1 className="text-4xl font-bold tracking-tight text-[#84abff]">
                {isRegister ? "Đăng Kí" : "Đăng Nhập"}
              </h1>
              <p className="text-sm leading-relaxed text-[#b4c7df]">
                {isRegister
                  ? "Tạo tài khoản miễn phí để bắt đầu xây dựng website bằng AI."
                  : "Chào mừng quay lại! Đăng nhập để vào không gian thiết kế."}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Username / Identifier */}
              <div className="flex items-center gap-3 border-b border-sky-100/30 pb-2.5 transition focus-within:border-[#78a8ff]">
                <User className="h-5 w-5 shrink-0 text-sky-100/80" />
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
                  className="w-full bg-transparent text-sm text-slate-100 placeholder:text-[#8fa8c6] focus:outline-none"
                />
              </div>

              {isRegister && (
                <div className="flex items-center gap-3 border-b border-sky-100/30 pb-2.5 transition focus-within:border-[#78a8ff]">
                  <Mail className="h-5 w-5 shrink-0 text-sky-100/80" />
                  <input
                    type="email"
                    name="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Email (tùy chọn)..."
                    className="w-full bg-transparent text-sm text-slate-100 placeholder:text-[#8fa8c6] focus:outline-none"
                  />
                </div>
              )}

              {/* Password */}
              <div className="flex items-center gap-3 border-b border-sky-100/30 pb-2.5 transition focus-within:border-[#78a8ff]">
                <KeyRound className="h-5 w-5 shrink-0 text-sky-100/80" />
                <input
                  type={showPassword ? "text" : "password"}
                  name="password"
                  autoComplete={isRegister ? "new-password" : "current-password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mật khẩu..."
                  className="w-full bg-transparent text-sm text-slate-100 placeholder:text-[#8fa8c6] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                  className="rounded-md p-0.5 text-sky-100/60 transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6d8eff]"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>

              {isRegister && (
                <div className="flex items-center gap-3 border-b border-sky-100/30 pb-2.5 transition focus-within:border-[#78a8ff]">
                  <KeyRound className="h-5 w-5 shrink-0 text-sky-100/80" />
                  <input
                    type={showPassword ? "text" : "password"}
                    name="confirmPassword"
                    autoComplete="new-password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Nhập lại mật khẩu..."
                    className="w-full bg-transparent text-sm text-slate-100 placeholder:text-[#8fa8c6] focus:outline-none"
                  />
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-400/30 bg-red-500/12 px-3.5 py-2.5 text-xs font-medium text-red-200"
                >
                  {error}
                </div>
              )}

              <div className="flex items-center justify-between pt-1">
                <div className="flex items-center gap-2 text-sm">
                  <span className="font-semibold text-slate-200">
                    {isRegister ? "Đã có tài khoản ?" : "Chưa có tài khoản ?"}
                  </span>
                  <Link
                    href={isRegister ? "/login" : "/register"}
                    className="font-semibold text-[#7da3ff] underline-offset-4 hover:text-[#a2beff] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6d8eff]"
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
                  className="group inline-flex h-14 w-full items-center justify-center gap-3 rounded-2xl bg-[#4f75ff] px-6 text-sm font-semibold text-white shadow-[0_14px_30px_-8px_rgba(79,117,255,0.55)] transition hover:bg-[#3d64f5] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#93b4ff] focus-visible:ring-offset-2 focus-visible:ring-offset-[#1b1e25] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <span className="h-6 w-6 animate-spin rounded-full border-[3px] border-white/30 border-t-white" />
                  ) : (
                    <>
                      <OpenDoorIcon />
                      <span>
                        {isRegister
                          ? "Tạo tài khoản & Bắt đầu"
                          : "Đăng nhập vào Studio"}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Right column: interactive construction scene */}
        <div className="relative mx-auto flex w-full max-w-[580px] items-center justify-center pt-6 pb-16 sm:pb-16 xl:max-w-[650px]">
          {/* Soft ambient winter backlight behind illustration */}
          <div
            aria-hidden="true"
            className="absolute inset-8 rounded-full bg-gradient-to-tr from-[#1e6f8c]/30 via-[#2b7da0]/14 to-[#687ccc]/12 blur-3xl"
          />
          {/* Orbiting interactive feature badges with zero-lag attached snow caps */}
          <OrbitFeatureBadges enabled={snowEnabled} />

          {/* Ground contact shadow under illustration */}
          <div
            aria-hidden="true"
            className="absolute bottom-4 h-7 w-[76%] rounded-full bg-black/55 blur-xl"
          />

          <ConstructionScene snowEnabled={snowEnabled} />
        </div>
      </main>

      {/* Minimalist Footer (preserved layout + subtle snow toggle) */}
      <footer className="relative z-10 mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-6 pb-5 pt-2 text-xs text-[#8b9cb5] sm:px-10 xl:max-w-[1320px]">
        <span>Build Fast. Edit Freely. Own Your Code.</span>
        <div className="flex items-center gap-4">
          <span className="hidden sm:inline">
            Visual Editor • AI Assistant • Static Export
          </span>
          <button
            type="button"
            onClick={() => setSnowEnabled((prev) => !prev)}
            aria-pressed={snowEnabled}
            className="inline-flex items-center gap-1.5 rounded-full border border-sky-200/20 bg-[#0f2036]/45 px-2.5 py-1 text-[11px] font-medium text-slate-200 backdrop-blur-md transition hover:border-sky-300/40 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6d8eff]"
          >
            <Snowflake className="h-3 w-3 text-sky-300" />
            <span>{snowEnabled ? "Hiệu ứng: Bật" : "Hiệu ứng: Tắt"}</span>
          </button>
        </div>
      </footer>
    </div>
  );
}
