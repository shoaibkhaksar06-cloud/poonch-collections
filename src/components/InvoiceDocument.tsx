import { formatPKR } from '../lib/whatsapp';
import { isSafeImageUrl } from '../data/seedCatalog';
import { SafeImage } from './SafeImage';
import type { PrintableInvoiceData } from '../services/invoicePdfService';

function formatInvoiceDate(value: PrintableInvoiceData['createdAt']): string {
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

interface InvoiceDocumentProps {
  invoice: PrintableInvoiceData;
  isDraftPreview?: boolean;
}

export function InvoiceDocument({ invoice, isDraftPreview = false }: InvoiceDocumentProps) {
  const brand = invoice.brandName || 'POONCH COLLECTIONS';
  const tagline = invoice.tagline || 'Beauty, Style & Fragrance – All in One Place.';
  const customerNameDisplay = invoice.customerDetails.customerName?.trim();
  const customerPhoneDisplay = invoice.customerDetails.customerPhone?.trim();
  const deliveryAddressDisplay = invoice.customerDetails.deliveryAddress?.trim();

  return (
    <article
      aria-label={isDraftPreview ? 'Live Invoice Receipt Preview' : 'Official Order Invoice'}
      className="bg-white border border-[#C5A059] shadow-lg max-w-[210mm] mx-auto text-[#0E0E0E] print:shadow-none print:border-[#C5A059]"
    >
      {/* Top Perforated Receipt Accent */}
      <div className="h-1.5 bg-[repeating-linear-gradient(90deg,#C5A059_0,#C5A059_10px,transparent_10px,transparent_16px)] print:hidden" />

      {/* Luxury Black & Gold Store Header */}
      <header className="bg-[#0E0E0E] text-[#FAF7F2] px-5 sm:px-7 py-5 border-b-2 border-[#C5A059] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          {isSafeImageUrl(invoice.logoUrl) ? (
            <img
              src={invoice.logoUrl}
              alt={`${brand} logo`}
              referrerPolicy="no-referrer"
              className="w-12 h-12 object-contain bg-white p-1 border border-[#C5A059] shrink-0"
            />
          ) : (
            <div
              aria-hidden="true"
              className="w-12 h-12 bg-[#1A1A1A] border border-[#C5A059] flex items-center justify-center shrink-0"
            >
              <span className="font-serif text-lg font-bold tracking-widest text-[#C5A059]">
                PC
              </span>
            </div>
          )}
          <div>
            <h2 className="font-serif text-xl sm:text-2xl font-semibold tracking-[0.06em] text-[#C5A059]">
              {brand}
            </h2>
            <p className="text-[11px] sm:text-xs text-[#E6DEC8] mt-0.5">{tagline}</p>
          </div>
        </div>

        <div className="sm:text-right border-t border-[#292524] sm:border-t-0 pt-3 sm:pt-0">
          <p className="text-[11px] font-semibold tracking-[0.18em] uppercase text-[#FAF7F2]">
            {isDraftPreview ? 'Live Receipt Preview' : 'Official Order Invoice'}
          </p>
          <p className="text-xs text-[#C5A059] font-mono font-semibold mt-1 tabular-nums">
            {invoice.invoiceNumber}
          </p>
          <p className="text-[11px] text-[#D6D3D1] font-mono tabular-nums">
            {formatInvoiceDate(invoice.createdAt)}
          </p>
        </div>
      </header>

      <div className="p-4 sm:p-7 bg-[#FAF7F2]/40 space-y-5">
        {/* Paper-Receipt Metadata & Customer Info */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-7 bg-white border border-dashed border-[#C5A059]/70 p-4 space-y-1.5">
            <p className="text-[11px] font-semibold tracking-[0.16em] uppercase text-[#A6823D]">
              Customer &amp; Delivery Details
            </p>
            <p
              className={`font-serif text-lg font-semibold ${
                customerNameDisplay ? 'text-[#0E0E0E]' : 'text-[#A8A29E] italic'
              }`}
            >
              {customerNameDisplay || 'Customer full name will appear here'}
            </p>
            <p className="text-xs text-[#44403C] tabular-nums">
              <strong>WhatsApp Mobile:</strong>{' '}
              <span className={customerPhoneDisplay ? 'font-mono text-[#0E0E0E]' : 'text-[#A8A29E]'}>
                {customerPhoneDisplay || '+92 3XX XXXXXXX'}
              </span>
            </p>
            <p className="text-xs text-[#44403C] leading-relaxed">
              <strong>Delivery Address:</strong>{' '}
              <span className={deliveryAddressDisplay ? 'text-[#0E0E0E]' : 'text-[#A8A29E]'}>
                {deliveryAddressDisplay || 'Complete delivery address will appear here'}
              </span>
            </p>
          </div>

          <div className="md:col-span-5 bg-white border border-dashed border-[#D6CFC2] p-4 space-y-1.5 text-xs">
            <p className="text-[11px] font-semibold tracking-[0.16em] uppercase text-[#A6823D]">
              Receipt Particulars
            </p>
            <div className="flex justify-between gap-2 py-1 border-b border-dashed border-[#E6DEC8]">
              <span className="text-[#78716C]">Invoice No</span>
              <span className="font-mono font-semibold text-right tabular-nums">
                {invoice.invoiceNumber}
              </span>
            </div>
            <div className="flex justify-between gap-2 py-1 border-b border-dashed border-[#E6DEC8]">
              <span className="text-[#78716C]">Order Date &amp; Time</span>
              <span className="font-medium text-right tabular-nums">
                {formatInvoiceDate(invoice.createdAt)}
              </span>
            </div>
            <div className="flex justify-between gap-2 py-1 border-b border-dashed border-[#E6DEC8]">
              <span className="text-[#78716C]">Order Status</span>
              <span className="font-semibold uppercase text-[#A6823D]">
                {isDraftPreview || invoice.orderStatus === 'pending'
                  ? 'Pending WhatsApp Confirmation'
                  : invoice.orderStatus}
              </span>
            </div>
            <div className="flex justify-between gap-2 pt-1">
              <span className="text-[#78716C]">Total Items</span>
              <span className="font-mono font-semibold tabular-nums">
                {invoice.totalQuantity} {invoice.totalQuantity === 1 ? 'item' : 'items'}
              </span>
            </div>
          </div>
        </div>

        {/* Mobile Thermal Paper Receipt Lines */}
        <div className="sm:hidden bg-white border border-[#E6DEC8]">
          <div className="bg-[#0E0E0E] text-[#C5A059] px-3.5 py-2.5 flex items-center justify-between text-[11px] font-mono uppercase tracking-wider">
            <span>Item · Qty × Rate</span>
            <span>Subtotal</span>
          </div>
          <div className="divide-y divide-dashed divide-[#D6CFC2]">
            {invoice.products.map((item, idx) => {
              const hasSale = item.effectiveUnitPrice < item.unitPrice;
              return (
                <div key={`${item.productId}-${idx}`} className="p-3.5 flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    {isSafeImageUrl(item.imageUrl) && (
                      <div className="w-10 h-10 bg-[#F3EDE2] border border-[#E6DEC8] shrink-0 overflow-hidden">
                        <SafeImage
                          src={item.imageUrl}
                          alt={item.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#0E0E0E] leading-snug">
                        {idx + 1}. {item.name}
                      </p>
                      <p className="text-[11px] font-mono text-[#78716C] tabular-nums mt-0.5">
                        {item.quantity} × {formatPKR(item.effectiveUnitPrice)}
                        {hasSale && (
                          <span className="ml-1.5 line-through text-[#A8A29E]">
                            {formatPKR(item.unitPrice)}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                  <p className="text-xs font-mono font-semibold text-[#0E0E0E] tabular-nums shrink-0">
                    {formatPKR(item.lineTotal)}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Desktop & A4 Print Table */}
        <div className="hidden sm:block print:block bg-white border border-[#E6DEC8] overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm border-collapse">
            <thead className="bg-[#0E0E0E] text-[#C5A059] text-[11px] font-mono uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4 font-semibold">#</th>
                <th className="py-3 px-4 font-semibold">Product</th>
                <th className="py-3 px-4 font-semibold text-right">Qty</th>
                <th className="py-3 px-4 font-semibold text-right">Unit Price</th>
                <th className="py-3 px-4 font-semibold text-right">Subtotal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dashed divide-[#E6DEC8]">
              {invoice.products.map((item, idx) => {
                const hasSale = item.effectiveUnitPrice < item.unitPrice;
                return (
                  <tr key={`${item.productId}-${idx}`} className={idx % 2 === 1 ? 'bg-[#FAF7F2]/60' : ''}>
                    <td className="py-3 px-4 text-[#78716C] font-mono tabular-nums align-middle">
                      {idx + 1}
                    </td>
                    <td className="py-3 px-4 align-middle">
                      <div className="flex items-center gap-3 min-w-[160px]">
                        {isSafeImageUrl(item.imageUrl) && (
                          <div className="w-9 h-9 bg-[#F3EDE2] border border-[#E6DEC8] shrink-0 overflow-hidden">
                            <SafeImage
                              src={item.imageUrl}
                              alt={item.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                        )}
                        <div>
                          <p className="font-medium text-[#0E0E0E]">{item.name}</p>
                          {item.categoryName && (
                            <p className="text-[11px] text-[#78716C]">{item.categoryName}</p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-medium align-middle">
                      {item.quantity}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums align-middle whitespace-nowrap">
                      <p className="font-medium">{formatPKR(item.effectiveUnitPrice)}</p>
                      {hasSale && (
                        <p className="text-[11px] text-[#78716C] line-through">
                          {formatPKR(item.unitPrice)}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold align-middle whitespace-nowrap">
                      {formatPKR(item.lineTotal)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Receipt Footer & Grand Total */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-stretch">
          <div className="md:col-span-7 bg-white border border-dashed border-[#D6CFC2] p-4 flex flex-col justify-between text-xs text-[#57534E]">
            <div>
              <p className="text-[11px] font-semibold tracking-[0.16em] uppercase text-[#A6823D] mb-1">
                {brand} Official Receipt
              </p>
              <p className="leading-relaxed">
                Order confirmation and payment details are coordinated directly with our concierge on WhatsApp ({invoice.whatsappContact || '+92 346 6726207'}).
              </p>
            </div>
            <p className="mt-2.5 pt-2 border-t border-dashed border-[#E6DEC8] text-[11px] text-[#78716C] font-mono tabular-nums">
              Ref: {invoice.orderId} · Order updates via WhatsApp ({invoice.whatsappContact || '+92 346 6726207'})
            </p>
          </div>

          <div className="md:col-span-5 bg-white border border-[#C5A059] overflow-hidden flex flex-col justify-between">
            {(invoice.deliveryCharges > 0 || invoice.discount > 0) && (
              <div className="p-3.5 space-y-1.5 text-xs font-mono tabular-nums border-b border-dashed border-[#E6DEC8]">
                <div className="flex justify-between text-[#57534E]">
                  <span>Items Total ({invoice.totalQuantity})</span>
                  <span className="font-medium text-[#0E0E0E]">{formatPKR(invoice.subtotal)}</span>
                </div>
                {invoice.discount > 0 && (
                  <div className="flex justify-between text-[#A6823D]">
                    <span>Savings / Discount</span>
                    <span>− {formatPKR(invoice.discount)}</span>
                  </div>
                )}
                {invoice.deliveryCharges > 0 && (
                  <div className="flex justify-between text-[#57534E]">
                    <span>Delivery Charges</span>
                    <span>{formatPKR(invoice.deliveryCharges)}</span>
                  </div>
                )}
              </div>
            )}
            <div className="bg-[#0E0E0E] text-white px-4 py-4 flex items-center justify-between gap-2 tabular-nums">
              <span className="text-xs font-semibold tracking-wider text-[#C5A059] uppercase">
                Grand Total
              </span>
              <span className="text-lg sm:text-xl font-mono font-bold">
                {formatPKR(invoice.grandTotal)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Perforated Receipt Tear Strip */}
      <div className="h-1.5 bg-[repeating-linear-gradient(90deg,#E6DEC8_0,#E6DEC8_10px,transparent_10px,transparent_16px)] print:hidden" />
    </article>
  );
}
