export const ROLES = ['citizen', 'operator', 'official', 'admin'];
export const CAPACITIES = [6000, 8000, 12000];
export const BANDS = ['0-5', '5-10'];
export const BOOKING_STATUSES = ['requested', 'accepted', 'on_the_way', 'delivered', 'cancelled'];
export const ACTIVE_STATUSES = ['requested', 'accepted', 'on_the_way'];
export const COMPLAINT_TYPES = ['overcharging', 'no_show', 'poor_quality', 'short_volume', 'other'];
export const COMPLAINT_STATUSES = ['open', 'investigating', 'resolved', 'rejected'];
export const MAX_ACTIVE_BOOKINGS = 3;
export const MAX_ACTIVE_JOBS = 3;
export const MAX_OTP_ATTEMPTS = 5;

// Bengaluru Urban district administration order, March 2024 (rupees).
// Officials can revise these from the Price caps page.
export const DEFAULT_CAPS = [
  { capacity: 6000, band: '0-5', amount: 600 },
  { capacity: 8000, band: '0-5', amount: 700 },
  { capacity: 12000, band: '0-5', amount: 1000 },
  { capacity: 6000, band: '5-10', amount: 750 },
  { capacity: 8000, band: '5-10', amount: 850 },
  { capacity: 12000, band: '5-10', amount: 1200 },
];
