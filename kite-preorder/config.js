// ============================================================
//  SITE SETTINGS: edit this file to change prices, dates, etc.
// ============================================================
window.KITE_CONFIG = {
  businessName: "Fremont Kites",
  tagline: "Pre-order your kite packs for January pickup",

  // Paste your Google Apps Script Web App URL here (see README.md).
  // Leave it empty to run in DEMO mode: orders are not saved anywhere.
  orderEndpoint: "",

  // Packages. Set price to a number (e.g. 25) to show prices,
  // or null to hide prices ("price confirmed by email").
  packages: [
    { id: "pack5",  label: "5-Kite Pack",  kites: 5,  price: null },
    { id: "pack10", label: "10-Kite Pack", kites: 10, price: null },
  ],
  maxPerPackage: 20,

  pickup: {
    location: "Fremont Main Library parking lot",
    address: "2400 Stevenson Blvd, Fremont, CA 94538",
    mapsUrl: "https://maps.google.com/?q=Fremont+Main+Library+2400+Stevenson+Blvd+Fremont+CA",
    note: "We'll confirm the exact pickup time by email before your pickup date.",
    // value = sent with the order; label = shown to the customer
    dates: [
      { value: "2027-01-09", label: "Saturday, January 9" },
      { value: "2027-01-10", label: "Sunday, January 10" },
      { value: "2027-01-16", label: "Saturday, January 16" },
    ],
  },

  paymentMethods: ["Cash", "Zelle", "Venmo"],
};
