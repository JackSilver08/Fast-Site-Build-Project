"use client";

import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Eye,
  EyeOff,
  Flower2,
  KeyRound,
  Mail,
  Moon,
  User,
} from "lucide-react";
import { FrostedIceFrame, WinterSnowBackdrop } from "./WinterSnowBackdrop";
import { ConstructionScene } from "./ConstructionScene";
import { OrbitFeatureBadges } from "./OrbitFeatureBadges";
import { JetBBrandMark } from "./JetBBrandMark";
import { SakuraCanopyCanvas } from "./SakuraCanopyCanvas";
import { SakuraPetalCanvas } from "./SakuraPetalCanvas";

interface AuthScreenProps {
  mode: "login" | "register";
  initialTheme?: "winter" | "sakura";
  preview?: boolean;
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

export function AuthScreen({ mode, initialTheme = "winter", preview = false }: AuthScreenProps) {
  const router = useRouter();
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [theme, setTheme] = useState<"winter" | "sakura">(preview ? "sakura" : initialTheme);
  const isSakura = theme === "sakura";
  const hasSwitchedRef = useRef(false);
  const [activeMode, setActiveMode] = useState<"login" | "register">(mode);
  const isRegister = activeMode === "register";
  const swapAnimClass = !hasSwitchedRef.current
    ? ""
    : isRegister
      ? "winter-auth-swap-forward"
      : "winter-auth-swap-backward";

  const [identifier, setIdentifier] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    setActiveMode(mode);
  }, [mode]);

  useEffect(() => {
    const handlePopState = () => {
      hasSwitchedRef.current = true;
      setError(null);
      setActiveMode(
        window.location.pathname === "/register" ? "register" : "login"
      );
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  function triggerCardSnowShed(strength?: number) {
    if (isSakura) return;
    window.dispatchEvent(
      new CustomEvent("winter:shed", {
        detail: strength === undefined ? { kind: "primary" } : { kind: "primary", strength },
      })
    );
  }

  function selectTheme(next: "winter" | "sakura") {
    setTheme(next);
    if (!preview) document.cookie = `jetb_auth_theme=${next}; Path=/; Max-Age=31536000; SameSite=Lax`;
  }

  function switchMode(nextMode: "login" | "register") {
    if (nextMode === activeMode) return;
    hasSwitchedRef.current = true;
    setError(null);
    setActiveMode(nextMode);
    triggerCardSnowShed(0.16);
    const nextPath = preview ? "/sakura-preview" : nextMode === "register" ? "/register" : "/login";
    if (window.location.pathname !== nextPath) {
      window.history.pushState({ authMode: nextMode }, "", nextPath);
    }
  }

  function handleModeLinkClick(
    nextMode: "login" | "register",
    e: MouseEvent<HTMLAnchorElement>
  ) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    switchMode(nextMode);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    triggerCardSnowShed();

    if (isRegister && password !== confirmPassword) {
      setError("Mật khẩu xác nhận không khớp");
      return;
    }

    if (preview) {
      setError("Đây là bản mô phỏng; không có dữ liệu nào được gửi đi.");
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
      className={`winter-auth-stage relative flex min-h-screen w-full flex-col justify-between overflow-hidden bg-[#14151b] text-slate-100${isSakura ? " sakura-auth-stage" : ""}`}
    >
      {/* Atmospheric dark winter sky backdrop (dynamic aurora clouds render on canvas) */}
      {!isSakura && <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            "radial-gradient(ellipse 55% 45% at 70% 68%, rgba(22, 100, 134, 0.2), transparent 76%), radial-gradient(ellipse 48% 55% at 20% 48%, rgba(49, 72, 128, 0.14), transparent 80%), linear-gradient(180deg, #0a1220 0%, #0e1a2b 58%, #09111f 100%)",
        }}
      />}

      {/* Interactive Canvas 2D: stochastic aurora clouds, micro-dots, snowfall & shedding snowbanks */}
      {!isSakura && <WinterSnowBackdrop containerRef={stageRef} enabled />}
      {isSakura && <SakuraCanopyCanvas containerRef={stageRef} />}
      {isSakura && <SakuraPetalCanvas containerRef={stageRef} />}

      {/* Minimalist Top Bar (brand only; login/register switcher lives inside the card) */}
      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-6 pt-6 sm:px-10 xl:max-w-[1320px]">
        <Link
          href={preview ? "/sakura-preview" : "/login"}
          onClick={(e) => handleModeLinkClick("login", e)}
          className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--jetb-focus-ring)]"
        >
          <JetBBrandMark />
        </Link>
        <div className="auth-theme-switch" role="group" aria-label="Chủ đề giao diện">
          <button type="button" aria-label="Chủ đề Đêm Bắc Cực" aria-pressed={!isSakura} onClick={() => selectTheme("winter")}>
            <Moon size={16} aria-hidden="true" /><span>Đêm Bắc Cực</span>
          </button>
          <button type="button" aria-label="Chủ đề Hoa anh đào" aria-pressed={isSakura} onClick={() => selectTheme("sakura")}>
            <Flower2 size={16} aria-hidden="true" /><span>Hoa anh đào</span>
          </button>
        </div>
      </header>

      {/* Main Centered Content (preserved 2-column grid layout) */}
      <main className="relative z-10 mx-auto grid w-full max-w-6xl flex-1 grid-cols-1 items-center gap-10 px-6 py-8 sm:px-10 lg:grid-cols-[420px_1fr] lg:gap-12 xl:max-w-[1320px] xl:grid-cols-[500px_1fr] xl:gap-16">
        {/* Left column: Cracked Glacial Ice Auth Card — primary snow ledge */}
        <div
          data-snow-ledge="primary"
          className="winter-auth-card relative mx-auto w-full max-w-[420px] overflow-hidden rounded-[26px] border p-7 sm:p-8 lg:mx-0 xl:max-w-[500px] xl:p-10"
        >
          {/* Procedural 3D cracked glacial ice border & frozen corner crust */}
          {!isSakura && <FrostedIceFrame />}

          <div className="relative z-10">
            {/* In-card sliding segmented switcher */}
            <div
              role="tablist"
              aria-label="Chuyển đổi đăng nhập và đăng kí"
              className="relative mb-6 grid grid-cols-2 rounded-full border border-sky-200/20 bg-[#091526]/70 p-1 shadow-[inset_0_1px_1px_rgba(255,255,255,0.06),0_8px_20px_-8px_rgba(0,0,0,0.65)]"
            >
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-[#4f75ff] shadow-[0_6px_18px_-4px_rgba(79,117,255,0.75)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                  isRegister ? "translate-x-full" : "translate-x-0"
                }`}
              />
              <button
                type="button"
                role="tab"
                aria-selected={!isRegister}
                onClick={() => switchMode("login")}
                className={`relative z-10 rounded-full py-2 text-xs font-semibold transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#84abff] ${
                  !isRegister ? "text-white" : "text-slate-300 hover:text-white"
                }`}
              >
                Đăng nhập
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={isRegister}
                onClick={() => switchMode("register")}
                className={`relative z-10 rounded-full py-2 text-xs font-semibold transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#84abff] ${
                  isRegister ? "text-white" : "text-slate-300 hover:text-white"
                }`}
              >
                Đăng kí
              </button>
            </div>

            <div key={activeMode} className={`mb-7 space-y-2 ${swapAnimClass}`}>
              <h1 className="text-4xl font-bold tracking-tight text-[#84abff]">
                {isRegister ? "Đăng Kí" : "Đăng Nhập"}
              </h1>
              <p className="text-sm leading-relaxed text-[#b4c7df]">
                {isRegister
                  ? "Tạo tài khoản miễn phí để bắt đầu xây dựng website bằng AI."
                  : "Chào mừng quay lại! Đăng nhập để vào không gian thiết kế."}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col">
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

              {/* Register-only Email (smooth collapsible height + fade) */}
              <div
                aria-hidden={!isRegister}
                className={`grid transition-[grid-template-rows,opacity,margin] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                  isRegister
                    ? "mt-6 grid-rows-[1fr] opacity-100"
                    : "pointer-events-none mt-0 grid-rows-[0fr] opacity-0"
                }`}
              >
                <div className="overflow-hidden">
                  <div className="flex items-center gap-3 border-b border-sky-100/30 pt-0.5 pb-2.5 transition focus-within:border-[#78a8ff]">
                    <Mail className="h-5 w-5 shrink-0 text-sky-100/80" />
                    <input
                      type="email"
                      name="email"
                      autoComplete="email"
                      disabled={!isRegister}
                      tabIndex={isRegister ? 0 : -1}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Email (tùy chọn)..."
                      className="w-full bg-transparent text-sm text-slate-100 placeholder:text-[#8fa8c6] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Password */}
              <div className="mt-6 flex items-center gap-3 border-b border-sky-100/30 pb-2.5 transition focus-within:border-[#78a8ff]">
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

              {/* Register-only Confirm Password (smooth collapsible height + fade) */}
              <div
                aria-hidden={!isRegister}
                className={`grid transition-[grid-template-rows,opacity,margin] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                  isRegister
                    ? "mt-6 grid-rows-[1fr] opacity-100"
                    : "pointer-events-none mt-0 grid-rows-[0fr] opacity-0"
                }`}
              >
                <div className="overflow-hidden">
                  <div className="flex items-center gap-3 border-b border-sky-100/30 pt-0.5 pb-2.5 transition focus-within:border-[#78a8ff]">
                    <KeyRound className="h-5 w-5 shrink-0 text-sky-100/80" />
                    <input
                      type={showPassword ? "text" : "password"}
                      name="confirmPassword"
                      autoComplete="new-password"
                      required={isRegister}
                      disabled={!isRegister}
                      tabIndex={isRegister ? 0 : -1}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Nhập lại mật khẩu..."
                      className="w-full bg-transparent text-sm text-slate-100 placeholder:text-[#8fa8c6] focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="mt-5 rounded-xl border border-red-400/30 bg-red-500/12 px-3.5 py-2.5 text-xs font-medium text-red-200"
                >
                  {error}
                </div>
              )}

              <div className="mt-6 flex items-center justify-between pt-1">
                <div
                  key={activeMode}
                  className={`flex items-center gap-2 text-sm ${swapAnimClass}`}
                >
                  <span className="font-semibold text-slate-200">
                    {isRegister ? "Đã có tài khoản ?" : "Chưa có tài khoản ?"}
                  </span>
                  <Link
                    href={preview ? "/sakura-preview" : isRegister ? "/login" : "/register"}
                    onClick={(e) =>
                      handleModeLinkClick(isRegister ? "login" : "register", e)
                    }
                    className="font-semibold text-[#7da3ff] underline-offset-4 hover:text-[#a2beff] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6d8eff]"
                  >
                    {isRegister ? "Đăng nhập" : "Đăng kí"}
                  </Link>
                </div>
              </div>

              {/* Signature Blue Action Button with Open Door Icon */}
              <div className="mt-6 pt-1">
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
                      <span key={activeMode} className={swapAnimClass}>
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
        <div className="relative mx-auto flex w-full max-w-[580px] items-center justify-center py-10 xl:max-w-[650px]">
          {/* Soft ambient winter backlight behind illustration */}
          <div
            aria-hidden="true"
            className="auth-construction-backlight absolute inset-8 rounded-full bg-gradient-to-tr from-[#1e6f8c]/30 via-[#2b7da0]/14 to-[#687ccc]/12 blur-3xl"
          />
          {/* Orbiting interactive feature badges with zero-lag attached snow caps */}
          <OrbitFeatureBadges enabled snowEnabled={!isSakura} />

          {/* Ground contact shadow under illustration */}
          <div
            aria-hidden="true"
            className="absolute bottom-8 h-7 w-[76%] rounded-full bg-black/55 blur-xl"
          />

          <ConstructionScene snowEnabled={!isSakura} showControls={false} theme={theme} />
        </div>
      </main>
    </div>
  );
}
