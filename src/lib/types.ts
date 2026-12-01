// Comprehensive TypeScript interfaces matching prisma/schema.prisma for Rento 2.0

export type UserRole = "RENTER" | "OWNER" | "ADMIN";
export type VerificationStatus = "UNVERIFIED" | "PENDING" | "VERIFIED";
export type ListingCondition = "NEW" | "LIKE_NEW" | "GOOD" | "FAIR";
export type ListingStatus = "ACTIVE" | "PAUSED" | "PENDING_REVIEW" | "REJECTED";
export type CancellationPolicy = "FLEXIBLE" | "MODERATE" | "STRICT";
export type BookingStatus =
  | "PENDING"
  | "APPROVED"
  | "CONFIRMED"
  | "ACTIVE"
  | "COMPLETED"
  | "CANCELLED"
  | "REJECTED"
  | "DISPUTED";
export type DepositStatus =
  | "PENDING"
  | "HELD"
  | "REFUNDED"
  | "PARTIALLY_DEDUCTED"
  | "FORFEITED";
export type PaymentStatus =
  | "PENDING"
  | "COMPLETED"
  | "FAILED"
  | "REFUNDED"
  | "PARTIALLY_REFUNDED";
export type RefundStatus = "PENDING" | "PROCESSED" | "FAILED";
export type PayoutStatus = "PENDING" | "PROCESSING" | "PAID" | "FAILED";
export type ReportStatus = "OPEN" | "UNDER_REVIEW" | "RESOLVED" | "DISMISSED";
export type DisputeStatus = "OPEN" | "UNDER_REVIEW" | "RESOLVED" | "CLOSED";
export type ItemRequestStatus = "OPEN" | "FULFILLED" | "CLOSED";
export type BidStatus =
  | "PENDING"
  | "COUNTERED"
  | "ACCEPTED"
  | "REJECTED"
  | "OUTBID"
  | "WITHDRAWN"
  | "EXPIRED";
export type BidBadge = "Best Overall" | "Highest Bid" | "Top Rated Renter" | null;
export type BidNotificationType =
  | "BID_RECEIVED"
  | "BID_NUDGE_INCREASE"
  | "BID_ACCEPTED"
  | "BID_REJECTED"
  | "BID_OUTBID";

export interface Profile {
  id: string;
  userId: string;
  govIdType?: string | null;
  govIdLast4?: string | null;
  kycDocumentUrl?: string | null;
  bankAccountLast4?: string | null;
  upiId?: string | null;
  addressLine?: string | null;
  state?: string | null;
  pincode?: string | null;
  preferredCities?: string[];
  emailNotifications: boolean;
  smsNotifications: boolean;
  responseRate: number;
  responseTimeMinutes: number;
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  role: UserRole;
  rating: number;
  totalReviews: number;
  verificationStatus: VerificationStatus;
  emailVerified?: boolean;
  isSuspended?: boolean;
  avatarUrl?: string | null;
  bio?: string | null;
  city?: string | null;
  createdAt: string;
  profile?: Profile | null;
}

export interface AvailabilityBlock {
  id: string;
  listingId: string;
  bookingId?: string | null;
  startDate: string;
  endDate: string;
  reason: string;
}

export interface Listing {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  category: string;
  categorySlug?: string;
  condition: ListingCondition;
  status?: ListingStatus;
  cancellationPolicy?: CancellationPolicy;
  pricePerDay: number;
  basePrice?: number;
  allowBidding?: boolean;
  minBidDailyRate?: number | null;
  securityDeposit: number;
  deposit?: number;
  latitude: number;
  longitude: number;
  location: string;
  city?: string;
  images: string[];
  rentalRules?: string[];
  includedItems?: string[];
  minRentalDays?: number;
  maxRentalDays?: number;
  isAvailable: boolean;
  featured?: boolean;
  viewsCount?: number;
  totalBookings: number;
  rating: number;
  totalReviews: number;
  createdAt: string;
  owner?: User;
  distance?: number;
  availabilityBlocks?: AvailabilityBlock[];
  blockedDates?: { startDate: string; endDate: string; reason?: string }[];
}

export interface BookingItem {
  id: string;
  bookingId: string;
  listingId: string;
  name: string;
  quantity: number;
  pricePerDay: number;
  days: number;
  subtotal: number;
}

export interface Payment {
  id: string;
  bookingId: string;
  amount: number;
  currency?: string;
  status: PaymentStatus;
  paymentProvider?: string | null;
  method?: string | null;
  transactionId?: string | null;
  razorpayOrderId?: string | null;
  razorpayPaymentId?: string | null;
  createdAt: string;
}

export interface Refund {
  id: string;
  paymentId: string;
  bookingId: string;
  amount: number;
  reason: string;
  status: RefundStatus;
  razorpayRefundId?: string | null;
  processedAt?: string | null;
  createdAt: string;
}

export interface Booking {
  id: string;
  bookingCode?: string;
  listingId: string;
  renterId: string;
  ownerId?: string;
  startDate: string;
  endDate: string;
  daysCount?: number;
  totalDays?: number;
  subtotal?: number;
  discountAmount?: number;
  rentalAmount: number;
  serviceFee?: number;
  deposit?: number;
  depositAmount: number;
  totalAmount: number;
  bidId?: string | null;
  negotiatedDailyRate?: number | null;
  status: BookingStatus;
  paymentStatus?: string;
  depositStatus?: DepositStatus;
  notes?: string | null;
  renterNotes?: string | null;
  ownerNotes?: string | null;
  cancellationReason?: string | null;
  handoverAt?: string | null;
  returnedAt?: string | null;
  cancelledAt?: string | null;
  createdAt: string;
  listing?: Listing;
  renter?: User;
  payment?: Payment | null;
  refunds?: Refund[];
  review?: Review | null;
}

export interface Review {
  id: string;
  bookingId: string;
  listingId: string;
  reviewerId: string;
  userId?: string;
  userName?: string;
  rating: number;
  cleanlinessRating?: number;
  communicationRating?: number;
  valueRating?: number;
  comment: string;
  ownerReply?: string | null;
  isFlagged?: boolean;
  isApproved?: boolean;
  createdAt: string;
  reviewer?: User;
  listing?: Listing;
}

export interface WishlistItem {
  id: string;
  userId: string;
  listingId: string;
  createdAt: string;
}

export interface Notification {
  id: string;
  userId: string;
  title: string;
  message: string;
  body?: string;
  type: string;
  link?: string | null;
  listingId?: string | null;
  bidId?: string | null;
  targetRate?: number | null;
  isRead: boolean;
  read?: boolean;
  createdAt: string;
}

export interface BidScoreBreakdown {
  priceScore: number;
  ratingScore: number;
  trustScore: number;
  totalScore: number;
  badge: BidBadge;
}

export interface Bid {
  id: string;
  listingId: string;
  renterId: string;
  startDate: string;
  endDate: string;
  proposedDailyRate: number;
  eventualDailyRate?: number | null;
  ownerTargetRate?: number | null;
  renterNote?: string | null;
  ownerMessage?: string | null;
  status: BidStatus;
  compositeScore: number;
  scoreBreakdown?: BidScoreBreakdown;
  bookingId?: string | null;
  expiresAt?: string | null;
  createdAt: string;
  updatedAt: string;
  listing?: Listing;
  renter?: User & {
    completedRentals?: number;
    disputeCount?: number;
  };
  booking?: Booking | null;
}

export type NotificationItem = Notification;

export interface Message {
  id: string;
  senderId: string;
  senderName?: string;
  receiverId: string;
  receiverName?: string;
  listingId?: string | null;
  listingTitle?: string | null;
  bookingId?: string | null;
  content: string;
  body?: string;
  isRead: boolean;
  createdAt: string;
  sender?: User;
  receiver?: User;
  listing?: Listing;
}

export type MessageItem = Message;

export interface Report {
  id: string;
  reporterId: string;
  reporterName?: string;
  targetType?: string;
  targetId?: string;
  listingId?: string | null;
  targetUserId?: string | null;
  reason: string;
  details: string;
  status: ReportStatus;
  adminNotes?: string | null;
  resolvedAt?: string | null;
  createdAt: string;
  reporter?: User;
  listing?: Listing;
  targetUser?: User;
}

export type ReportItem = Report;

export interface Dispute {
  id: string;
  bookingId: string;
  initiatorId: string;
  reason: string;
  description: string;
  claimAmount: number;
  status: DisputeStatus;
  resolutionNotes?: string | null;
  resolvedAmount?: number | null;
  resolvedAt?: string | null;
  createdAt: string;
  booking?: Booking;
  initiator?: User;
}

export interface OwnerPayout {
  id: string;
  ownerId: string;
  bookingId: string;
  grossAmount: number;
  platformFee: number;
  netAmount: number;
  amount?: number;
  commissionFee?: number;
  netPayout?: number;
  payoutRef?: string;
  status: PayoutStatus;
  payoutMethod: string;
  referenceId?: string | null;
  paidAt?: string | null;
  createdAt: string;
  booking?: Booking;
}

export interface AdminActivityLog {
  id: string;
  adminId: string;
  action: string;
  targetType: string;
  targetId: string;
  details?: string | null;
  createdAt: string;
  admin?: User;
}

export interface ItemRequest {
  id: string;
  userId: string;
  title: string;
  category: string;
  location: string;
  startDate?: string;
  endDate?: string;
  status: ItemRequestStatus;
  createdAt: string;
}

export interface Category {
  name: string;
  slug: string;
  icon: string;
  count: number;
  description?: string;
  imageUrl?: string;
}

export interface LocationHub {
  name: string;
  city: string;
  state: string;
  latitude: number;
  longitude: number;
}
