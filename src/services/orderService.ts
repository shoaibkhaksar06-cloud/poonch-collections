import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { extractCityFromAddress, validatePakistanMobile } from '../lib/whatsapp';
import {
  buildHostedInvoiceUrl,
  calculateOrderBreakdown,
  generateAccessToken,
  generateInvoiceNumber,
  generateUniqueOrderId,
} from '../lib/invoiceCalculations';
import type {
  CartItem,
  OrderCustomerDetails,
  OrderProductItem,
  OrderRecord,
  OrderStatus,
  OrderStatusRecord,
  PaymentMethod,
  PaymentStatus,
  PublicInvoiceRecord,
} from '../types/store';

const ORDER_ID_REGEX = /^[a-zA-Z0-9_\-]{3,64}$/;
const TOKEN_REGEX = /^[a-zA-Z0-9_\-]{24,128}$/;

export function isValidOrderId(value: string): boolean {
  return ORDER_ID_REGEX.test(value.trim());
}

export function sanitizeOrderId(value: string): string {
  return value.trim().replace(/\s+/g, '-').slice(0, 64);
}

function buildItemsSummary(items: OrderProductItem[]): string {
  const joined = items.map((i) => `${i.name} × ${i.quantity}`).join(', ');
  return (joined || 'Order Items').slice(0, 300);
}

function extractCustomerLabel(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0].slice(0, 60);
  return `${parts[0]} ${parts[1][0].toUpperCase()}.`.slice(0, 60);
}

const inFlightDraftIds = new Set<string>();
const submittedDraftIds = new Set<string>();

export interface SubmitCustomerOrderInput {
  cartItems: CartItem[];
  customer: OrderCustomerDetails;
  paymentMethod?: PaymentMethod;
  paymentStatus?: PaymentStatus;
  brandName?: string;
  extraDiscount?: number;
  deliveryOverride?: number;
  draftOrderId?: string;
  draftInvoiceNumber?: string;
}

export interface AdminCreateOrderInput {
  orderId: string;
  customerDetails: Required<OrderCustomerDetails>;
  items: OrderProductItem[];
  discount: number;
  deliveryCharges: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  courierName: string;
  trackingNumber: string;
  statusNote: string;
  brandName?: string;
}

export interface AdminUpdateOrderInput {
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  discount: number;
  deliveryCharges: number;
  subtotal: number;
  courierName: string;
  trackingNumber: string;
  statusNote: string;
  invoicePdfUrl: string;
  customerFirstName: string;
  itemsSummary: string;
}

export const orderService = {
  async submitCustomerOrder(input: SubmitCustomerOrderInput): Promise<{
    order: OrderRecord;
    hostedInvoiceUrl: string;
  }> {
    if (!input.cartItems || input.cartItems.length === 0) {
      throw new Error('Your shopping bag is empty.');
    }

    const rawCustomerName = (input.customer.customerName || '').trim().slice(0, 100);
    const customerName = rawCustomerName || 'WhatsApp Customer';
    const mobileCheck = validatePakistanMobile(input.customer.customerPhone);
    const customerPhone = mobileCheck.normalized.slice(0, 30);
    const rawAddress = (input.customer.deliveryAddress || '').trim().slice(0, 300);
    const deliveryAddress = rawAddress || 'To be confirmed on WhatsApp.';
    const derivedCity =
      (input.customer.city || '').trim().slice(0, 80) ||
      (rawAddress ? extractCityFromAddress(rawAddress) : 'WhatsApp');
    const city = derivedCity.length >= 2 ? derivedCity : 'WhatsApp';
    const area = (input.customer.area || '').trim().slice(0, 100);
    const notes = (input.customer.notes || '').trim().slice(0, 400);

    if (!mobileCheck.isValid) {
      throw new Error(mobileCheck.error);
    }

    const candidateOrderId = input.draftOrderId ? sanitizeOrderId(input.draftOrderId).toUpperCase() : '';
    const orderId =
      candidateOrderId && isValidOrderId(candidateOrderId)
        ? candidateOrderId
        : generateUniqueOrderId();

    if (inFlightDraftIds.has(orderId)) {
      throw new Error('Your order is already being submitted. Please wait.');
    }
    if (submittedDraftIds.has(orderId)) {
      throw new Error('This invoice was already submitted.');
    }

    inFlightDraftIds.add(orderId);

    const invoiceNumber =
      input.draftInvoiceNumber && input.draftInvoiceNumber.trim().length >= 3
        ? input.draftInvoiceNumber.trim().slice(0, 80)
        : generateInvoiceNumber(orderId);
    const accessToken = generateAccessToken();
    const hostedInvoiceUrl = buildHostedInvoiceUrl(orderId, accessToken);
    const brandName = (input.brandName || 'POONCH COLLECTIONS').trim().slice(0, 100);

    const breakdown = calculateOrderBreakdown(
      input.cartItems.slice(0, 50),
      input.extraDiscount || 0,
      input.deliveryOverride ?? 0
    );

    const paymentMethod: PaymentMethod = input.paymentMethod || 'WhatsApp Confirmation';
    const paymentStatus: PaymentStatus = input.paymentStatus || 'unpaid';
    const orderStatus: OrderStatus = 'pending';
    const statusNote = 'Pending WhatsApp Confirmation';

    const customerDetails: Required<OrderCustomerDetails> = {
      customerName,
      customerPhone,
      deliveryAddress,
      city,
      area,
      notes,
    };

    const batch = writeBatch(db);

    const orderPayload = {
      orderId,
      invoiceNumber,
      customerDetails,
      products: breakdown.items,
      quantities: breakdown.quantities,
      totalQuantity: breakdown.totalQuantity,
      subtotal: breakdown.subtotal,
      discount: breakdown.discount,
      deliveryCharges: breakdown.deliveryCharges,
      grandTotal: breakdown.grandTotal,
      paymentMethod,
      paymentStatus,
      invoicePdfUrl: hostedInvoiceUrl,
      orderStatus,
      accessToken,
      courierName: '',
      trackingNumber: '',
      statusNote,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const statusPayload = {
      orderId,
      customerFirstName: extractCustomerLabel(customerName),
      status: orderStatus,
      itemsSummary: buildItemsSummary(breakdown.items),
      totalAmountPkr: breakdown.grandTotal,
      courierName: '',
      trackingNumber: '',
      statusNote,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const invoicePayload = {
      accessToken,
      orderId,
      invoiceNumber,
      brandName,
      customerDetails,
      products: breakdown.items,
      totalQuantity: breakdown.totalQuantity,
      subtotal: breakdown.subtotal,
      discount: breakdown.discount,
      deliveryCharges: breakdown.deliveryCharges,
      grandTotal: breakdown.grandTotal,
      paymentMethod,
      paymentStatus,
      orderStatus,
      invoicePdfUrl: hostedInvoiceUrl,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    batch.set(doc(db, 'orders', orderId), orderPayload);
    batch.set(doc(db, 'orderStatuses', orderId), statusPayload);
    batch.set(doc(db, 'publicInvoices', accessToken), invoicePayload);

    try {
      await batch.commit();
      submittedDraftIds.add(orderId);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `orders/${orderId}`);
    } finally {
      inFlightDraftIds.delete(orderId);
    }

    const now = new Date();
    return {
      hostedInvoiceUrl,
      order: {
        ...orderPayload,
        createdAt: now,
        updatedAt: now,
      },
    };
  },

  async attachInvoicePdfUrl(
    orderId: string,
    accessToken: string,
    invoicePdfUrl: string
  ): Promise<void> {
    if (!isValidOrderId(orderId) || !TOKEN_REGEX.test(accessToken)) return;
    const safeUrl = invoicePdfUrl.trim().slice(0, 1500);
    if (!safeUrl || safeUrl.toLowerCase().startsWith('data:')) return;

    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', orderId), {
      invoicePdfUrl: safeUrl,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'publicInvoices', accessToken), {
      invoicePdfUrl: safeUrl,
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
    }
  },

  async getByOrderId(rawOrderId: string): Promise<OrderStatusRecord | null> {
    const trimmed = rawOrderId.trim();
    if (!isValidOrderId(trimmed)) {
      throw new Error(
        'Order ID must be 3–64 characters using only letters, numbers, hyphens (-), or underscores (_).'
      );
    }

    try {
      const snap = await getDoc(doc(db, 'orderStatuses', trimmed));
      if (snap.exists()) {
        return snap.data() as OrderStatusRecord;
      }

      const upper = trimmed.toUpperCase();
      if (upper !== trimmed) {
        const upperSnap = await getDoc(doc(db, 'orderStatuses', upper));
        if (upperSnap.exists()) {
          return upperSnap.data() as OrderStatusRecord;
        }
      }

      return null;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `orderStatuses/${trimmed}`);
    }
  },

  async getPublicInvoiceByToken(accessToken: string): Promise<PublicInvoiceRecord | null> {
    const clean = accessToken.trim();
    if (!TOKEN_REGEX.test(clean)) return null;

    try {
      const snap = await getDoc(doc(db, 'publicInvoices', clean));
      return snap.exists() ? (snap.data() as PublicInvoiceRecord) : null;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `publicInvoices/${clean}`);
    }
  },

  async getOrderForAdmin(orderId: string): Promise<OrderRecord | null> {
    const clean = orderId.trim();
    if (!isValidOrderId(clean)) return null;
    try {
      const snap = await getDoc(doc(db, 'orders', clean));
      return snap.exists() ? (snap.data() as OrderRecord) : null;
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `orders/${clean}`);
    }
  },

  subscribeAdmin(
    onData: (orders: OrderRecord[]) => void,
    onError: (err: Error) => void
  ) {
    const q = query(collection(db, 'orders'), orderBy('updatedAt', 'desc'));
    return onSnapshot(
      q,
      (snap) => {
        onData(snap.docs.map((d) => d.data() as OrderRecord));
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, 'orders');
        } catch (wrapped) {
          onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );
  },

  async createAdminOrder(input: AdminCreateOrderInput): Promise<OrderRecord> {
    const orderId = sanitizeOrderId(input.orderId).toUpperCase();
    if (!isValidOrderId(orderId)) {
      throw new Error(
        'Order ID must be 3–64 characters using only letters, numbers, hyphens, or underscores.'
      );
    }

    const invoiceNumber = generateInvoiceNumber(orderId);
    const accessToken = generateAccessToken();
    const hostedInvoiceUrl = buildHostedInvoiceUrl(orderId, accessToken);

    const items = input.items.slice(0, 50);
    const quantities: Record<string, number> = {};
    let totalQuantity = 0;
    let subtotal = 0;

    for (const item of items) {
      quantities[item.productId] = (quantities[item.productId] || 0) + item.quantity;
      totalQuantity += item.quantity;
      subtotal += item.lineSubtotal;
    }

    const discount = Math.min(subtotal, Math.max(0, Math.round(input.discount || 0)));
    const deliveryCharges = Math.max(0, Math.round(input.deliveryCharges || 0));
    const grandTotal = Math.max(0, subtotal - discount + deliveryCharges);
    const brandName = (input.brandName || 'POONCH COLLECTIONS').trim().slice(0, 100);

    const batch = writeBatch(db);
    const orderPayload = {
      orderId,
      invoiceNumber,
      customerDetails: input.customerDetails,
      products: items,
      quantities,
      totalQuantity,
      subtotal,
      discount,
      deliveryCharges,
      grandTotal,
      paymentMethod: input.paymentMethod,
      paymentStatus: input.paymentStatus,
      invoicePdfUrl: hostedInvoiceUrl,
      orderStatus: input.orderStatus,
      accessToken,
      courierName: input.courierName.trim().slice(0, 80),
      trackingNumber: input.trackingNumber.trim().slice(0, 80),
      statusNote: input.statusNote.trim().slice(0, 400),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    batch.set(doc(db, 'orders', orderId), orderPayload);
    batch.set(doc(db, 'orderStatuses', orderId), {
      orderId,
      customerFirstName: extractCustomerLabel(input.customerDetails.customerName),
      status: input.orderStatus,
      itemsSummary: buildItemsSummary(items),
      totalAmountPkr: grandTotal,
      courierName: orderPayload.courierName,
      trackingNumber: orderPayload.trackingNumber,
      statusNote: orderPayload.statusNote,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'publicInvoices', accessToken), {
      accessToken,
      orderId,
      invoiceNumber,
      brandName,
      customerDetails: input.customerDetails,
      products: items,
      totalQuantity,
      subtotal,
      discount,
      deliveryCharges,
      grandTotal,
      paymentMethod: input.paymentMethod,
      paymentStatus: input.paymentStatus,
      orderStatus: input.orderStatus,
      invoicePdfUrl: hostedInvoiceUrl,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `orders/${orderId}`);
    }

    return {
      ...orderPayload,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
  },

  async updateAdminOrder(
    orderId: string,
    accessToken: string,
    input: AdminUpdateOrderInput
  ): Promise<void> {
    const cleanId = orderId.trim();
    const discount = Math.min(input.subtotal, Math.max(0, Math.round(input.discount || 0)));
    const deliveryCharges = Math.max(0, Math.round(input.deliveryCharges || 0));
    const grandTotal = Math.max(0, input.subtotal - discount + deliveryCharges);
    const courierName = input.courierName.trim().slice(0, 80);
    const trackingNumber = input.trackingNumber.trim().slice(0, 80);
    const statusNote = input.statusNote.trim().slice(0, 400);
    const invoicePdfUrl = input.invoicePdfUrl.trim().slice(0, 1500);

    const statusRef = doc(db, 'orderStatuses', cleanId);
    const existingStatusSnap = await getDoc(statusRef);

    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', cleanId), {
      orderStatus: input.orderStatus,
      paymentStatus: input.paymentStatus,
      discount,
      deliveryCharges,
      grandTotal,
      courierName,
      trackingNumber,
      statusNote,
      invoicePdfUrl,
      updatedAt: serverTimestamp(),
    });

    if (existingStatusSnap.exists()) {
      batch.update(statusRef, {
        customerFirstName: input.customerFirstName.slice(0, 60),
        status: input.orderStatus,
        itemsSummary: input.itemsSummary.slice(0, 300),
        totalAmountPkr: grandTotal,
        courierName,
        trackingNumber,
        statusNote,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(statusRef, {
        orderId: cleanId,
        customerFirstName: input.customerFirstName.slice(0, 60),
        status: input.orderStatus,
        itemsSummary: input.itemsSummary.slice(0, 300),
        totalAmountPkr: grandTotal,
        courierName,
        trackingNumber,
        statusNote,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    if (TOKEN_REGEX.test(accessToken)) {
      batch.update(doc(db, 'publicInvoices', accessToken), {
        orderStatus: input.orderStatus,
        paymentStatus: input.paymentStatus,
        discount,
        deliveryCharges,
        grandTotal,
        invoicePdfUrl,
        updatedAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `orders/${cleanId}`);
    }
  },

  async removeAdminOrder(orderId: string, accessToken?: string): Promise<void> {
    const cleanId = orderId.trim();
    const batch = writeBatch(db);
    batch.delete(doc(db, 'orders', cleanId));
    batch.delete(doc(db, 'orderStatuses', cleanId));
    if (accessToken && TOKEN_REGEX.test(accessToken)) {
      batch.delete(doc(db, 'publicInvoices', accessToken));
    }

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `orders/${cleanId}`);
    }
  },
};
