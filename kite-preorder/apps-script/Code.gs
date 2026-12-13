/**
 * Kite Pre-Order backend: Google Apps Script (free).
 *
 * - Saves every order as a row in the Google Sheet this script is attached to
 * - Emails the customer a confirmation
 * - Alerts you by email and, if NTFY_TOPIC is set, by free phone push notification
 * - Adds a "Kite Orders" menu to the sheet for sending pickup-time emails
 *
 * Setup steps are in README.md.
 */

// ===================== SETTINGS =====================
const BUSINESS_NAME = 'Fremont Kites';
const OWNER_EMAIL   = '';   // where new-order alerts go; leave '' to use the sheet owner's email
const OWNER_EMAIL_ALERTS = true; // set false to save email quota (e.g. when using ntfy)
const NTFY_TOPIC    = '';   // optional free push alerts: pick a hard-to-guess topic, e.g. 'fremont-kites-8f3k2q'
const PICKUP_PLACE  = 'Fremont Main Library parking lot, 2400 Stevenson Blvd, Fremont, CA 94538';
const VALID_DATES   = ['2027-01-09', '2027-01-10', '2027-01-16'];
const VALID_PAY     = ['Cash', 'Zelle', 'Venmo'];
const MAX_PER_PACK  = 20;
const PRICE_5       = 20;   // $ per 5-kite pack (keep in sync with config.js)
const PRICE_10      = 35;   // $ per 10-kite pack
// ====================================================

const SHEET_NAME = 'Orders';
const HEADERS = [
  'Order ID', 'Submitted', 'Name', 'Phone', 'Email',
  '5-Kite Packs', '10-Kite Packs', 'Total Kites', 'Total Price',
  'Pickup Date', 'Payment', 'Notes', 'Status', 'Pickup Email Sent'
];

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const o = JSON.parse(e.postData.contents);

    if (o.website) return json({ ok: true, orderId: 'KT-00000' }); // spam bot

    const err = validate(o);
    if (err) return json({ ok: false, error: err });

    lock.waitLock(10000);
    const sheet = getSheet();
    const orderId = 'KT-' + String(1000 + sheet.getLastRow()); // KT-1001, KT-1002, ...
    sheet.appendRow([
      orderId, new Date(), o.name, "'" + o.phone, o.email,
      o.pack5, o.pack10, o.totalKites, o.totalPrice,
      o.pickupDate, o.payment, o.notes || '', 'New', ''
    ]);
    SpreadsheetApp.flush();
    lock.releaseLock();

    o.orderId = orderId;
    sendCustomerEmail(o);
    notifyOwner(o);
    return json({ ok: true, orderId: orderId });
  } catch (ex) {
    console.error(ex);
    return json({ ok: false, error: 'Server error' });
  }
}

function doGet() {
  return ContentService.createTextOutput('Kite order endpoint is running.');
}

function validate(o) {
  const n5 = Number(o.pack5), n10 = Number(o.pack10);
  if (!Number.isInteger(n5) || !Number.isInteger(n10) || n5 < 0 || n10 < 0 ||
      n5 > MAX_PER_PACK || n10 > MAX_PER_PACK) return 'Invalid package quantity';
  if (n5 * 5 + n10 * 10 < 5) return 'Minimum order is 5 kites';
  o.pack5 = n5; o.pack10 = n10; o.totalKites = n5 * 5 + n10 * 10;
  o.totalPrice = n5 * PRICE_5 + n10 * PRICE_10;
  if (!o.name || String(o.name).trim().length < 2) return 'Name required';
  if (String(o.phone || '').replace(/\D/g, '').length !== 10) return 'Valid phone required';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(o.email || '')) return 'Valid email required';
  if (VALID_DATES.indexOf(o.pickupDate) < 0) return 'Invalid pickup date';
  if (VALID_PAY.indexOf(o.payment) < 0) return 'Invalid payment method';
  o.name = String(o.name).trim().slice(0, 80);
  o.notes = String(o.notes || '').slice(0, 300);
  return null;
}

function getSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow(HEADERS);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
  }
  return sheet;
}

function prettyDate(iso) {
  const d = new Date(iso + 'T12:00:00');
  return Utilities.formatDate(d, 'America/Los_Angeles', 'EEEE, MMMM d, yyyy');
}

function packText(o) {
  return [o.pack5 ? o.pack5 + ' x 5-kite pack' : '', o.pack10 ? o.pack10 + ' x 10-kite pack' : '']
    .filter(String).join(', ');
}

function sendCustomerEmail(o) {
  const priceLine = 'Total due at pickup: $' + o.totalPrice + '\n';
  const body =
    'Hi ' + o.name + ',\n\n' +
    'Thanks for your kite pre-order! Here are your details:\n\n' +
    'Order number: ' + o.orderId + '\n' +
    'Packages: ' + packText(o) + '\n' +
    'Total kites: ' + o.totalKites + '\n' + priceLine +
    'Pickup date: ' + prettyDate(o.pickupDate) + '\n' +
    'Pickup place: ' + PICKUP_PLACE + '\n' +
    'Payment: ' + o.payment + ' at pickup\n\n' +
    "We'll email you the exact pickup time before your pickup date.\n" +
    'To change or cancel, just reply to this email.\n\n' +
    BUSINESS_NAME;
  MailApp.sendEmail({
    to: o.email,
    subject: BUSINESS_NAME + ': pre-order ' + o.orderId + ' confirmed',
    body: body,
    name: BUSINESS_NAME,
    replyTo: ownerEmail(),
  });
}

function ownerEmail() {
  return OWNER_EMAIL || Session.getEffectiveUser().getEmail();
}

function notifyOwner(o) {
  const summary = o.orderId + ': ' + o.name + ', ' + o.totalKites + ' kites (' + packText(o) + '), $' + o.totalPrice + ', ' +
    o.pickupDate + ', ' + o.payment + ', ' + o.phone;
  if (OWNER_EMAIL_ALERTS) try {
    MailApp.sendEmail(ownerEmail(), 'New kite order ' + summary, summary + '\n\nNotes: ' + (o.notes || '-'));
  } catch (ex) { console.error(ex); }

  if (NTFY_TOPIC) {
    try {
      UrlFetchApp.fetch('https://ntfy.sh/' + NTFY_TOPIC, {
        method: 'post',
        payload: summary,
        headers: { Title: 'New kite order', Tags: 'kite' },
        muteHttpExceptions: true,
      });
    } catch (ex) { console.error(ex); }
  }
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// ============ Sheet menu: pickup-time emails ============

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Kite Orders')
    .addItem('Send pickup-time email for a date…', 'sendPickupEmailsPrompt')
    .addToUi();
}

function sendPickupEmailsPrompt() {
  const ui = SpreadsheetApp.getUi();
  const d = ui.prompt('Pickup date', 'Which date? (' + VALID_DATES.join(', ') + ')', ui.ButtonSet.OK_CANCEL);
  if (d.getSelectedButton() !== ui.Button.OK) return;
  const date = d.getResponseText().trim();
  if (VALID_DATES.indexOf(date) < 0) { ui.alert('Unknown date: ' + date); return; }

  const t = ui.prompt('Pickup time', 'Time window for ' + date + ' (e.g. 10:00 AM - 12:00 PM)', ui.ButtonSet.OK_CANCEL);
  if (t.getSelectedButton() !== ui.Button.OK) return;
  const time = t.getResponseText().trim();

  const sheet = getSheet();
  const rows = sheet.getDataRange().getValues();
  const col = name => HEADERS.indexOf(name);
  let sent = 0;
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const rowDate = r[col('Pickup Date')] instanceof Date
      ? Utilities.formatDate(r[col('Pickup Date')], 'America/Los_Angeles', 'yyyy-MM-dd')
      : String(r[col('Pickup Date')]);
    if (rowDate !== date || r[col('Status')] === 'Cancelled' || r[col('Pickup Email Sent')]) continue;
    MailApp.sendEmail({
      to: r[col('Email')],
      subject: BUSINESS_NAME + ': pickup details for order ' + r[col('Order ID')],
      name: BUSINESS_NAME,
      replyTo: ownerEmail(),
      body:
        'Hi ' + r[col('Name')] + ',\n\n' +
        'Your kites are ready! Pickup details:\n\n' +
        'Date: ' + prettyDate(date) + '\n' +
        'Time: ' + time + '\n' +
        'Place: ' + PICKUP_PLACE + '\n' +
        'Order: ' + r[col('Order ID')] + ' (' + r[col('Total Kites')] + ' kites)\n' +
        'Amount due: $' + r[col('Total Price')] + ' by ' + r[col('Payment')] + '\n\n' +
        'See you there!\n' + BUSINESS_NAME,
    });
    sheet.getRange(i + 1, col('Pickup Email Sent') + 1).setValue(new Date());
    sent++;
  }
  ui.alert('Sent ' + sent + ' pickup email(s) for ' + date + '.');
}
