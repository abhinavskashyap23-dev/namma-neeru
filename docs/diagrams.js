// The three design diagrams, drawn as SVG and saved as PNG for the document.
const INK = '#10272c', TEAL = '#0b4a56', MID = '#157a86', WASH = '#dcecea', GOLD = '#f5b81f', SOFT = '#47605f';

const box = (x, y, w, h, title, lines = [], fill = '#fff') => `
  <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="${fill}" stroke="${TEAL}" stroke-width="2"/>
  <text x="${x + w / 2}" y="${y + 28}" text-anchor="middle" font-weight="700" font-size="19" fill="${INK}">${title}</text>
  ${lines.map((l, i) => `<text x="${x + w / 2}" y="${y + 53 + i * 22}" text-anchor="middle" font-size="15.5" fill="${SOFT}">${l}</text>`).join('')}`;
const arrow = (d, label = '', lx = 0, ly = 0, anchor = 'middle') => `
  <path d="${d}" fill="none" stroke="${MID}" stroke-width="2.5" marker-end="url(#a)"/>
  <text x="${lx}" y="${ly}" text-anchor="${anchor}" font-size="15.5" fill="${INK}">${label}</text>`;
const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="Arial, sans-serif">
  <defs><marker id="a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${MID}"/></marker></defs>
  <rect width="${w}" height="${h}" fill="#fff"/>${body}</svg>`;

const architecture = svg(1100, 430,
  box(20, 130, 220, 150, 'Browser', ['React single-page app', 'Pages for 4 roles', 'HttpOnly session cookie'], WASH) +
  arrow('M240 190H370', 'HTTPS', 305, 178) + arrow('M370 225H240', 'JSON', 305, 247) +
  `<rect x="372" y="20" width="430" height="390" rx="10" fill="none" stroke="${SOFT}" stroke-dasharray="7 6" stroke-width="2"/>
   <text x="587" y="48" text-anchor="middle" font-size="17" font-weight="700" fill="${SOFT}">Node.js + Express (one web service)</text>` +
  box(395, 65, 384, 84, 'Security layer', ['Helmet, rate limits, session check, role check']) +
  arrow('M587 149V172') +
  box(395, 174, 384, 84, 'Validation', ['Every body and query parsed with Zod']) +
  arrow('M587 258V281') +
  box(395, 283, 384, 106, 'Routes and services', ['Bookings, pricing, complaints, operators,', 'insights, admin, audit']) +
  arrow('M779 336H868', 'Mongoose', 824, 324) +
  box(870, 255, 210, 150, 'MongoDB', ['Atlas when deployed', 'In-memory for', 'development and tests'], '#fdf0cc'));

const states = svg(1100, 390,
  box(20, 140, 190, 70, 'Requested', ['Finding a tanker'], '#fdf0cc') +
  box(310, 140, 190, 70, 'Accepted', ['Price is fixed'], WASH) +
  box(600, 140, 190, 70, 'On the way', ['Code needed'], WASH) +
  box(890, 140, 190, 70, 'Delivered', ['Payment reported'], '#dff0e2') +
  box(310, 300, 190, 70, 'Cancelled', ['Final'], '#e6ebea') +
  arrow('M210 175H308', 'accept', 259, 163) +
  arrow('M500 175H598', 'dispatch', 549, 163) +
  arrow('M790 175H888', 'code', 839, 163) +
  arrow('M405 140C405 75 115 75 115 138', 'operator releases or is suspended', 285, 122) +
  arrow('M695 140C695 10 85 10 85 138', 'operator suspended', 390, 34) +
  arrow('M115 210C115 335 200 335 308 335', 'citizen cancels', 175, 285, 'start') +
  arrow('M405 210V298', 'citizen cancels', 415, 260, 'start') +
  arrow('M695 210C695 335 600 335 502 335', 'no-show upheld', 692, 300, 'start'));

const entity = (x, y, name, fields) => {
  const h = 44 + fields.length * 21;
  return `<rect x="${x}" y="${y}" width="230" height="${h}" rx="6" fill="#fff" stroke="${TEAL}" stroke-width="2"/>
  <path d="M${x} ${y + 32}h230V${y + 6}a6 6 0 0 0-6-6H${x + 6}a6 6 0 0 0-6 6z" fill="${TEAL}"/>
  <text x="${x + 12}" y="${y + 22}" font-size="17" font-weight="700" fill="#fff">${name}</text>
  ${fields.map((f, i) => `<text x="${x + 12}" y="${y + 53 + i * 21}" font-size="15" fill="${INK}">${f}</text>`).join('')}`;
};
const link = (d, a, ax, ay, b, bx, by) => `<path d="${d}" fill="none" stroke="${MID}" stroke-width="2.5"/>
  <text x="${ax}" y="${ay}" font-size="16" font-weight="700" fill="${INK}">${a}</text><text x="${bx}" y="${by}" font-size="16" font-weight="700" fill="${INK}">${b}</text>`;
const data = svg(1100, 600,
  link('M250 100H430', '1', 258, 92, '1', 414, 92) +
  link('M85 192V330', '1', 93, 212, 'n', 93, 322) +
  link('M600 237V330', '1', 608, 257, 'n', 608, 322) +
  link('M480 237V285H190V330', '1', 488, 257, 'n', 198, 322) +
  link('M250 430H430', '1', 258, 422, '0..1', 394, 422) +
  link('M250 170H340V380H428', '1', 258, 162, 'n', 412, 372) +
  link('M250 60H300V14H800V70H850', '1', 258, 52, 'n', 834, 62) +
  entity(20, 22, 'User', ['name', 'email (unique)', 'phone', 'passwordHash', 'role', 'active, tokenVersion']) +
  entity(430, 46, 'Operator', ['user', 'businessName, permit', 'vehicleNumber (unique)', 'capacity', 'baseLocality', 'status, statusReason', 'ratingTotal, ratingCount']) +
  entity(20, 330, 'Booking', ['code (unique)', 'citizen, operator', 'locality, address', 'capacity, neededOn', 'priority, status', 'capAmount, quotedAmount', 'otp, otpAttempts', 'amountPaid, rating', 'history[ ]']) +
  entity(430, 330, 'Complaint', ['booking (unique)', 'citizen, operator', 'type, description', 'excessAmount', 'status, resolution', 'operatorResponse', 'penalty, handledBy']) +
  entity(850, 46, 'AuditLog', ['actor', 'action', 'detail', 'createdAt']) +
  entity(850, 330, 'PriceCap', ['capacity', 'band', 'amount', '(unique per capacity', 'and band)']));

export const DIAGRAMS = {
  architecture: [architecture, 1100, 430],
  states: [states, 1100, 390],
  data: [data, 1100, 600],
};
