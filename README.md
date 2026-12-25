# Tend — local service bookings

Tend is a multi-provider appointment marketplace for independent barbers, beauty salons, nail technicians and related personal-care providers. Customers browse services by category, location, price and opening day; view provider pages; see the exact available times; and book, reschedule or cancel from their account. Providers create a public business page, publish priced/duration-based services, upload images, set opening hours and manage appointments in their workspace.

## Local development

Use the initialized Manus Webdev Local First project so its server, database, OAuth and storage environment is available. Install dependencies with the project lockfile and run:

```bash
npm install
npm run db:migrate
npm run dev
```

The website's preview port is configured per Webdev Session. Do not hardcode that temporary port into `package.json` or production configuration.

Required managed values are supplied server-side by the Webdev runtime. Keep `DATABASE_URL`, Manus OAuth/JWT credentials and object-storage credentials out of browser code, source control and logs. Provider images are limited to JPEG, PNG or WebP, validated by file signature, capped at 8 MB and stored using the project's `/manus-storage/` path convention.

## Data and authentication

`npm run db:migrate` runs the versioned, additive MySQL migration and seeds the initial categories. It does not drop application data. The managed database is shared by development, testing and production, so apply schema changes deliberately. Booking/account requests use server-side ownership checks; customers and providers can both have roles on the same account. Booking notices are persisted privately for the customer and provider in Tend's own notification table.

Provider listings and portfolio images become public only through the provider page and service/media records. Default provider timezone is `Africa/Johannesburg`; service prices are shown in South African rand (ZAR). Providers can change their timezone in their workspace.

## Checks

```bash
npm run lint
npx tsc --noEmit
npm run build
```

Manus OAuth is used for account creation and sign-in; local development does not create fake accounts. A live OAuth sign-in requires an interactive browser session.


## Provider performance and visual review

Open `/dashboard-preview` for a read-only visual sample of the provider analytics dashboard. It uses fictional sample figures and customer labels only; it never inserts these records into the managed database or exposes real provider appointments. After signing in, each provider's private workspace shows completed-service price estimates, monthly booking activity, a 7-day completed-value trend, popular services and the next week's schedule, all scoped to that provider. Tend does not currently process or reconcile payments, fees or payouts, so the dashboard figures are not payment receipts or payout balances.
