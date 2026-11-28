import { getEffectivePrice } from './whatsapp';
import type { CartItem, OrderProductItem } from '../types/store';

export const STANDARD_DELIVERY_FEE_PKR = 250;
export const FREE_DELIVERY_THRESHOLD_PKR = 5000;

export interface OrderFinancialBreakdown {
  items: OrderProductItem[];
  quantities: Record<string, number>;
  totalQuantity: number;
  subtotal: number;
  productDiscount: number;
  discount: number;
  deliveryCharges: number;
  grandTotal: number;
}

export function calculateOrderBreakdown(
  cartItems: CartItem[],
  extraDiscount = 0,
  deliveryOverride?: number
): OrderFinancialBreakdown {
  const items: OrderProductItem[] = cartItems.map((item) => {
    const qty = Math.max(1, Math.min(99, Math.round(item.quantity || 1)));
    const unitPrice = Math.max(0, Math.round(item.price || 0));
    const effectiveUnitPrice = Math.max(
      0,
      Math.round(getEffectivePrice(unitPrice, item.discountPrice))
    );
    return {
      productId: item.productId,
      name: item.name,
      brand: item.brand || '',
      categoryName: item.categoryName,
      imageUrl: item.imageUrl || '',
      unitPrice,
      discountPrice:
        item.discountPrice !== null && effectiveUnitPrice < unitPrice ? effectiveUnitPrice : null,
      effectiveUnitPrice,
      quantity: qty,
      lineSubtotal: unitPrice * qty,
      lineTotal: effectiveUnitPrice * qty,
    };
  });

  const quantities: Record<string, number> = {};
  let totalQuantity = 0;
  let subtotal = 0;
  let productDiscount = 0;

  for (const item of items) {
    quantities[item.productId] = (quantities[item.productId] || 0) + item.quantity;
    totalQuantity += item.quantity;
    subtotal += item.lineSubtotal;
    productDiscount += Math.max(0, item.lineSubtotal - item.lineTotal);
  }

  const discount = Math.min(subtotal, Math.max(0, productDiscount + Math.round(extraDiscount || 0)));
  const netAfterDiscount = Math.max(0, subtotal - discount);

  const deliveryCharges =
    typeof deliveryOverride === 'number' && !Number.isNaN(deliveryOverride)
      ? Math.max(0, Math.round(deliveryOverride))
      : netAfterDiscount === 0 || netAfterDiscount >= FREE_DELIVERY_THRESHOLD_PKR
        ? 0
        : STANDARD_DELIVERY_FEE_PKR;

  const grandTotal = Math.max(0, subtotal - discount + deliveryCharges);

  return {
    items,
    quantities,
    totalQuantity,
    subtotal,
    productDiscount,
    discount,
    deliveryCharges,
    grandTotal,
  };
}

export function generateUniqueOrderId(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let suffix = '';
  for (let i = 0; i < bytes.length; i++) {
    suffix += chars[bytes[i] % chars.length];
  }
  return `PC-${y}${m}${d}-${suffix}`;
}

export function generateInvoiceNumber(orderId: string): string {
  return orderId.startsWith('INV-') ? orderId : `INV-${orderId}`;
}

export function generateAccessToken(): string {
  const bytes = new Uint8Array(20);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function buildHostedInvoiceUrl(orderId: string, accessToken: string): string {
  if (typeof window === 'undefined') {
    return `/invoice/${encodeURIComponent(orderId)}?token=${encodeURIComponent(accessToken)}`;
  }
  return `${window.location.origin}/invoice/${encodeURIComponent(orderId)}?token=${encodeURIComponent(accessToken)}`;
}

export function buildInvoiceWhatsAppMessage(params: {
  orderId: string;
  invoiceNumber?: string;
  customerName: string;
  grandTotal: number;
  trackOrderWhatsappUrl?: string | null;
  invoiceUrl?: string;
  brandName?: string;
  customerPhone?: string;
  deliveryAddress?: string;
  city?: string;
  area?: string;
  products?: OrderProductItem[];
  subtotal?: number;
  discount?: number;
  deliveryCharges?: number;
  createdAt?: unknown;
}): string {
  const brand = (params.brandName?.trim() || 'POONCH COLLECTIONS').toUpperCase();
  const invoiceNo = params.invoiceNumber?.trim() || generateInvoiceNumber(params.orderId);
  const formattedTotal = Math.round(params.grandTotal).toLocaleString('en-PK');

  let dateStr = '';
  if (params.createdAt) {
    const raw = params.createdAt as { toDate?: () => Date } | string | Date;
    const d =
      typeof raw === 'object' && raw !== null && 'toDate' in raw && typeof raw.toDate === 'function'
        ? raw.toDate()
        : new Date(raw as string | Date);
    if (!Number.isNaN(d.getTime())) {
      dateStr = d.toLocaleString('en-PK', { dateStyle: 'medium', timeStyle: 'short' });
    }
  }
  if (!dateStr) {
    dateStr = new Date().toLocaleString('en-PK', { dateStyle: 'medium', timeStyle: 'short' });
  }

  const itemLines =
    params.products && params.products.length > 0
      ? params.products
          .map((item, idx) => {
            const brandSuffix = item.brand?.trim() ? ` (${item.brand.trim()})` : '';
            return `${idx + 1}. ${item.name}${brandSuffix}\n   Qty: ${item.quantity} × PKR ${Math.round(
              item.effectiveUnitPrice
            ).toLocaleString('en-PK')} = PKR ${Math.round(item.lineTotal).toLocaleString(
              'en-PK'
            )}`;
          })
          .join('\n')
      : '';

  const lines: string[] = [
    `*${brand} – ORDER INVOICE*`,
    `Invoice No: ${invoiceNo}`,
    `Order ID: ${params.orderId}`,
    `Date & Time: ${dateStr}`,
    '',
    '*Customer Details:*',
    `Name: ${params.customerName.trim()}`,
  ];

  if (params.customerPhone?.trim()) {
    lines.push(`WhatsApp: ${params.customerPhone.trim()}`);
  }
  if (params.deliveryAddress?.trim()) {
    lines.push(`Delivery Address: ${params.deliveryAddress.trim()}`);
  }

  if (itemLines) {
    lines.push('', '*Ordered Items:*', itemLines);
  }

  lines.push('');
  if (typeof params.deliveryCharges === 'number' && params.deliveryCharges > 0) {
    lines.push(
      `Delivery Charges: PKR ${Math.round(params.deliveryCharges).toLocaleString('en-PK')}`
    );
  }
  lines.push(`*TOTAL AMOUNT: PKR ${formattedTotal}*`);
  if (params.trackOrderWhatsappUrl?.trim()) {
    lines.push('', 'Track Order on WhatsApp:', params.trackOrderWhatsappUrl.trim());
  }

  return lines.join('\n');
}

export function buildInstantWhatsAppOrderMessage(params: {
  orderId: string;
  customerName?: string;
  customerPhone: string;
  products: OrderProductItem[];
  totalItems: number;
  grandTotal: number;
  brandName?: string;
  trackOrderWhatsappUrl?: string | null;
}): string {
  const brand = (params.brandName?.trim() || 'POONCH COLLECTIONS').toUpperCase();
  const displayCustomerName = params.customerName?.trim() || 'Not provided';
  const formattedTotal = Math.round(params.grandTotal).toLocaleString('en-PK');

  const itemLines = params.products
    .map((item) => {
      const brandLabel = item.brand?.trim() ? ` (${item.brand.trim()})` : '';
      const unitFormatted = Math.round(item.effectiveUnitPrice).toLocaleString('en-PK');
      const lineFormatted = Math.round(item.lineTotal).toLocaleString('en-PK');
      return `${item.name}${brandLabel} | ${item.quantity} | PKR ${unitFormatted} | PKR ${lineFormatted}`;
    })
    .join('\n');

  const lines: string[] = [
    brand,
    'NEW CUSTOMER ORDER',
    '',
    `Order ID: ${params.orderId}`,
    `Customer Name: ${displayCustomerName}`,
    `Customer Phone: ${params.customerPhone.trim()}`,
    '',
    'ORDER DETAILS:',
    'Product Name (Brand) | Quantity | Unit Price | Subtotal',
    itemLines,
    '',
    `Total Items: ${params.totalItems}`,
    `Grand Total: PKR ${formattedTotal}`,
    '',
    'Delivery Address: To be confirmed on WhatsApp.',
  ];

  if (params.trackOrderWhatsappUrl?.trim()) {
    lines.push('', `Track Order on WhatsApp: ${params.trackOrderWhatsappUrl.trim()}`);
  }

  return lines.join('\n');
}

