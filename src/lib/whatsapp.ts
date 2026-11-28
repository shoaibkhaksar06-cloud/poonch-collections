import type { CartItem, OrderCustomerDetails, Product } from '../types/store';

export function formatPKR(amount: number): string {
  return `PKR ${Math.round(amount).toLocaleString('en-PK')}`;
}

export function getOfferStatus(product: Pick<
  Product,
  'price' | 'discountPrice' | 'offerEnabled' | 'offerStartDate' | 'offerEndDate'
>): 'none' | 'active' | 'scheduled' | 'expired' | 'disabled' {
  if (
    product.discountPrice === null ||
    product.discountPrice === undefined ||
    product.discountPrice < 0 ||
    product.discountPrice >= product.price
  ) {
    return 'none';
  }
  if (product.offerEnabled === false) {
    return 'disabled';
  }

  const today = new Date().toISOString().slice(0, 10);
  if (product.offerStartDate && today < product.offerStartDate) {
    return 'scheduled';
  }
  if (product.offerEndDate && today > product.offerEndDate) {
    return 'expired';
  }
  return 'active';
}

export function isOfferActive(product: Pick<
  Product,
  'price' | 'discountPrice' | 'offerEnabled' | 'offerStartDate' | 'offerEndDate'
>): boolean {
  return getOfferStatus(product) === 'active';
}

export function getEffectiveProductPrice(product: Product): number {
  if (isOfferActive(product) && product.discountPrice !== null) {
    return product.discountPrice;
  }
  return product.price;
}

export function getProductDiscountPercentage(product: Product): number {
  if (!isOfferActive(product) || product.discountPrice === null || product.price <= 0) {
    return 0;
  }
  return Math.round(((product.price - product.discountPrice) / product.price) * 100);
}

export function getEffectivePrice(price: number, discountPrice: number | null): number {
  if (discountPrice !== null && discountPrice >= 0 && discountPrice < price) {
    return discountPrice;
  }
  return price;
}

export function getDiscountPercentage(price: number, discountPrice: number | null): number {
  if (discountPrice === null || discountPrice >= price || price <= 0) {
    return 0;
  }
  return Math.round(((price - discountPrice) / price) * 100);
}

export function isValidWhatsAppNumber(value: string): boolean {
  if (!value) return false;
  return /^[1-9][0-9]{6,14}$/.test(value);
}

export function cleanWhatsAppInput(value: string): string {
  return value.replace(/[^0-9]/g, '');
}

/**
 * Normalizes a business WhatsApp number (such as 03466726207, +923466726207, or 923466726207)
 * into digits-only international format without leading + or 00 (e.g. 923466726207) for wa.me links.
 */
export function normalizeBusinessWhatsAppNumber(
  raw: string,
  defaultCountryCode = '92'
): string {
  const digits = cleanWhatsAppInput(raw || '');
  if (!digits) return '';
  const cc = cleanWhatsAppInput(defaultCountryCode || '92') || '92';

  if (digits.startsWith('00') && digits.length > 4) {
    return digits.slice(2);
  }
  if (/^03[0-9]{9}$/.test(digits)) {
    return `92${digits.slice(1)}`;
  }
  if (/^3[0-9]{9}$/.test(digits)) {
    return `92${digits}`;
  }
  if (digits.startsWith('0') && digits.length >= 8) {
    return `${cc}${digits.slice(1)}`;
  }
  return digits;
}

export interface PakistanMobileValidation {
  isValid: boolean;
  normalized: string;
  error: string;
}

/**
 * Validates Pakistani mobile numbers across standard local & international inputs:
 * - 03XXXXXXXXX (11 digits starting with 03)
 * - +923XXXXXXXXX
 * - 923XXXXXXXXX
 * - 00923XXXXXXXXX
 * Normalizes every valid number to international +923XXXXXXXXX format.
 */
export function validatePakistanMobile(raw: string): PakistanMobileValidation {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      isValid: false,
      normalized: '',
      error: 'Please enter your WhatsApp mobile number (e.g. 03XXXXXXXXX or +923XXXXXXXXX).',
    };
  }

  const compact = trimmed.replace(/[\s\-()]/g, '');
  if (!/^\+?[0-9]+$/.test(compact)) {
    return {
      isValid: false,
      normalized: compact,
      error: 'Mobile number can only contain digits (03XXXXXXXXX or +923XXXXXXXXX).',
    };
  }

  if (/^03[0-9]{9}$/.test(compact)) {
    return {
      isValid: true,
      normalized: `+92${compact.slice(1)}`,
      error: '',
    };
  }

  if (/^\+923[0-9]{9}$/.test(compact)) {
    return {
      isValid: true,
      normalized: compact,
      error: '',
    };
  }

  if (/^923[0-9]{9}$/.test(compact)) {
    return {
      isValid: true,
      normalized: `+${compact}`,
      error: '',
    };
  }

  if (/^00923[0-9]{9}$/.test(compact)) {
    return {
      isValid: true,
      normalized: `+${compact.slice(2)}`,
      error: '',
    };
  }

  if (compact.startsWith('03') || compact.startsWith('3')) {
    return {
      isValid: false,
      normalized: compact,
      error: 'Enter a valid 11-digit Pakistani mobile number (03XXXXXXXXX) or +923XXXXXXXXX.',
    };
  }

  if (compact.startsWith('+92') || compact.startsWith('92') || compact.startsWith('0092')) {
    return {
      isValid: false,
      normalized: compact,
      error: 'International Pakistani number must follow +923XXXXXXXXX (10 digits after +92).',
    };
  }

  return {
    isValid: false,
    normalized: compact,
    error: 'Invalid Pakistani mobile number. Use 03XXXXXXXXX or +923XXXXXXXXX.',
  };
}

export function extractCityFromAddress(address: string): string {
  const clean = address.trim();
  if (!clean) return 'Pakistan';
  const segments = clean
    .split(/[,/\n|]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2);
  if (segments.length >= 2) {
    return segments[segments.length - 1].slice(0, 80);
  }
  const words = clean.split(/\s+/).filter((w) => w.length >= 2);
  if (words.length >= 1) {
    return words[words.length - 1].slice(0, 80);
  }
  return 'Pakistan';
}

export function parseCityAndArea(cityAreaInput: string): { city: string; area: string } {
  const clean = cityAreaInput.trim();
  if (!clean) return { city: '', area: '' };
  const parts = clean.split(/\s*[\/,\-|]\s*/).filter(Boolean);
  if (parts.length >= 2) {
    return {
      city: parts[0].slice(0, 80),
      area: parts.slice(1).join(', ').slice(0, 100),
    };
  }
  return { city: clean.slice(0, 80), area: '' };
}

export function buildWhatsAppUrl(whatsappNumber: string, message: string): string | null {
  const normalized = normalizeBusinessWhatsAppNumber(whatsappNumber);
  if (!isValidWhatsAppNumber(normalized)) {
    return null;
  }
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

export function formatCartOrderMessage(
  items: CartItem[],
  customer: OrderCustomerDetails,
  templateHeader?: string,
  brandName?: string
): string {
  const header =
    templateHeader?.trim() || `${brandName?.trim() || 'POONCH COLLECTIONS'} – NEW ORDER`;
  let subtotal = 0;

  const itemLines = items
    .map((item, idx) => {
      const unitPrice = getEffectivePrice(item.price, item.discountPrice);
      const lineTotal = unitPrice * item.quantity;
      subtotal += lineTotal;
      return `${idx + 1}. ${item.name}\n   Quantity: ${item.quantity}\n   Unit Price: ${formatPKR(unitPrice)}\n   Total: ${formatPKR(lineTotal)}`;
    })
    .join('\n\n');

  const notesText = customer.notes.trim() || 'None';

  return `${header}

Customer Name: ${customer.customerName.trim()}
Customer Phone: ${customer.customerPhone.trim()}
Delivery Address: ${customer.deliveryAddress.trim()}

Order Items:

${itemLines}

Subtotal: ${formatPKR(subtotal)}
Total Amount: ${formatPKR(subtotal)}

Additional Notes: ${notesText}`;
}

export function formatCustomRequestMessage(params: {
  customerName: string;
  customerWhatsapp: string;
  productName: string;
  productDescription: string;
  expectedBudget: string;
  notes: string;
  hasImageSelected: boolean;
  templateHeader?: string;
}): string {
  const header = params.templateHeader?.trim() || 'POONCH COLLECTIONS – CUSTOM PRODUCT REQUEST';
  const budgetLine = params.expectedBudget.trim()
    ? `PKR ${Number(params.expectedBudget.replace(/[^0-9]/g, '') || 0).toLocaleString('en-PK')}`
    : 'Flexible / Open to quote';

  return `${header}

Customer Name: ${params.customerName.trim()}
Customer WhatsApp: ${params.customerWhatsapp.trim()}

Requested Product: ${params.productName.trim()}
Description: ${params.productDescription.trim()}
Expected Budget: ${budgetLine}
  Additional Notes: ${params.notes.trim() || 'None'}
${params.hasImageSelected ? '\nReference Image: Attached / shared separately from customer device.' : ''}`;
}

export function buildTrackOrderWhatsAppMessage(
  orderId?: string,
  variant: 'general' | 'placed' = 'general'
): string {
  const cleanId = orderId?.trim();
  if (cleanId) {
    return `Assalam-o-Alaikum Poonch Collections! I want to check my order status. My Order ID is: ${cleanId}. Please update me about its current status.`;
  }
  if (variant === 'placed') {
    return 'Assalam-o-Alaikum! I have placed an order with Poonch Collections and would like to know its current status. Please check and update me. Thank you.';
  }
  return 'Assalam-o-Alaikum Poonch Collections! I want to check the current status of my order. Please help me with my order status. Thank you.';
}

export function buildTrackOrderWhatsAppUrl(
  whatsappNumber: string,
  orderId?: string,
  variant: 'general' | 'placed' = 'general'
): string | null {
  const message = buildTrackOrderWhatsAppMessage(orderId, variant);
  return buildWhatsAppUrl(whatsappNumber, message);
}

export function buildReturnExchangeWhatsAppMessage(params?: {
  referenceId?: string;
  requestType?: 'return' | 'exchange';
  orderNumber?: string;
  customerName?: string;
  productName?: string;
  issueDescription?: string;
  brandName?: string;
}): string {
  const brand = (params?.brandName?.trim() || 'POONCH COLLECTIONS').toUpperCase();
  const reqTypeLabel =
    params?.requestType === 'exchange'
      ? 'Exchange'
      : params?.requestType === 'return'
        ? 'Return'
        : '[Return / Exchange]';
  const lines = [
    `Assalam-o-Alaikum ${brand}! I would like to request a Return / Exchange.`,
    '',
    `Request Type: ${reqTypeLabel}`,
    `Order Number: ${params?.orderNumber?.trim() || '[Enter Order ID]'}`,
    `Customer Name: ${params?.customerName?.trim() || '[Enter Full Name]'}`,
    `Product Name: ${params?.productName?.trim() || '[Enter Product Name]'}`,
    `Issue Description: ${params?.issueDescription?.trim() || '[Describe damaged, defective, incorrect, or missing item]'}`,
  ];
  if (params?.referenceId?.trim()) {
    lines.push(`Reference ID: ${params.referenceId.trim()}`);
  }
  lines.push('', 'Note: I understand all return/exchange requests are reviewed by store administration.');
  return lines.join('\n');
}

export function buildReturnExchangeWhatsAppUrl(
  whatsappNumber: string,
  params?: Parameters<typeof buildReturnExchangeWhatsAppMessage>[0]
): string | null {
  return buildWhatsAppUrl(whatsappNumber, buildReturnExchangeWhatsAppMessage(params));
}

export function buildComplaintSupportWhatsAppMessage(params?: {
  referenceId?: string;
  category?: string;
  customerName?: string;
  customerPhone?: string;
  orderNumber?: string;
  productName?: string;
  description?: string;
  brandName?: string;
}): string {
  const brand = (params?.brandName?.trim() || 'POONCH COLLECTIONS').toUpperCase();
  const lines = [
    `Assalam-o-Alaikum ${brand} Customer Support!`,
    '',
  ];
  if (params?.referenceId?.trim()) {
    lines.push(`Complaint Reference ID: ${params.referenceId.trim()}`);
  }
  lines.push(`Topic / Category: ${params?.category?.trim() || 'Customer Support Inquiry'}`);
  if (params?.customerName?.trim()) {
    lines.push(`Customer Name: ${params.customerName.trim()}`);
  }
  if (params?.customerPhone?.trim()) {
    lines.push(`WhatsApp Number: ${params.customerPhone.trim()}`);
  }
  if (params?.orderNumber?.trim()) {
    lines.push(`Order Number: ${params.orderNumber.trim()}`);
  }
  if (params?.productName?.trim()) {
    lines.push(`Product Name: ${params.productName.trim()}`);
  }
  if (params?.description?.trim()) {
    lines.push(`Details: ${params.description.trim()}`);
  } else {
    lines.push('Please assist me regarding this matter. Thank you.');
  }
  return lines.join('\n');
}

export function buildComplaintSupportWhatsAppUrl(
  whatsappNumber: string,
  params?: Parameters<typeof buildComplaintSupportWhatsAppMessage>[0]
): string | null {
  return buildWhatsAppUrl(whatsappNumber, buildComplaintSupportWhatsAppMessage(params));
}

