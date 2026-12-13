# Kite Pre-Order Website

A mobile-friendly website for taking kite pre-orders. Customers pick up and pay in Fremont. Everything runs on free services.

- Packages: **5-kite pack ($20)** and **10-kite pack ($35)**. Customers can mix them in any quantity (minimum 5 kites).
- Fields we collect: **name, phone, email**, one **pickup date** (Jan 9, 10 or 16), and a **payment method** (Cash / Zelle / Venmo, paid at pickup). Notes are optional.
- Pickup: Fremont Main Library parking lot. No delivery and no online payment.
- Orders go into a **Google Sheet**, and the customer gets a **confirmation email**.
- You get an **email alert** for each new order, plus a free **phone push notification** if you turn it on.
- A **"Kite Orders" menu** in the sheet emails every customer for a date with the pickup time.

## Files

| File | What it is |
|---|---|
| `index.html`, `styles.css`, `app.js` | The website (plain HTML/CSS/JS, no build step) |
| `config.js` | **Edit this:** business name, prices, dates, location, order URL |
| `apps-script/Code.gs` | Free backend: paste into Google Apps Script |

## Setup (about 10 minutes)

### 1. Create the order sheet and backend
1. Go to [sheets.new](https://sheets.new) and name the sheet, e.g. "Kite Orders".
2. In the sheet, open **Extensions → Apps Script**.
3. Delete the starter code and paste in everything from `apps-script/Code.gs`.
4. Optional: change the settings at the top (`BUSINESS_NAME`, `OWNER_EMAIL`, `NTFY_TOPIC`).
5. Click **Deploy → New deployment**, then the gear icon → **Web app**:
   - Execute as: **Me**
   - Who has access: **Anyone**
6. Click **Deploy**, approve the permissions (Google warns because this is your own unverified script: choose *Advanced → Go to project*), and **copy the Web app URL**.

> If you edit `Code.gs` later, use **Deploy → Manage deployments → Edit → New version**. That keeps the same URL.

### 2. Connect the website
Open `config.js` and paste the URL:
```js
orderEndpoint: "https://script.google.com/macros/s/XXXX/exec",
```
While this is empty, the site runs in **demo mode**: it works, but nothing is saved.

### 3. Put the website online (free)
Pick one:
- **Netlify Drop**: go to https://app.netlify.com/drop and drag this folder in. That's it.
- **GitHub Pages**: push this folder to a **public** repo → Settings → Pages → Deploy from branch `main`, folder `/root`.
- **Cloudflare Pages**: connect the repo. No build command, output folder `/`.

### 4. Test it
Place a test order with your own email. You should see a new row in the sheet, a confirmation email and an alert email. Delete the test row afterwards.

## Day-to-day use
- **See orders:** open the Google Sheet. Use the `Status` column (e.g. `New`, `Picked up`, `Cancelled`) to keep track.
- **Send pickup times:** reload the sheet, then use **Kite Orders → Send pickup-time email for a date…**. Enter the date (e.g. `2027-01-09`) and the time window. The email goes to everyone with that date, except cancelled orders and anyone already sent one.
- **Change prices, dates or location:** edit `config.js`, and `PRICE_5` / `PRICE_10` / `VALID_DATES` / `PICKUP_PLACE` in `Code.gs`, so both stay the same.

## SMS / text alerts
There's **no reliable free way to send SMS to customers**:
- Carrier email-to-text gateways (`number@vtext.com` etc.) need the customer's carrier. AT&T shut its gateway down in 2025, and the others are unreliable.
- Twilio and similar services cost about 1¢ per text, and US business texting now requires A2P 10DLC registration (a one-time fee plus a monthly fee).

What this project does instead (free):
- **Customers** get an email confirmation.
- **You** get an alert email. You can also get **free instant push notifications** on your phone with [ntfy](https://ntfy.sh): install the ntfy app (iOS/Android), subscribe to a hard-to-guess topic name (e.g. `fremont-kites-8f3k2q`), and put that same name in `NTFY_TOPIC` in `Code.gs`.

If you later want real customer SMS, Twilio can be added to `notifyOwner`/`sendCustomerEmail`.

## Limits
Free Gmail accounts can send about **100 emails/day** through Apps Script (Workspace accounts: 1,500). Each order uses 2 emails, one confirmation and one alert to you. That's roughly 50 orders a day. If you need more, turn on ntfy push alerts and set `OWNER_EMAIL_ALERTS = false` in `Code.gs`. Each order then uses 1 email (about 100 orders a day).
