(function () {
  "use strict";
  const C = window.KITE_CONFIG;
  const $ = (id) => document.getElementById(id);
  const qty = Object.fromEntries(C.packages.map((p) => [p.id, 0]));
  const money = (n) => "$" + n.toFixed(2).replace(/\.00$/, "");
  const hasPrices = C.packages.every((p) => typeof p.price === "number");

  // ---------- Static text from config ----------
  $("biz-name").textContent = C.businessName;
  $("tagline").textContent = C.tagline;
  document.querySelectorAll(".js-biz").forEach((el) => (el.textContent = C.businessName));
  document.querySelectorAll(".js-location").forEach((el) => (el.textContent = C.pickup.location));
  $("maps-link").href = C.pickup.mapsUrl;
  $("pickup-note").textContent = C.pickup.note;
  $("year").textContent = new Date().getFullYear();
  if (!C.orderEndpoint) $("demo-banner").hidden = false;

  // ---------- Packages ----------
  const pkgWrap = $("packages");
  C.packages.forEach((p) => {
    const row = document.createElement("div");
    row.className = "pkg";
    row.id = "row-" + p.id;
    row.innerHTML = `
      <div>
        <div class="pkg-title"></div>
        <div class="pkg-sub"></div>
      </div>
      <div class="stepper">
        <button type="button" class="minus" aria-label="Remove one ${p.label}">−</button>
        <output aria-live="polite">0</output>
        <button type="button" class="plus" aria-label="Add one ${p.label}">+</button>
      </div>`;
    row.querySelector(".pkg-title").textContent = p.label;
    row.querySelector(".pkg-sub").textContent =
      p.kites + " kites" + (typeof p.price === "number" ? " · " + money(p.price) + " per pack" : "");
    row.querySelector(".minus").addEventListener("click", () => setQty(p.id, qty[p.id] - 1));
    row.querySelector(".plus").addEventListener("click", () => setQty(p.id, qty[p.id] + 1));
    pkgWrap.appendChild(row);
  });

  function setQty(id, n) {
    qty[id] = Math.max(0, Math.min(C.maxPerPackage, n));
    const row = $("row-" + id);
    row.querySelector("output").textContent = qty[id];
    row.querySelector(".minus").disabled = qty[id] === 0;
    row.querySelector(".plus").disabled = qty[id] === C.maxPerPackage;
    row.classList.toggle("active", qty[id] > 0);
    updateTotals();
    if (totals().kites >= 5) $("err-packages").hidden = true;
  }

  function totals() {
    let kites = 0, price = 0;
    C.packages.forEach((p) => {
      kites += qty[p.id] * p.kites;
      if (hasPrices) price += qty[p.id] * p.price;
    });
    return { kites, price };
  }

  function updateTotals() {
    const t = totals();
    $("total-kites").textContent = t.kites + " kite" + (t.kites === 1 ? "" : "s");
    $("total-price").textContent = hasPrices ? "Total " + money(t.price) : "";
  }

  // ---------- Radio choices ----------
  function buildChoices(wrapId, name, items) {
    const wrap = $(wrapId);
    items.forEach((it, i) => {
      const id = name + "-" + i;
      const div = document.createElement("div");
      div.className = "choice";
      div.innerHTML = `<input type="radio" name="${name}" id="${id}"><label for="${id}"></label>`;
      div.querySelector("input").value = it.value;
      const lab = div.querySelector("label");
      lab.textContent = it.label;
      if (it.sub) {
        const s = document.createElement("span");
        s.className = "sub";
        s.textContent = it.sub;
        lab.appendChild(s);
      }
      div.querySelector("input").addEventListener("change", () => ($("err-" + (name === "pickupDate" ? "date" : "payment")).hidden = true));
      wrap.appendChild(div);
    });
  }
  buildChoices("dates", "pickupDate", C.pickup.dates.map((d) => ({ value: d.value, label: d.label, sub: C.pickup.location })));
  buildChoices("payments", "payment", C.paymentMethods.map((m) => ({ value: m, label: m })));

  // ---------- Phone formatting ----------
  const phone = $("phone");
  phone.addEventListener("input", () => {
    let d = phone.value.replace(/\D/g, "");
    if (d.length === 11 && d[0] === "1") d = d.slice(1);
    d = d.slice(0, 10);
    phone.value =
      d.length > 6 ? `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` :
      d.length > 3 ? `(${d.slice(0, 3)}) ${d.slice(3)}` : d;
  });

  // ---------- Validation ----------
  function check(ok, errId, input) {
    $(errId).hidden = ok;
    if (input) input.classList.toggle("invalid", !ok);
    return ok;
  }
  function validate() {
    const f = $("order");
    const results = [
      check(totals().kites >= 5, "err-packages"),
      check(!!f.querySelector("input[name=pickupDate]:checked"), "err-date"),
      check(!!f.querySelector("input[name=payment]:checked"), "err-payment"),
      check($("name").value.trim().length >= 2, "err-name", $("name")),
      check(phone.value.replace(/\D/g, "").length === 10, "err-phone", phone),
      check(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test($("email").value.trim()), "err-email", $("email")),
    ];
    const firstBad = document.querySelector(".error:not([hidden])");
    if (firstBad) firstBad.closest("fieldset")?.scrollIntoView({ behavior: "smooth", block: "start" });
    return results.every(Boolean);
  }
  ["name", "phone", "email"].forEach((id) =>
    $(id).addEventListener("input", () => {
      $(id).classList.remove("invalid");
      $("err-" + id).hidden = true;
    })
  );

  // ---------- Submit ----------
  function makeOrderId() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let s = "";
    for (let i = 0; i < 5; i++) s += chars[Math.floor(Math.random() * chars.length)];
    return "KT-" + s;
  }

  $("order").addEventListener("submit", async (e) => {
    e.preventDefault();
    $("err-submit").hidden = true;
    if (!validate()) return;

    const f = e.target;
    const dateVal = f.querySelector("input[name=pickupDate]:checked").value;
    const t = totals();
    const order = {
      orderId: makeOrderId(),
      name: $("name").value.trim(),
      phone: phone.value,
      email: $("email").value.trim(),
      pack5: qty.pack5 || 0,
      pack10: qty.pack10 || 0,
      totalKites: t.kites,
      totalPrice: hasPrices ? t.price : "",
      pickupDate: dateVal,
      pickupDateLabel: C.pickup.dates.find((d) => d.value === dateVal).label,
      pickupLocation: C.pickup.location + " (" + C.pickup.address + ")",
      payment: f.querySelector("input[name=payment]:checked").value,
      notes: $("notes").value.trim(),
      website: $("website").value, // honeypot
    };

    const btn = $("submit-btn");
    btn.disabled = true;
    btn.textContent = "Sending…";
    try {
      if (C.orderEndpoint) {
        // text/plain avoids a CORS preflight, which Apps Script can't answer
        const res = await fetch(C.orderEndpoint, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify(order),
        });
        const data = await res.json();
        if (!data.ok) throw new Error(data.error || "Order failed");
        order.orderId = data.orderId || order.orderId;
      } else {
        await new Promise((r) => setTimeout(r, 600)); // demo mode
      }
      showConfirmation(order);
    } catch (err) {
      $("err-submit").textContent =
        "Sorry, we couldn't send your order. Please check your connection and try again.";
      $("err-submit").hidden = false;
    } finally {
      btn.disabled = false;
      btn.textContent = "Place pre-order";
    }
  });

  function showConfirmation(o) {
    $("c-id").textContent = o.orderId;
    const rows = [
      ["Name", o.name],
      ["Packages", [o.pack5 && o.pack5 + " × 5-kite", o.pack10 && o.pack10 + " × 10-kite"].filter(Boolean).join(", ")],
      ["Total kites", o.totalKites],
      ...(hasPrices ? [["Total", money(o.totalPrice) + " (pay at pickup)"]] : []),
      ["Pickup", o.pickupDateLabel],
      ["Where", C.pickup.location],
      ["Payment", o.payment + " at pickup"],
    ];
    const dl = $("c-details");
    dl.innerHTML = "";
    rows.forEach(([k, v]) => {
      const dt = document.createElement("dt"); dt.textContent = k;
      const dd = document.createElement("dd"); dd.textContent = v;
      dl.append(dt, dd);
    });
    $("c-email-note").textContent = C.orderEndpoint
      ? "A confirmation email is on its way to " + o.email + ". We'll email the exact pickup time before your date."
      : "(Demo mode: no email was sent.)";
    $("order").hidden = true;
    const c = $("confirmation");
    c.hidden = false;
    c.scrollIntoView({ behavior: "smooth", block: "start" });
    c.focus({ preventScroll: true });
  }

  $("new-order").addEventListener("click", () => {
    $("order").reset();
    C.packages.forEach((p) => setQty(p.id, 0));
    $("confirmation").hidden = true;
    $("order").hidden = false;
    $("order").scrollIntoView({ behavior: "smooth" });
  });

  C.packages.forEach((p) => setQty(p.id, 0));
  $("err-packages").hidden = true;
})();
