'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion, useAnimationControls } from 'motion/react';
import { Eye, EyeOff } from 'lucide-react';
import {
  loginWithStaffPasscode,
  PASSCODE_LENGTH,
} from '@/lib/auth/staffAuth';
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
  const [chars, setChars] = useState<string[]>(() => Array(PASSCODE_LENGTH).fill(''));
  const [showCode, setShowCode] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const shakeControls = useAnimationControls();

  const triggerShake = () => {
    void shakeControls.start({
      x: [0, -7, 7, -5, 5, -2, 0],
      transition: { duration: 0.32, ease: 'easeInOut' },
    });
  };

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      inputRefs.current[0]?.focus();
    });
    return () => window.cancelAnimationFrame(id);
  }, []);

  const joinedCode = chars.join('');
  const filledCount = chars.filter(Boolean).length;

  const focusSlot = (index: number) => {
    const safeIdx = Math.max(0, Math.min(PASSCODE_LENGTH - 1, index));
    inputRefs.current[safeIdx]?.focus();
    inputRefs.current[safeIdx]?.select();
  };

  const handleChange = (index: number, rawValue: string) => {
    setErrorMsg(null);
    const cleaned = rawValue.replace(/\s+/g, '');
    if (!cleaned) {
      setChars((prev) => {
        const next = [...prev];
        next[index] = '';
        return next;
      });
      return;
    }

    if (cleaned.length > 1) {
      const next = [...chars];
      let cursor = index;
      for (const ch of cleaned) {
        if (cursor >= PASSCODE_LENGTH) break;
        next[cursor] = ch;
        cursor++;
      }
      setChars(next);
      focusSlot(Math.min(cursor, PASSCODE_LENGTH - 1));
      return;
    }

    const ch = cleaned.slice(-1);
    setChars((prev) => {
      const next = [...prev];
      next[index] = ch;
      return next;
    });
    if (index < PASSCODE_LENGTH - 1) {
      focusSlot(index + 1);
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      setErrorMsg(null);
      if (chars[index]) {
        e.preventDefault();
        setChars((prev) => {
          const next = [...prev];
          next[index] = '';
          return next;
        });
      } else if (index > 0) {
        e.preventDefault();
        setChars((prev) => {
          const next = [...prev];
          next[index - 1] = '';
          return next;
        });
        focusSlot(index - 1);
      }
      return;
    }

    if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      focusSlot(index - 1);
      return;
    }

    if (e.key === 'ArrowRight' && index < PASSCODE_LENGTH - 1) {
      e.preventDefault();
      focusSlot(index + 1);
    }
  };

  const handlePaste = (index: number, e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\s+/g, '');
    if (!pasted) return;
    setErrorMsg(null);
    const next = [...chars];
    let cursor = index;
    for (const ch of pasted) {
      if (cursor >= PASSCODE_LENGTH) break;
      next[cursor] = ch;
      cursor++;
    }
    setChars(next);
    focusSlot(Math.min(cursor, PASSCODE_LENGTH - 1));
  };

  const handleClear = () => {
    setChars(Array(PASSCODE_LENGTH).fill(''));
    setErrorMsg(null);
    focusSlot(0);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (filledCount < PASSCODE_LENGTH) {
      const firstEmpty = chars.findIndex((c) => !c);
      setErrorMsg(`Vui lòng nhập đủ ${PASSCODE_LENGTH} ký tự mã truy cập.`);
      triggerShake();
      if (firstEmpty >= 0) focusSlot(firstEmpty);
      return;
    }

    setSubmitting(true);
    const result = loginWithStaffPasscode(joinedCode);
    if (!result.ok) {
      setSubmitting(false);
      setErrorMsg(result.error);
      triggerShake();
      focusSlot(PASSCODE_LENGTH - 1);
      return;
    }

    onAuthenticated();
  };

  const renderPinSlot = (index: number) => {
    const val = chars[index];
    return (
      <input
        key={index}
        ref={(el) => {
          inputRefs.current[index] = el;
        }}
        type={showCode ? 'text' : 'password'}
        inputMode="text"
        autoComplete="off"
        spellCheck={false}
        maxLength={PASSCODE_LENGTH}
        value={val}
        onChange={(e) => handleChange(index, e.target.value)}
        onKeyDown={(e) => handleKeyDown(index, e)}
        onPaste={(e) => handlePaste(index, e)}
        aria-label={`Ký tự thứ ${index + 1} của mã truy cập`}
        className={cn(
          'w-full h-11 sm:h-12 min-w-0 rounded-lg border text-center font-mono text-[15px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2',
          errorMsg
            ? 'border-[#C93B3B] bg-[#FFF7F7] text-[#9E2424] focus-visible:border-[#B83232] focus-visible:ring-[#B83232]/20'
            : val
              ? 'border-[#315C48] bg-[#EEF4F0] text-[#1E2521] focus-visible:bg-white focus-visible:ring-[#315C48]/20'
              : 'border-[#C7CEC8] bg-[#FAF9F6] text-[#1E2521] hover:border-[#9CA89F] focus-visible:border-[#315C48] focus-visible:bg-white focus-visible:ring-[#315C48]/20'
        )}
      />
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
                    <span className="text-xs font-semibold text-[#1E2521]">
                      Mã truy cập
                    </span>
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
                        onClick={() => setShowCode((v) => !v)}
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

                  {/* Full-width 4 + 4 PIN grid flush with CTA button */}
                  <motion.div
                    animate={shakeControls}
                    className="grid grid-cols-[repeat(4,minmax(0,1fr))_8px_repeat(4,minmax(0,1fr))] sm:grid-cols-[repeat(4,minmax(0,1fr))_10px_repeat(4,minmax(0,1fr))] items-center gap-1 sm:gap-1.5"
                  >
                    {[0, 1, 2, 3].map(renderPinSlot)}
                    <span
                      className="h-0.5 w-2.5 mx-auto rounded-full bg-[#C7CEC8]"
                      aria-hidden="true"
                    />
                    {[4, 5, 6, 7].map(renderPinSlot)}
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
