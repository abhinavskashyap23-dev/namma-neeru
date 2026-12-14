export const rupees = (n) => `₹${Number(n).toLocaleString('en-IN')}`;
export const litres = (n) => `${Number(n).toLocaleString('en-IN')} L`;

/** YYYY-MM-DD, shown as a plain calendar day. */
export const day = (s) =>
  new Date(`${s}T00:00:00Z`).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });

export const moment = (iso) =>
  new Date(iso).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  });

export const istDay = (offset = 0) =>
  new Date(Date.now() + 5.5 * 3600000 + offset * 86400000).toISOString().slice(0, 10);

export const STATUS = {
  requested: 'Finding a tanker',
  accepted: 'Accepted',
  on_the_way: 'On the way',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  open: 'Open',
  investigating: 'Investigating',
  resolved: 'Upheld',
  rejected: 'Rejected',
  pending: 'Awaiting check',
  verified: 'Verified',
  suspended: 'Suspended',
};

export const COMPLAINT_TYPES = {
  overcharging: 'Charged too much',
  no_show: 'Tanker never came',
  poor_quality: 'Dirty or unsafe water',
  short_volume: 'Less water than booked',
  other: 'Something else',
};
