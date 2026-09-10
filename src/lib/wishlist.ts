// localStorage-based wishlist helpers for the prototype

const WISHLIST_KEY = "rento_wishlist";

export function getWishlist(): string[] {
  if (typeof window === "undefined") return [];
  const stored = localStorage.getItem(WISHLIST_KEY);
  return stored ? JSON.parse(stored) : [];
}

export function addToWishlist(listingId: string): string[] {
  const current = getWishlist();
  if (!current.includes(listingId)) {
    current.push(listingId);
    localStorage.setItem(WISHLIST_KEY, JSON.stringify(current));
  }
  return current;
}

export function removeFromWishlist(listingId: string): string[] {
  const current = getWishlist().filter((id) => id !== listingId);
  localStorage.setItem(WISHLIST_KEY, JSON.stringify(current));
  return current;
}

export function isInWishlist(listingId: string): boolean {
  return getWishlist().includes(listingId);
}

export function toggleWishlist(listingId: string): boolean {
  if (isInWishlist(listingId)) {
    removeFromWishlist(listingId);
    return false;
  } else {
    addToWishlist(listingId);
    return true;
  }
}
