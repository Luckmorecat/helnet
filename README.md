# helnet

A personal web app for one Ukrainian sole proprietor (ФОП): single tax group 3, 5% plus the 1% military levy, not a VAT payer.

You enter each payment you receive with its date. The app takes the official National Bank of Ukraine (NBU) rate for that date, converts the amount to hryvnia and works out:

- the tax for each quarter, cumulative over the year, with 15% on income above the yearly limit;
- how much single tax, military levy and social contribution (ЄСВ) is still unpaid;
- the figures for the quarterly declaration, ready to copy;
- the deadlines, on a calendar page and as an `.ics` file for your own calendar.

It keeps every year, stores the figures you declared, and shows them beside the new ones if you correct a quarter later. It opens in Ukrainian and has an English version.

> **Check the tax rules yourself.** The rates, limits, ЄСВ amounts and deadlines are built in as they were known in December 2026. Laws change. Compare them with official sources (the State Tax Service, tax.gov.ua) before you pay or file. The yearly limit and the ЄСВ amount can be changed in the app's settings. The app does not file anything for you.

Not included: VAT, bank statement import, refunds, filing, and use by more than one person.

## Run it on your computer

You need [Node.js](https://nodejs.org) 22 or newer.

```sh
npm ci
cp .dev.vars.example .dev.vars
npm run db:local
npm run dev
```

Open the address it prints, usually <http://localhost:5173>. Data is stored in the `.wrangler` folder on your computer, separate from the deployed app.

`.dev.vars` switches off the sign-in check, and only for `localhost`. Git ignores the file and it is never deployed. Without it, every request is refused.

| Command | What it does |
| --- | --- |
| `npm test` | Runs all tests. They need no network. |
| `npm run typecheck` | Checks the types. |
| `npm run build` | Builds the app into `dist`. |
| `npm run deploy:check` | Builds and checks the deployment without sending anything. |

## Put it on the internet

The app runs on Cloudflare Workers with a D1 database. Both have a free plan that is far larger than one person needs. The app gets a free address such as `helnet.your-name.workers.dev`.

**Do these steps in order and do not enter real data before step 6.** Until sign-in is set up, the app refuses every request for data, so nothing is exposed in the meantime.

### 1. Create an account and sign in

Create a free account at [dash.cloudflare.com](https://dash.cloudflare.com), then connect your computer to it:

```sh
npx wrangler login
```

### 2. Create the database

```sh
npx wrangler d1 create helnet
```

The command prints a `database_id`. If it offers to change the configuration for you, answer no. Open `wrangler.jsonc` and put your ID in place of the `database_id` that is there. The ID is not a password and is useless without access to the Cloudflare account it belongs to.

In the same file, remove `routes` and set `workers_dev` to `true` to use the free `workers.dev` address. To use a domain that is in your Cloudflare account, put your own address in `routes` instead, and use it wherever the steps below say `workers.dev`.

Then create the tables:

```sh
npm run db:remote
```

Run this command again after every update of the app that adds a file to `migrations`, before you deploy.

### 3. Deploy

```sh
npm run deploy
```

The first time, Cloudflare may ask you to choose your `workers.dev` name. At the end it prints the app's address. Open it: the page should say that sign-in protection is not set up. That is correct for now.

### 4. Turn on Cloudflare Access

Access puts a sign-in page in front of the app. You type your email, Cloudflare sends you a one-time code, and only your address is let in.

Cloudflare sometimes renames things in its dashboard, so the labels below may differ slightly.

1. In the dashboard open **Zero Trust**. The first time, choose a team name and the **Free** plan. Cloudflare may ask for a payment card even for the free plan; we could not confirm whether it always does.
2. In Zero Trust open **Integrations → Identity providers**, choose **Add new identity provider** and then **One-time PIN**. New accounts do not always have it switched on.
3. Go back to the main dashboard and open **Workers & Pages → helnet**. Look for **Access**, or for **Settings → Domains & Routes**, and enable **Cloudflare Access** for the `workers.dev` address, for all traffic.
4. In the policy, choose **Allow** and add one rule: **Emails**, with your own email address. Remove any other rule, such as one that lets in everybody in the account.
5. In the application's login methods, leave only **One-time PIN**.
6. Note two values that Cloudflare shows for the application:
   - the **AUD tag** (Application Audience), a long string of letters and digits;
   - your **team domain**, such as `your-team.cloudflareaccess.com`.

### 5. Tell the app who the owner is

The app also checks every request itself: it verifies Cloudflare's signature and that the email is yours. Store the three values as secrets, so they stay out of the code. Each command asks you to paste the value:

```sh
npx wrangler secret put ACCESS_TEAM_DOMAIN   # your-team.cloudflareaccess.com
npx wrangler secret put ACCESS_AUD           # the AUD tag
npx wrangler secret put OWNER_EMAIL          # your email address
```

If any of them is missing or wrong, the app refuses everything.

### 6. Check it before you enter real data

1. Open the app's address in a private browser window. You must see the Cloudflare sign-in page, not the app.
2. Enter an email address that is not yours. No code should arrive, and you must not get in.
3. Check that data is refused without signing in. Use your own address:

   ```sh
   curl -i https://helnet.your-name.workers.dev/api/data
   ```

   The answer must be a redirect to `cloudflareaccess.com` or an error 401 or 403. If you see `{"payments":` in it, stop and check steps 4 and 5.
4. Sign in with your own email and the code. The app opens with an empty quarter.

Sometimes the page says that the session has ended. Reload it and sign in again.

## Publish updates automatically

Cloudflare can build and publish the app each time you push to `main`. In the dashboard open **Workers & Pages → helnet → Settings → Builds**, choose **Connect**, pick the repository and the `main` branch, and enter:

| Setting | Value |
| --- | --- |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |

Everything pushed to `main` then goes live, so run `npm test` first. The three sign-in secrets stay in place. The build does not change the database: when an update adds a file to `migrations`, run `npm run db:remote` before you push.

## First steps in the app

If you start in the middle of a year, open **Settings** and enter the opening total: the income and tax for the earlier quarters from your last declaration. Then add each payment from the next quarter on. Quarters inside the opening total count as already declared and paid.

If the NBU cannot be reached, the payment is saved without a rate and marked. The app asks again the next time you open it, or when you press the button in the notice.

When you have filed a declaration, mark the quarter as declared. This locks its payments and stores the figures. To correct it later, unlock it; the declared figures stay visible beside the new ones.

## Backup

In **Settings** choose **Download a backup**. You get one JSON file with all your data. Do this after each declaration, and keep the file somewhere safe: it contains your income.

**Restore from a file** replaces everything in the app with the file's content. The app checks the whole file first and asks you to confirm. If the file is damaged or the restore fails, your data stays as it was.

Cloudflare can also return the database to an earlier moment, up to 7 days back on the free plan:

```sh
npx wrangler d1 time-travel restore DB --timestamp=2027-01-15T10:00:00Z
```

## How it is built

- `src/shared`: money, tax, deadlines, validation and backup rules. The server and the page use the same code. Money is counted in whole kopecks.
- `src/worker`: the API (Hono) and the D1 storage. `migrations` holds the database tables.
- `src/ui`: the page (React). Texts are in `src/ui/locales`; a test keeps both languages complete.
- `test`: tests for all of the above. The API tests run in the same runtime as Cloudflare.

The browser, not the server, asks the NBU for rates. The rate is stored with the payment and does not change afterwards unless you change the payment's date or currency.
