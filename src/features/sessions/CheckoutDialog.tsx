'use client';

import React, { useState } from 'react';
import { DashboardMica } from '@/types/database';
import { SERVICE_PACKAGES } from '@/lib/mock/store';
import { formatDateTimeHCM, formatDuration, formatTimeHCM } from '@/lib/time';
import { useCheckoutSessionMutation, useLiveNow } from '@/features/micas/hooks';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/ToastProvider';

interface CheckoutDialogProps {
  mica: DashboardMica | null;
  onClose: () => void;
}

export function CheckoutDialog({ mica, onClose }: CheckoutDialogProps) {
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const nowMs = useLiveNow(1000);
  const checkoutMutation = useCheckoutSessionMutation();
  const { showToast } = useToast();

  if (!mica || !mica.active_session) return null;

  const session = mica.active_session;
  const pkg = SERVICE_PACKAGES[session.current_package_code];
  const elapsedMs = Math.max(0, nowMs - Date.parse(session.started_at));

  const handleConfirm = async () => {
    setErrorMsg(null);
    try {
      await checkoutMutation.mutateAsync({ session_id: session.id });
      showToast({
        kind: 'success',
        title: `Đã checkout Mica ${mica.mica_code}`,
        description: 'Phiên sử dụng đã kết thúc và thẻ mica đã trở về trạng thái trống.',
      });
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Không thể checkout phiên. Vui lòng thử lại.'
      );
    }
  };

  return (
    <Modal
      open={Boolean(mica)}
      onClose={onClose}
      title={`Checkout · Mica ${mica.mica_code}`}
      subtitle="Xác nhận kết thúc phiên sử dụng cho khách."
      maxWidthClass="sm:max-w-md"
      preventBackdropClose={checkoutMutation.isPending}
      footer={
        <>
          <Button
            variant="secondary"
            onClick={onClose}
            disabled={checkoutMutation.isPending}
            className="w-full sm:w-auto"
          >
            Hủy thao tác
          </Button>
          <Button
            variant="primary"
            onClick={handleConfirm}
            loading={checkoutMutation.isPending}
            className="w-full sm:w-auto"
          >
            Xác nhận checkout
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="rounded-xl bg-[#F7F7F4] border border-[#E5E8E5] p-4 space-y-2.5 text-sm">
          <div className="flex justify-between">
            <span className="text-[#626B66]">Mã mica</span>
            <span className="font-bold text-[#252B28] tabular-nums">
              Mica {mica.mica_code}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#626B66]">Gói dịch vụ</span>
            <span className="font-semibold text-[#252B28]">{pkg.name}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#626B66]">Thời điểm bắt đầu</span>
            <span className="font-medium text-[#252B28] tabular-nums">
              {formatDateTimeHCM(session.started_at)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#626B66]">Thời điểm hết hạn</span>
            <span className="font-medium text-[#252B28] tabular-nums">
              {formatTimeHCM(session.expires_at)}
            </span>
          </div>
          <div className="pt-2 border-t border-[#E2E6E2] flex justify-between items-baseline">
            <span className="text-[#626B66]">Thời gian đã sử dụng</span>
            <span className="font-mono text-base font-bold text-[#315C48] tabular-nums">
              {formatDuration(elapsedMs)}
            </span>
          </div>
        </div>

        <p className="text-xs text-[#626B66] leading-relaxed">
          Checkout chỉ kết thúc phiên và trả thẻ về trạng thái trống, không phát sinh thanh toán mới.
        </p>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl bg-[#FDECEC] border border-[#F5C2C2] px-4 py-3 text-sm text-[#B42828]"
          >
            {errorMsg}
          </div>
        )}
      </div>
    </Modal>
  );
}
