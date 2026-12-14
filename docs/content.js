// All the prose for the documentation. Edit here, then run: npm run docs

export const formDescription =
  'Private water tankers in Bengaluru often charge far more than the official price cap, and residents have no simple way to check a price or prove overcharging. Namma Neeru is a MERN web app where citizens book verified tankers that cannot quote above the cap for the distance. A 4-digit code confirms each delivery. If a citizen reports paying more than the agreed price, an overcharging case opens automatically for officials, who can fine or suspend the operator. It has secure login and four roles: citizen, tanker operator, official and admin.';

export const problem = [
  'When taps and borewells run dry, many Bengaluru homes depend on private water tankers. In March 2024 the Bengaluru Urban district administration capped tanker prices after complaints from residents: ₹600 for 6,000 litres, ₹700 for 8,000 litres and ₹1,000 for 12,000 litres within 5 km. News reports gave higher caps of ₹750, ₹850 and ₹1,200 for 5 to 10 km, and a fine of ₹5,000 for breaking the order.',
  'The cap did not hold. Within a week, The Hindu reported that 12,000 litre loads still cost over ₹2,000 and quoted residents saying enforcement was almost nil. In May 2025 the Deputy Chief Minister said some tankers were charging up to ₹3,000.',
  '**The root problem is missing evidence.** A resident with an empty sump cannot easily check the cap for their distance. They agree on a price by phone, pay in cash and have no record. Officials cannot act on a price nobody recorded.',
];

export const gap = [
  ['Calling a private tanker', 'Fast, and available in most areas', 'No price check, no record, no proof of overcharging'],
  ['Sanchari Cauvery (BWSSB, 2025)', "Books BWSSB's own tankers with tracking and a delivery code", 'Does not cover private operators or enforce their cap'],
  ['Complaint helplines', 'Accept complaints about any operator', 'The agreed price is one person’s word against another’s'],
];

export const solution =
  'Namma Neeru puts the price cap inside the booking itself, so evidence is created before any dispute starts.';
export const solutionPoints = [
  '**Before booking:** anyone can check the cap for a tanker size and distance, without an account.',
  '**While booking:** only verified operators can take jobs, and the server refuses any price above the cap.',
  '**At the door:** a 4-digit code held by the citizen proves the delivery happened.',
  '**After paying:** the citizen enters what they paid. If it is more than agreed, a case opens automatically with the exact excess.',
  '**For officials:** every case arrives with the price, cap, distance and timeline. They can uphold it, set a penalty and suspend the operator.',
];
export const sources = [
  '[Deccan Herald: Government caps water tanker prices in the city (March 2024)](https://deccanherald.com/india/karnataka/bengaluru/bengaluru-water-crisis-government-caps-water-tanker-prices-in-the-city-2926362)',
  '[The News Minute: Fixed rates introduced for water tankers (March 2024)](https://www.thenewsminute.com/karnataka/bengaluru-district-administration-introduces-fixed-rates-for-water-tankers)',
  '[The Hindu: Despite price cap, water costs over ₹2,000 (14 March 2024)](https://www.pressreader.com/india/the-hindu-international-9BN2/20240314/281676849885283)',
  '[Deccan Herald: Sanchari Cauvery flagged off (May 2025)](https://www.deccanherald.com/india/karnataka/bengaluru/d-k-shivakumar-flags-off-sanchari-cauvery-to-bust-water-tanker-mafia-3533879)',
  'Reports disagree on whether the caps include GST, and rates may have changed since 2024.',
];

export const roles = [
  ['Citizen', 'Check prices, book, cancel, share the delivery code, report payment, rate, complain', 'See other people’s bookings'],
  ['Operator', 'See nearby jobs, quote within the cap, deliver, respond to complaints', 'Work before being verified, or see a customer’s address before accepting'],
  ['Official', 'Verify and suspend operators, decide complaints, change price caps, view demand', 'Manage user accounts'],
  ['Admin', 'Create officials and admins, deactivate accounts, read the audit log, view operators', 'Decide complaints or change price caps'],
];

export const requirements = [
  ['F1', 'Anyone can check the price cap for a tanker size and distance', 'E1, R7'],
  ['F2', 'Citizens and operators can register. Only an admin can create officials and admins', 'A1, A3, R4'],
  ['F3', 'Citizens can book a tanker up to 14 days ahead, with three active bookings at most', 'B1, B2'],
  ['F4', 'Verified operators see only jobs they can serve, with urgent ones first', 'B3, R3'],
  ['F5', 'The system refuses a quote above the cap for that distance', 'B5, B6, E3'],
  ['F6', 'A job goes to exactly one operator', 'B9'],
  ['F7', 'A delivery counts only when the citizen’s code is entered', 'B10, B11, E4'],
  ['F8', 'Paying more than agreed opens a case automatically', 'C1, C2, E5'],
  ['F9', 'Officials decide cases, set penalties and suspend operators', 'C5, C6, E7'],
  ['F10', 'A suspended operator’s unfinished jobs return to other operators', 'C6'],
  ['F11', 'Official and admin decisions are recorded in an audit log', 'R4, E9'],
];
export const nonFunctional = [
  '**Security:** hashed passwords, protected sessions, and a role check on the server for every request.',
  '**Privacy:** contact details are shared only while a job is active. Operators never see who complained.',
  '**Usability:** every page works on a 360 px wide phone.',
  '**Accessibility:** labelled fields, visible keyboard focus, and no meaning carried by colour alone.',
  '**Cost:** runs on the free plans of Render and MongoDB Atlas.',
];

export const architecture =
  'The app is one Node.js service. Express serves both the API and the built React app, so the browser talks to a single address. This lets the session cookie use its strictest setting and leaves only one thing to deploy.';
export const states =
  'Every change of state is a single database update that also checks the current state. If two operators accept at the same moment, the database lets exactly one succeed.';
export const dataModel =
  'Six collections. A booking stores a copy of the cap and the agreed price, so later cap changes never alter a past deal.';
export const decisions = [
  ['Copy the cap onto the booking when it is accepted', 'The record stays valid as evidence even if the caps change the next day'],
  ['Keep the session in an HttpOnly cookie, not in localStorage', 'Page scripts cannot read it, so a script injection cannot steal it'],
  ['Read the user from the database on every request', 'Deactivating an account works immediately, not when the token expires'],
  ['Separate officials from admins', 'The person who creates accounts cannot also decide cases or change prices'],
  ['Estimate distance between locality centres, multiplied by 1.3 for roads', 'Needs no paid map service. The estimate is shown to both sides'],
  ['Store the delivery date as a plain calendar day', 'A server in another time zone cannot shift it by a day'],
];

export const api = [
  ['POST /auth/register, /auth/login, /auth/logout', 'Everyone', 'Accounts and sessions'],
  ['GET /auth/me, POST /auth/password', 'Signed in', 'Current user, change password'],
  ['GET /prices, /prices/check', 'Everyone', 'Price caps and price check'],
  ['PUT /prices/:id', 'Official', 'Change a cap'],
  ['GET /bookings, /bookings/:id', 'Signed in', 'Bookings this user may see'],
  ['POST /bookings', 'Citizen', 'Book a tanker'],
  ['POST /bookings/:id/cancel, /otp, /payment', 'Citizen', 'Cancel, new code, report payment'],
  ['GET /bookings/open', 'Verified operator', 'Jobs within reach'],
  ['POST /bookings/:id/accept, /dispatch, /deliver', 'Verified operator', 'Move a job forward'],
  ['POST /bookings/:id/release', 'Operator', 'Give up an accepted job'],
  ['GET /complaints', 'Signed in', 'Complaints this user may see'],
  ['POST /complaints', 'Citizen', 'Report a problem'],
  ['POST /complaints/:id/response', 'Operator', 'Respond once'],
  ['PATCH /complaints/:id', 'Official', 'Investigate or decide'],
  ['GET /operators', 'Official, admin', 'List operators'],
  ['PATCH /operators/:id', 'Official', 'Verify, reject or suspend'],
  ['GET /insights', 'Official, admin', 'Dashboard figures'],
  ['GET, POST /admin/users, PATCH /admin/users/:id', 'Admin', 'Manage accounts'],
  ['GET /admin/audit', 'Admin', 'Audit log'],
  ['GET /health', 'Everyone', 'Used by the host to check the service'],
];

export const security = [
  ['Stolen passwords', 'Stored as bcrypt hashes (cost 12). At least 10 characters with a letter and a number'],
  ['Password guessing', '20 tries per address in 15 minutes. The same error for a wrong email or password'],
  ['Stolen or forged sessions', 'Signed tokens in HttpOnly, Secure, SameSite=Strict cookies that expire after 12 hours'],
  ['Using another role’s features', 'Role checked on the server for every route. Test R1 covers 16 endpoints with 5 kinds of visitor'],
  ['Reading other people’s data', 'Queries are limited to the signed-in user, so other bookings look as if they do not exist'],
  ['Injection', 'Zod turns every input into plain, checked values. React escapes output. Helmet sets a content security policy'],
  ['Guessing the delivery code', 'Five tries, counted in the database before checking, so parallel guesses cannot pass the limit'],
  ['Leaked secrets', 'Kept in environment variables. The server refuses to start in production without them'],
];

export const process =
  'The project is planned as four sprints. Each begins with planning, where the team picks tasks from the backlog, and ends with a review of working software and a short retrospective. The Scrum Master keeps the board and the worklog up to date. A task is done when its code is merged, its tests pass and another member has reviewed it.';
export const sprints = [
  ['1', 'Understand the problem and design the solution', 'FILL IN', 'Requirements, data model, API list and project skeleton'],
  ['2', 'Accounts, roles and bookings', 'FILL IN', 'A citizen can book, and a verified operator can accept within the cap'],
  ['3', 'Delivery, payments and enforcement', 'FILL IN', 'Delivery codes, automatic cases, official decisions, admin tools'],
  ['4', 'Test, deploy and document', 'FILL IN', 'All tests pass, public link is live, documentation and demo are ready'],
];
export const backlog = [
  ['1', 'Set up the task board, schedule and repository', 'Scrum Master'],
  ['1', 'Research the problem, existing services and price order', 'Pre-Development Lead'],
  ['1', 'Write requirements, draw the architecture and data model', 'Pre-Development Lead'],
  ['1', 'Create the React and Express skeletons', 'Front-End and Back-End Developers'],
  ['2', 'Registration, login, sessions and role checks', 'Back-End Developer'],
  ['2', 'Price cap and distance service, booking and accept APIs', 'Back-End Developer'],
  ['2', 'Home page with price check, registration, booking pages', 'Front-End Developer'],
  ['2', 'API tests for accounts, roles and pricing', 'Tester/Deployer'],
  ['3', 'Delivery code, payment, complaint and suspension APIs', 'Back-End Developer'],
  ['3', 'Operator, official and admin pages', 'Front-End Developer'],
  ['3', 'API tests for delivery, races and complaints', 'Tester/Deployer'],
  ['3', 'Check the product against the requirements', 'Pre-Development Lead'],
  ['4', 'Browser tests, phone layout and accessibility checks', 'Tester/Deployer'],
  ['4', 'Deploy to Render with MongoDB Atlas', 'Tester/Deployer'],
  ['4', 'Fix defects found in testing', 'Front-End and Back-End Developers'],
  ['4', 'Documentation, worklog and demo', 'Scrum Master'],
];
export const board =
  'Use a GitHub Projects board linked to the repository, with four columns: To do, In progress, In review and Done. Board link: FILL IN';
export const worklogNote =
  'One row per member per working day, with a link to the commit or document as proof. Each member fills in their own rows.';
export const worklog = [
  ['14 Dec 2026', 'FILL IN', 'First complete version of the app, tests and this document, built with the AI coding assistant Claude Code', 'FILL IN'],
];

export const testing = [
  '**API tests** (Vitest and Supertest) send real requests to the server with a real MongoDB in memory. Each test starts with an empty database.',
  '**Browser tests** (Playwright) follow one booking through all four roles in a real browser, and check every page on a 360 px wide screen.',
  '**Testing the tests:** we removed the price cap check, the one-operator rule and the code limit on purpose. Exactly the three tests for those rules failed (B5, B9, B11), and the code was then restored.',
  '**Production check:** we installed the app the way a host does, without development packages. It started, signed in and sent secure cookies.',
  'Run them yourself with **npm test** and **npm run test:e2e**.',
];
export const defects = [
  ['In newer versions of Chrome, the app went blank when moving between pages', 'E2', 'The scroll-to-top code returned a value that React tried to run. It no longer returns anything'],
  ['The overview said “1 operators to check”', 'Visual check', 'Singular and plural wording'],
  ['Labels called the 2024 cap “legal”, which may be out of date', 'Review', 'Changed to “price cap”, with a note to confirm current rates'],
];
export const notTested = [
  'Heavy load with many users at once.',
  'Safari and Firefox.',
  'Use by real residents, operators or officials.',
];

export const accounts = [
  ['Citizen', 'citizen@demo.neeru.in'],
  ['Operator, 6,000 L in HSR Layout', 'operator@demo.neeru.in'],
  ['Operator, 12,000 L in Whitefield', 'operator2@demo.neeru.in'],
  ['Operator waiting to be verified', 'operator4@demo.neeru.in'],
  ['Official', 'official@demo.neeru.in'],
  ['Admin', 'admin@demo.neeru.in'],
];
export const guide = [
  ['Check a price (no account needed)', ['Open the home page and choose a tanker size.', 'Choose where the tanker fills up and where you live.', 'Enter what you were charged to see if it is over the cap.'], [['01-home', 'Figure 4. Price check on the home page']]],
  ['Citizen: book a tanker', ['Sign in and choose **Book a tanker**.', 'Pick a size, locality, date and address. Tick **This is urgent** if it is.', 'When the tanker has filled your tank, tell the driver your delivery code.', 'Enter what you paid and rate the operator.'], [['02-new-booking', 'Figure 5. Booking form'], ['05-delivery-code', 'Figure 6. Delivery code and progress'], ['07-automatic-case', 'Figure 7. A case opened automatically after overcharging']]],
  ['Operator: deliver water', ['Register with **I run a tanker** and wait for an official to verify you.', 'Open **Open jobs**, choose a job and enter a price up to the cap.', 'Choose **Start delivery** when you leave.', 'Enter the customer’s code at the door.'], [['03-open-jobs', 'Figure 8. Open jobs within 10 km'], ['04-take-job', 'Figure 9. Quoting within the cap']]],
  ['Official: enforce the cap', ['**Overview** shows what needs attention and where water is needed.', 'In **Complaints**, choose **Decide** to uphold or reject a case.', 'In **Operators**, verify new operators or suspend one.', 'In **Price caps**, change the caps for future jobs.'], [['08-overview', 'Figure 10. Overview for officials'], ['10-decision', 'Figure 11. Deciding a case'], ['11-operators', 'Figure 12. Checking operators']]],
  ['Admin: manage access', ['In **Users**, add an official or admin, or deactivate an account.', 'In **Audit log**, see who decided what and when.'], [['14-audit-log', 'Figure 13. Audit log'], ['16-mobile-booking', 'Figure 14. A booking on a phone']]],
];

export const deployment =
  'The app runs as one free web service on Render, with its database on the free plan of MongoDB Atlas. The file render.yaml in the repository holds the settings.';
export const deploySteps = [
  'In MongoDB Atlas, create a free cluster, a database user, and network access from anywhere (0.0.0.0/0), because Render’s free plan has no fixed address.',
  'Copy the connection string and put the database name **namma-neeru** before the question mark.',
  'Push the code to GitHub.',
  'In Render, choose **New**, then **Blueprint**, and select the repository.',
  'Enter MONGODB_URI (the connection string) and SEED_PASSWORD (a new password for the demo accounts).',
  'Wait for the build, then open the link. Price caps and demo accounts are created on the first start.',
];
export const localSteps = [
  'Install Node.js 22 or newer.',
  'Run **npm install**, then copy .env.example to .env.',
  'Run **npm run dev** and open http://localhost:5173. Without a database address, the app uses a temporary one in memory.',
];

export const limits = [
  'Distances are estimates between locality centres, so homes near a band edge may fall in the wrong band.',
  'The app records payments as the citizen reports them. It does not move money or collect penalties.',
  'Permits are checked by a person. There is no link to a government database.',
  'There is no password reset by email yet. Signed-in users can change their password.',
  'On Render’s free plan, the site sleeps when idle, so the first visit can take about a minute.',
];
export const next = [
  'Kannada for the whole interface.',
  'SMS alerts when a tanker accepts or sets off.',
  'Exact distance from a map pin.',
  'Photo evidence and water quality readings on complaints.',
];
