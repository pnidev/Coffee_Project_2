import { NextResponse } from 'next/server';
import { requireStaffAuthResponse } from '@/lib/auth/serverAuth';
import { getSupabaseAdmin } from '@/lib/supabase/server';
import { jsonError } from '@/lib/supabase/apiHelpers';
import { Receipt, Transaction } from '@/types/database';

export async function GET(request: Request) {
  const authError = await requireStaffAuthResponse();
  if (authError) return authError;

  try {
    const { searchParams } = new URL(request.url);
    const paymentMethod = searchParams.get('paymentMethod') ?? 'all';
    const fromIso = searchParams.get('fromIso');
    const toIso = searchParams.get('toIso');
    const search = (searchParams.get('search') ?? '').trim().toLowerCase();

    const supabase = getSupabaseAdmin();

    let query = supabase
      .from('transactions')
      .select('*')
      .eq('status', 'completed')
      .order('paid_at', { ascending: false })
      .limit(500);

    if (paymentMethod && paymentMethod !== 'all') {
      query = query.eq('payment_method', paymentMethod);
    }
    if (fromIso) {
      query = query.gte('paid_at', fromIso);
    }
    if (toIso) {
      query = query.lte('paid_at', toIso);
    }

    const { data: rawTxs, error: txErr } = await query;
    if (txErr) return jsonError(txErr, 'Không thể tải danh sách giao dịch.', 500);

    let transactions = (rawTxs ?? []) as Transaction[];
    if (search) {
      transactions = transactions.filter((t) =>
        `${t.tx_code} ${t.session_code ?? ''} mica ${t.mica_code ?? ''} ${t.mica_code ?? ''} ${t.package_name}`
          .toLowerCase()
          .includes(search)
      );
    }

    if (transactions.length === 0) {
      return NextResponse.json(
        { transactions: [] },
        { headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const txIds = transactions.map((t) => t.id);
    const [{ data: receipts, error: rcErr }, { data: refunds, error: rfErr }] =
      await Promise.all([
        supabase.from('receipts').select('*').in('transaction_id', txIds),
        supabase
          .from('refunds')
          .select('transaction_id, amount_vnd')
          .in('transaction_id', txIds),
      ]);

    if (rcErr) return jsonError(rcErr, 'Không thể tải phiếu xác nhận.', 500);
    if (rfErr) return jsonError(rfErr, 'Không thể tải hoàn tiền.', 500);

    const receiptMap = new Map<string, Receipt>();
    for (const rc of (receipts ?? []) as Receipt[]) {
      receiptMap.set(rc.transaction_id, rc);
    }

    const refundMap = new Map<string, number>();
    for (const rf of refunds ?? []) {
      refundMap.set(
        rf.transaction_id,
        (refundMap.get(rf.transaction_id) ?? 0) + (Number(rf.amount_vnd) || 0)
      );
    }

    const enriched = transactions.map((tx) => ({
      ...tx,
      receipt: receiptMap.get(tx.id) ?? null,
      refunded_vnd: refundMap.get(tx.id) ?? 0,
    }));

    return NextResponse.json(
      { transactions: enriched },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    return jsonError(err, 'Không thể tải danh sách giao dịch.', 500);
  }
}
