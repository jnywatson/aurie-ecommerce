export type UserRole = 'SUPER_ADMIN' | 'ADMIN' | 'MANAGER' | 'CUSTOMER';

export type OrderStatus =
  | 'NEW'
  | 'CONFIRMED'
  | 'PREPARING'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'CANCELLED';

export type PaymentMethod =
  | 'MTN_MOMO'
  | 'MOOV_MONEY'
  | 'CELTIIS_CASH'
  | 'CASH_ON_DELIVERY';

export type PaymentStatus =
  | 'PENDING'
  | 'PROCESSING'
  | 'PAID'
  | 'FAILED'
  | 'REFUNDED'
  | 'CANCELLED';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  phone?: string | null;
  role: UserRole;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  imageUrl?: string | null;
  displayOrder: number;
  isActive: boolean;
  _count?: { products: number };
}

export interface ProductVariant {
  id: string;
  productId: string;
  label: string;
  volumeMl: number;
  sku: string;
  priceFcfa: number;
  compareAtPriceFcfa?: number | null;
  stock: number;
  reservedStock: number;
  availableStock?: number;
  lowStockThreshold: number;
  isActive: boolean;
  isDefault: boolean;
}

export interface Review {
  id: string;
  productId?: string | null;
  authorName: string;
  authorCity?: string | null;
  rating: number;
  comment: string;
  isApproved: boolean;
  isFeatured: boolean;
  isDemo: boolean;
  createdAt: string;
  product?: { id: string; name: string; slug?: string } | null;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  shortDescription: string;
  description: string;
  benefits: string[];
  usageTips?: string | null;
  ingredients?: string | null;
  categoryId: string;
  category: { id: string; name: string; slug: string };
  images: string[];
  priceFcfa: number;
  compareAtPriceFcfa?: number | null;
  volume: string;
  sku: string;
  stock: number;
  reservedStock: number;
  availableStock?: number;
  lowStockThreshold: number;
  isActive: boolean;
  isFeatured: boolean;
  isDemo: boolean;
  seoTitle?: string | null;
  seoDescription?: string | null;
  averageRating?: number | null;
  reviewCount?: number;
  variants: ProductVariant[];
  reviews?: Review[];
  createdAt: string;
}

export interface DeliveryZone {
  id: string;
  city: string;
  district: string;
  feeFcfa: number;
  estimatedDelay: string;
  isActive: boolean;
}

export interface StoreSettings {
  id: string;
  brandName: string;
  slogan: string;
  logoUrl?: string | null;
  contactEmail: string;
  contactPhone: string;
  whatsappNumber: string;
  address: string;
  city: string;
  country: string;
  instagramUrl?: string | null;
  facebookUrl?: string | null;
  tiktokUrl?: string | null;
  freeShippingThresholdFcfa: number;
  defaultDeliveryFeeFcfa: number;
  companyLegalName: string;
  companyIfu: string;
  companyRccm: string;
  invoiceFooterNote: string;
  enabledPaymentMethods: Record<PaymentMethod, boolean>;
  activePaymentProvider: string;
  announcementBar?: string | null;
  isDemoBannerVisible: boolean;
}

export interface CartItem {
  productId: string;
  variantId?: string | null;
  slug: string;
  name: string;
  variantLabel: string;
  unitPriceFcfa: number;
  quantity: number;
  imageUrl: string;
  maxStock: number;
}

export interface OrderItem {
  id: string;
  productId: string;
  variantId?: string | null;
  productName: string;
  variantLabel: string;
  unitPriceFcfa: number;
  quantity: number;
  totalFcfa: number;
  imageUrl?: string | null;
}

export interface PaymentTransaction {
  id: string;
  provider: string;
  paymentMethod: PaymentMethod;
  providerReference?: string | null;
  amountFcfa: number;
  status: PaymentStatus;
  verifiedServerSide: boolean;
  verifiedAt?: string | null;
  failureReason?: string | null;
  createdAt: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string | null;
  deliveryAddress: string;
  city: string;
  district: string;
  deliveryInstructions?: string | null;
  subtotalFcfa: number;
  discountFcfa: number;
  deliveryFeeFcfa: number;
  totalFcfa: number;
  promoCodeUsed?: string | null;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  stockStatus: string;
  channel: string;
  adminNotes?: string | null;
  createdAt: string;
  items: OrderItem[];
  payments?: PaymentTransaction[];
  statusHistory?: Array<{
    id: string;
    fromStatus?: OrderStatus | null;
    toStatus: OrderStatus;
    note?: string | null;
    createdAt: string;
  }>;
}
