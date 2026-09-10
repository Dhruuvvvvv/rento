// Types matching the Prisma schema, used throughout the app

export type UserRole = "RENTER" | "OWNER" | "ADMIN";
export type VerificationStatus = "UNVERIFIED" | "PENDING" | "VERIFIED";
export type ListingCondition = "NEW" | "LIKE_NEW" | "GOOD" | "FAIR";
export type BookingStatus = "PENDING" | "CONFIRMED" | "ACTIVE" | "COMPLETED" | "CANCELLED";
export type PaymentStatus = "PENDING" | "COMPLETED" | "FAILED" | "REFUNDED";
export type ItemRequestStatus = "OPEN" | "FULFILLED" | "CLOSED";

export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: UserRole;
  rating: number;
  totalReviews: number;
  verificationStatus: VerificationStatus;
  avatarUrl?: string;
  createdAt: string;
}

export interface Listing {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  category: string;
  condition: ListingCondition;
  pricePerDay: number;
  securityDeposit: number;
  latitude: number;
  longitude: number;
  location: string;
  images: string[];
  isAvailable: boolean;
  totalBookings: number;
  rating: number;
  totalReviews: number;
  createdAt: string;
  owner?: User;
  distance?: number;
}

export interface Booking {
  id: string;
  listingId: string;
  renterId: string;
  startDate: string;
  endDate: string;
  rentalAmount: number;
  depositAmount: number;
  totalAmount: number;
  status: BookingStatus;
  createdAt: string;
  listing?: Listing;
  renter?: User;
}

export interface Payment {
  id: string;
  bookingId: string;
  amount: number;
  status: PaymentStatus;
  paymentProvider?: string;
  transactionId?: string;
  createdAt: string;
}

export interface Review {
  id: string;
  bookingId: string;
  listingId: string;
  reviewerId: string;
  rating: number;
  comment: string;
  createdAt: string;
  reviewer?: User;
}

export interface WishlistItem {
  id: string;
  userId: string;
  listingId: string;
  createdAt: string;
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
}
