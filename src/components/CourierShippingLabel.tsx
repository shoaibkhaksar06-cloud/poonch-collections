import { formatPKR } from '../lib/whatsapp';
import type { PrintableInvoiceData } from '../services/invoicePdfService';

function formatDispatchDate(value: PrintableInvoiceData['createdAt']): string {
  if (!value) {
    return new Date().toLocaleString('en-PK', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  }
  if (typeof value === 'object' && 'toDate' in value && typeof value.toDate === 'function') {
    return value.toDate().toLocaleString('en-PK', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  }
  const d = new Date(value as string | Date);
  return Number.isNaN(d.getTime())
    ? new Date().toLocaleString('en-PK', { dateStyle: 'medium', timeStyle: 'short' })
    : d.toLocaleString('en-PK', { dateStyle: 'medium', timeStyle: 'short' });
}

interface BarcodeBar {
  x: number;
  width: number;
}

function buildDeterministicBarcodeBars(code: string): { bars: BarcodeBar[]; totalWidth: number } {
  const input = (code || 'POONCH-ORDER').toUpperCase();
  const bars: BarcodeBar[] = [];
  let cursor = 2;

  // Start guard bars
  bars.push({ x: cursor, width: 2 });
  cursor += 3.5;
  bars.push({ x: cursor, width: 1 });
  cursor += 2.5;

  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    const pattern = [
      (ch % 3) + 1,
      ((ch >> 1) % 2) + 1,
      ((ch >> 2) % 3) + 1,
      ((ch >> 3) % 2) + 1,
    ];
    for (let j = 0; j < pattern.length; j++) {
      const w = pattern[j];
      if (j % 2 === 0) {
        bars.push({ x: cursor, width: w });
      }
      cursor += w + 1;
    }
  }

  // Stop guard bars
  bars.push({ x: cursor, width: 1 });
  cursor += 2.5;
  bars.push({ x: cursor, width: 2 });
  cursor += 4;

  return { bars, totalWidth: cursor };
}

export interface CourierShippingLabelProps {
  invoice: PrintableInvoiceData;
  courierName?: string;
  trackingNumber?: string;
  shipperAddress?: string;
}

export function CourierShippingLabel({
  invoice,
  courierName,
  trackingNumber,
  shipperAddress,
}: CourierShippingLabelProps) {
  const brand = (invoice.brandName || 'POONCH COLLECTIONS').toUpperCase();
  const parcelCode = trackingNumber?.trim() || invoice.orderId;
  const { bars, totalWidth } = buildDeterministicBarcodeBars(parcelCode);

  const isPaid = invoice.paymentStatus === 'paid';
  const isCod =
    !isPaid &&
    (invoice.paymentMethod === 'Cash on Delivery' || invoice.paymentStatus === 'cod_due');
  const collectAmount = isPaid ? 0 : invoice.grandTotal;

  return (
    <div className="bg-white border-2 border-[#0E0E0E] max-w-[110mm] sm:max-w-[130mm] mx-auto text-[#0E0E0E] font-sans shadow-lg print:shadow-none print:max-w-[105mm]">
      {/* Top Courier-Style Brand Strip */}
      <div className="bg-[#0E0E0E] text-white px-4 py-3 flex items-center justify-between gap-3 border-b-2 border-[#0E0E0E]">
        <div>
          <p className="text-[10px] tracking-[0.2em] uppercase text-[#C5A059] font-semibold">
            Express Parcel Dispatch
          </p>
          <h2 className="font-serif text-xl font-bold tracking-wider text-white leading-tight">
            {brand}
          </h2>
        </div>
        <div className="text-right">
          <span className="inline-block px-2.5 py-1 bg-[#C5A059] text-[#0E0E0E] text-[11px] font-extrabold uppercase tracking-wider">
            {isPaid ? 'PREPAID' : isCod ? 'COD' : 'PARCEL'}
          </span>
          <p className="text-[10px] text-[#D6D3D1] mt-1 uppercase">
            {courierName?.trim() || 'PostEx / Express'}
          </p>
        </div>
      </div>

      {/* Barcode & Tracking Block */}
      <div className="px-4 py-3 border-b-2 border-[#0E0E0E] bg-white text-center space-y-1.5">
        <div className="flex items-center justify-between text-[11px] font-semibold">
          <span>Order: {invoice.orderId}</span>
          <span>Inv: {invoice.invoiceNumber}</span>
        </div>
        <svg
          viewBox={`0 0 ${totalWidth} 34`}
          className="w-full h-11 mx-auto"
          role="img"
          aria-label={`Parcel barcode for ${parcelCode}`}
          preserveAspectRatio="none"
        >
          {bars.map((bar, idx) => (
            <rect
              key={idx}
              x={bar.x}
              y={2}
              width={bar.width}
              height={30}
              fill="#0E0E0E"
            />
          ))}
        </svg>
        <p className="text-xs font-mono font-bold tracking-[0.18em] text-[#0E0E0E] tabular-nums">
          {parcelCode}
        </p>
      </div>

      {/* Consignee / Destination + COD Amount Grid */}
      <div className="grid grid-cols-12 border-b-2 border-[#0E0E0E]">
        <div className="col-span-7 p-3.5 border-r-2 border-[#0E0E0E] space-y-1 text-xs">
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#57534E]">
            Deliver To (Consignee)
          </p>
          <p className="text-sm font-bold text-[#0E0E0E]">
            {invoice.customerDetails.customerName}
          </p>
          <p className="font-semibold text-[#0E0E0E] tabular-nums">
            {invoice.customerDetails.customerPhone}
          </p>
          <p className="text-[11px] text-[#292524] leading-snug">
            {invoice.customerDetails.deliveryAddress}
          </p>
          {invoice.customerDetails.area && (
            <p className="text-[11px] text-[#44403C]">Area: {invoice.customerDetails.area}</p>
          )}
          <div className="pt-1">
            <span className="inline-block px-2 py-0.5 bg-[#0E0E0E] text-white text-[10px] font-bold uppercase tracking-wider">
              {invoice.customerDetails.city || 'Pakistan'}
            </span>
          </div>
        </div>

        <div className="col-span-5 p-3.5 bg-[#FAF7F2] flex flex-col justify-between text-xs tabular-nums">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#57534E]">
              {isPaid ? 'Amount Paid' : 'Amount to Collect'}
            </p>
            <p className="text-lg sm:text-xl font-extrabold text-[#0E0E0E] mt-1 leading-tight">
              {isPaid ? 'PKR 0' : formatPKR(collectAmount)}
            </p>
            {isPaid && (
              <p className="text-[10px] font-semibold text-emerald-800 mt-0.5">
                Settled ({formatPKR(invoice.grandTotal)})
              </p>
            )}
          </div>

          <div className="pt-2 mt-2 border-t border-[#D6CFC2] space-y-0.5 text-[10px] text-[#44403C]">
            <p>
              <strong>Pieces:</strong> {invoice.totalQuantity}
            </p>
            <p>
              <strong>Method:</strong> {invoice.paymentMethod}
            </p>
            <p>
              <strong>Date:</strong> {formatDispatchDate(invoice.createdAt)}
            </p>
          </div>
        </div>
      </div>

      {/* Packing List / Item Details */}
      <div className="border-b-2 border-[#0E0E0E]">
        <div className="bg-[#F3EDE2] px-3.5 py-1.5 border-b border-[#0E0E0E] flex justify-between text-[10px] font-extrabold uppercase tracking-wider">
          <span>Item Description</span>
          <span>Qty × Rate / Total</span>
        </div>
        <div className="divide-y divide-[#E6DEC8]">
          {invoice.products.map((item, idx) => (
            <div
              key={`${item.productId}-${idx}`}
              className="px-3.5 py-2 flex items-start justify-between gap-2 text-[11px]"
            >
              <p className="font-medium text-[#0E0E0E] leading-snug">
                {idx + 1}. {item.name}
              </p>
              <p className="shrink-0 font-semibold tabular-nums text-right">
                {item.quantity} × {formatPKR(item.effectiveUnitPrice)} = {formatPKR(item.lineTotal)}
              </p>
            </div>
          ))}
        </div>
        <div className="px-3.5 py-2 bg-[#FAF7F2] border-t border-[#0E0E0E] text-[11px] space-y-0.5 tabular-nums">
          <div className="flex justify-between text-[#57534E]">
            <span>Subtotal ({invoice.totalQuantity} items)</span>
            <span>{formatPKR(invoice.subtotal)}</span>
          </div>
          {invoice.discount > 0 && (
            <div className="flex justify-between text-[#A6823D]">
              <span>Discount</span>
              <span>− {formatPKR(invoice.discount)}</span>
            </div>
          )}
          <div className="flex justify-between text-[#57534E]">
            <span>Delivery Charges</span>
            <span>
              {invoice.deliveryCharges === 0 ? 'Free' : formatPKR(invoice.deliveryCharges)}
            </span>
          </div>
          <div className="flex justify-between font-extrabold text-[#0E0E0E] pt-1 border-t border-[#D6CFC2]">
            <span>Grand Total</span>
            <span>{formatPKR(invoice.grandTotal)}</span>
          </div>
        </div>
      </div>

      {/* Customer Instructions + Shipper Return Info */}
      {invoice.customerDetails.notes && (
        <div className="px-3.5 py-2 border-b border-[#0E0E0E] bg-amber-50/70 text-[11px] text-[#292524]">
          <strong>Handling / Note:</strong> {invoice.customerDetails.notes}
        </div>
      )}

      <div className="px-3.5 py-2.5 bg-white flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#57534E]">
        <div>
          <p className="font-bold text-[#0E0E0E]">
            Shipper: {brand} ({invoice.whatsappContact || '+92 346 6726207'})
          </p>
          {shipperAddress && <p>{shipperAddress}</p>}
        </div>
        <p className="font-semibold text-[#0E0E0E] uppercase">
          Status: {invoice.orderStatus}
        </p>
      </div>
    </div>
  );
}
