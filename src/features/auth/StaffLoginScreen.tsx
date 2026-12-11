'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion, useAnimationControls } from 'motion/react';
import { Eye, EyeOff } from 'lucide-react';
import {
  buildStaffSession,
  loginWithStaffPasscode,
  PASSCODE_LENGTH,
  STAFF_AUTH_STORAGE_KEY,
} from '@/lib/auth/staffAuth';
import { isSupabaseMode } from '@/lib/supabase/config';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

interface StaffLoginScreenProps {
  expiredNotice?: boolean;
  onAuthenticated: () => void;
}

export function StaffLoginScreen({
  expiredNotice = false,
  onAuthenticated,
}: StaffLoginScreenProps) {
  // Single underlying input prevents iOS/Android soft keyboards from resetting
  // back to the ABC letter layer after every character.
  const [code, setCode] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const [showCode, setShowCode] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const shakeControls = useAnimationControls();

  const triggerShake = () => {
    void shakeControls.start({
      x: [0, -7, 7, -5, 5, -2, 0],
      transition: { duration: 0.32, ease: 'easeInOut' },
    });
  };

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(id);
  }, []);

  const filledCount = code.length;
  const activeSlotIndex = Math.min(code.length, PASSCODE_LENGTH - 1);

  const handleCodeChange = (rawValue: string) => {
    setErrorMsg(null);
    const cleaned = rawValue.replace(/\s+/g, '').slice(0, PASSCODE_LENGTH);
    setCode(cleaned);
  };

  const handleClear = () => {
    setCode('');
    setErrorMsg(null);
    inputRef.current?.focus();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (code.length < PASSCODE_LENGTH) {
      setErrorMsg(`Vui lòng nhập đủ ${PASSCODE_LENGTH} ký tự mã truy cập.`);
      triggerShake();
      inputRef.current?.focus();
      return;
    }

    setSubmitting(true);

    if (isSupabaseMode()) {
      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ passcode: code }),
        });
        const body = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          expiresAtMs?: number;
          error?: string;
        };
        if (!res.ok || !body.ok) {
          setSubmitting(false);
          setErrorMsg(
            body.error ?? 'Mã truy cập không đúng. Vui lòng kiểm tra và thử lại.'
          );
          triggerShake();
          inputRef.current?.focus();
          return;
        }
        try {
          const localSession = buildStaffSession(Date.now(), code);
          if (body.expiresAtMs) localSession.expiresAtMs = body.expiresAtMs;
          window.localStorage.setItem(
            STAFF_AUTH_STORAGE_KEY,
            JSON.stringify(localSession)
          );
        } catch {
          // Ignore storage quota errors
        }
        onAuthenticated();
        return;
      } catch {
        setSubmitting(false);
        setErrorMsg('Không thể kết nối máy chủ đăng nhập. Vui lòng thử lại.');
        triggerShake();
        return;
      }
    }

    const result = loginWithStaffPasscode(code);
    if (!result.ok) {
      setSubmitting(false);
      setErrorMsg(result.error);
      triggerShake();
      inputRef.current?.focus();
      return;
    }

    onAuthenticated();
  };

  const renderPinSlot = (index: number) => {
    const ch = code[index] ?? '';
    const isSlotActive = isFocused && index === activeSlotIndex;

    return (
      <div
        key={index}
        aria-hidden="true"
        className={cn(
          'w-full h-11 sm:h-12 min-w-0 rounded-lg border flex items-center justify-center text-[15px] font-semibold tabular-nums transition-colors select-none',
          errorMsg
            ? 'border-[#C93B3B] bg-[#FFF7F7] text-[#9E2424]'
            : isSlotActive
              ? 'border-[#315C48] bg-white text-[#1E2521] ring-2 ring-[#315C48]/20'
              : ch
                ? 'border-[#315C48] bg-[#EEF4F0] text-[#1E2521]'
                : 'border-[#C7CEC8] bg-[#FAF9F6] text-[#1E2521]'
        )}
      >
        {ch ? (
          showCode ? (
            <span>{ch}</span>
          ) : (
            <span className="h-2 w-2 rounded-full bg-[#1E2521]" />
          )
        ) : isSlotActive ? (
          <span className="h-4 w-[1.5px] rounded-full bg-[#315C48]" />
        ) : null}
      </div>
    );
  };

  return (
    <div className="min-h-screen w-full bg-[#EEECE5] flex items-center justify-center p-4 sm:p-6 lg:p-10">
      {/* Desktop: Compact 50/50 Split Card | Mobile: Clean standalone login box (no photo panel) */}
      <div className="w-full max-w-[430px] lg:max-w-[960px] lg:min-h-[550px] rounded-2xl overflow-hidden bg-white shadow-[0_24px_60px_-24px_rgba(20,29,24,0.24)] grid grid-cols-1 lg:grid-cols-2">
        {/* LEFT 50% (Desktop only): Full Cafe Photo + Dark Scrim + Brand Top & Editorial Copy Bottom */}
        <div className="hidden lg:block relative bg-[#141D18] overflow-hidden min-h-full">
          <img
            src="/anhnen.jpg"
            alt="Không gian Cà Phê Học Bài"
            width={640}
            height={740}
            fetchPriority="high"
            className="absolute inset-0 h-full w-full object-cover object-[50%_54%]"
          />

          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#0A110D]/85 via-[#0A110D]/20 to-[#0A110D]/38"
          />

          <div className="relative z-10 h-full flex flex-col justify-between p-6 sm:p-8 lg:p-10 text-white">
            <div className="flex items-center gap-2.5">
              <span
                className="h-[2px] w-5 rounded-full bg-[#D99A42] shrink-0"
                aria-hidden="true"
              />
              <span className="font-display text-[19px] font-semibold tracking-[-0.01em] text-[#FAF9F5]">
                Cà Phê Học Bài
              </span>
            </div>

            <div className="ml-auto max-w-[310px] pt-10 lg:pt-0 space-y-1.5 text-right">
              <p className="font-display text-[22px] sm:text-[25px] font-medium tracking-[-0.015em] leading-[1.24] text-[#FAF9F5]">
                Không gian tập trung.
                <br />
                Vận hành gọn gàng.
              </p>
              <p className="text-xs text-white/78 leading-relaxed">
                Quản lý 20 thẻ mica, phiên sử dụng và doanh thu nội bộ.
              </p>
            </div>
          </div>
        </div>

        {/* RIGHT 50% (Full width on mobile): Clean Solid White Login Form */}
        <div className="bg-white px-5 py-7 sm:px-9 sm:py-9 lg:px-12 lg:py-11 flex flex-col justify-between">
          <div className="w-full max-w-[368px] mx-auto flex flex-col justify-between flex-1">
            {/* Mobile-only compact brand header */}
            <div className="flex lg:hidden items-center gap-2 pb-5 mb-5 border-b border-[#EFEFE9]">
              <span
                className="h-[2px] w-4 rounded-full bg-[#D99A42] shrink-0"
                aria-hidden="true"
              />
              <span className="font-display text-[17px] font-semibold tracking-[-0.01em] text-[#1E2521]">
                Cà Phê Học Bài
              </span>
            </div>

            <div className="my-2 lg:my-auto w-full">
              <h1 className="font-display text-[26px] sm:text-[30px] lg:text-[32px] font-semibold tracking-[-0.02em] text-[#1E2521] leading-tight">
                Đăng nhập quầy
              </h1>
              <p className="mt-1.5 text-sm text-[#5A645E]">
                Nhập mã truy cập 8 ký tự để bắt đầu ca làm việc.
              </p>

              {expiredNotice && (
                <div
                  role="status"
                  className="mt-4 rounded-lg bg-[#FEF5E2] border border-[#EED29E] px-3.5 py-2.5 text-xs text-[#8F4B06] leading-relaxed"
                >
                  Phiên làm việc đã tự động kết thúc lúc 00:00. Vui lòng nhập mã để mở ca mới.
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-7 space-y-5">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <label
                      htmlFor="staff-passcode-input"
                      className="text-xs font-semibold text-[#1E2521]"
                    >
                      Mã truy cập
                    </label>
                    <div className="flex items-center gap-3">
                      {filledCount > 0 && (
                        <button
                          type="button"
                          onClick={handleClear}
                          className="text-xs font-medium text-[#6C7670] hover:text-[#1E2521] transition-colors cursor-pointer rounded"
                        >
                          Xóa
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setShowCode((v) => !v);
                          inputRef.current?.focus();
                        }}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#315C48] hover:text-[#274A39] transition-colors cursor-pointer rounded"
                      >
                        {showCode ? (
                          <>
                            <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Ẩn</span>
                          </>
                        ) : (
                          <>
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Hiện</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Single transparent input overlaid on 8 visual PIN boxes — zero keyboard reset on mobile */}
                  <motion.div
                    animate={shakeControls}
                    className="relative"
                    onClick={() => inputRef.current?.focus()}
                  >
                    <input
                      id="staff-passcode-input"
                      ref={inputRef}
                      type="text"
                      inputMode="text"
                      autoComplete="one-time-code"
                      autoCorrect="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      enterKeyHint="go"
                      maxLength={PASSCODE_LENGTH}
                      value={code}
                      onChange={(e) => handleCodeChange(e.target.value)}
                      onFocus={() => setIsFocused(true)}
                      onBlur={() => setIsFocused(false)}
                      aria-label="Mã truy cập 8 ký tự"
                      className="absolute inset-0 z-10 h-full w-full opacity-0 cursor-text text-[16px]"
                    />

                    <div className="grid grid-cols-[repeat(4,minmax(0,1fr))_8px_repeat(4,minmax(0,1fr))] sm:grid-cols-[repeat(4,minmax(0,1fr))_10px_repeat(4,minmax(0,1fr))] items-center gap-1 sm:gap-1.5">
                      {[0, 1, 2, 3].map(renderPinSlot)}
                      <span
                        className="h-0.5 w-2.5 mx-auto rounded-full bg-[#C7CEC8]"
                        aria-hidden="true"
                      />
                      {[4, 5, 6, 7].map(renderPinSlot)}
                    </div>
                  </motion.div>

                  {errorMsg && (
                    <p
                      role="alert"
                      className="mt-2.5 text-xs font-medium text-[#B83232]"
                    >
                      {errorMsg}
                    </p>
                  )}
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  loading={submitting}
                  className="w-full h-11 rounded-lg text-sm font-semibold"
                >
                  Vào quản lý quầy
                </Button>
              </form>
            </div>

            <p className="mt-6 lg:mt-0 text-xs text-[#6C7670] text-center">
              Phiên tự động đăng xuất lúc 00:00 mỗi ngày.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
