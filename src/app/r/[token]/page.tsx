import type { Metadata } from 'next';
import { ReceiptPublicView } from '@/features/payments/ReceiptPublicView';

export const metadata: Metadata = {
  title: 'Phiếu xác nhận thanh toán · CoffeeTime',
  robots: {
    index: false,
    follow: false,
  },
};

export default async function PublicReceiptPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <ReceiptPublicView token={token} />;
}
