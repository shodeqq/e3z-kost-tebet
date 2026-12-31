/* ============================================================================
 *  E3Z KOST TEBET — SHARED UI & RENDERER (site.js)
 * ========================================================================== */
const fmtIDR = (n) => n ? "Rp " + Number(n).toLocaleString("id-ID") : "Shared";
const currentYear = () => new Date().getFullYear();

function formatTenure(year, fallbackText) {
  if (!year || isNaN(year)) return { main: fallbackText || "Set year", isSet: false };
  const diff = currentYear() - Number(year);
  if (diff <= 0) return { main: `${year}`, isSet: true };
  if (diff === 1) return { main: "1 yr", isSet: true };
  return { main: `${diff}+ yrs`, isSet: true };
}

function getTimeGreeting() {
  const h = new Date().getHours();
  if (h >= 5 && h < 11) return "Good Morning";
  if (h >= 11 && h < 15) return "Good Afternoon";
  if (h >= 15 && h < 18) return "Good Afternoon";
  return "Good Evening";
}

function waLink(prop, room) {
  const num = (prop && prop.whatsapp) || DATA.defaultWhatsApp;
  const text = room && room.status !== "facility"
    ? `Halo admin ${prop.name}, tanya ketersediaan ${room.label} (${room.type}, ${fmtIDR(room.price)}/bln).`
    : room && room.isGym
      ? `Halo admin ${prop.name}, tanya fasilitas Private Gym & kamar kosong.`
      : prop
        ? `Halo admin ${prop.name}, tanya kamar kosong & jadwal survei.`
        : `Halo admin ${DATA.brandName}, tanya kamar kosong.`;
  return `https://wa.me/${num}?text=${encodeURIComponent(text)}`;
}

const NAV_ITEMS = [
  { key: "home", href: "index.html", label: "Home" },
  { key: "profile", href: "profile.html", label: "Profile" },
  { key: "owner", href: "owner.html", label: "Owner" },
  { key: "locations", href: "locations.html", label: "Locations" },
  { key: "explorer", href: "explorer.html", label: "3D" }
];

function renderHeader(activeKey) {
  const el = document.getElementById("siteHeader");
  if (!el) return;

  const linksHtml = NAV_ITEMS.map(item =>
    `<a class="nav-link ${item.key === activeKey ? "active" : ""}" href="${item.href}">${item.label}</a>`
  ).join("");

  const mobileLinksHtml = NAV_ITEMS.map(item =>
    `<a class="${item.key === activeKey ? "active" : ""}" href="${item.href}">${item.label}</a>`
  ).join("");

  el.innerHTML = `
    <nav class="site-nav" aria-label="Main navigation">
      <div class="site-nav-inner">
        <a class="brand" href="index.html">
          <div class="brand-badge">E3Z</div>
          <div class="brand-text">
            <div class="brand-title">${DATA.brandName}</div>
            <div class="brand-sub">Tebet Barat, Jaksel</div>
          </div>
        </a>
        <div class="nav-links">${linksHtml}</div>
        <div class="nav-right">
          ${activeKey !== "explorer" ? `<a class="btn-primary nav-cta" href="explorer.html">3D Tour →</a>` : ""}
          <button class="menu-btn" id="btnMobileMenu" type="button" aria-label="Menu" aria-expanded="false">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
              <line x1="4" y1="7" x2="20" y2="7"></line>
              <line x1="4" y1="12" x2="20" y2="12"></line>
              <line x1="4" y1="17" x2="20" y2="17"></line>
            </svg>
          </button>
        </div>
      </div>
      <div class="mobile-menu" id="mobileMenu">${mobileLinksHtml}</div>
    </nav>
    ${activeKey !== "explorer" ? `
    <div class="draft-strip ${DATA.showDraftBanner ? "show" : ""}" id="draftStrip">
      <span>Sample data — edit <code>data.js</code></span>
      <button id="btnCloseDraftStrip" type="button" aria-label="Dismiss">×</button>
    </div>` : ""}
  `;

  const menuBtn = document.getElementById("btnMobileMenu");
  const mobileMenu = document.getElementById("mobileMenu");
  if (menuBtn && mobileMenu) {
    menuBtn.addEventListener("click", () => {
      const isOpen = mobileMenu.classList.toggle("open");
      menuBtn.setAttribute("aria-expanded", String(isOpen));
    });
  }
  const closeBtn = document.getElementById("btnCloseDraftStrip");
  if (closeBtn) closeBtn.addEventListener("click", () => document.getElementById("draftStrip").classList.remove("show"));
}

function renderFooter() {
  const el = document.getElementById("siteFooter");
  if (!el) return;
  el.innerHTML = `
    <footer class="site-footer">
      <div class="site-footer-inner">
        <div>© ${currentYear()} ${DATA.brandName} · Tebet Barat</div>
        <div class="footer-links">
          <a href="profile.html">Profile</a>
          <a href="owner.html">Owner</a>
          <a href="locations.html">Locations</a>
          <a href="explorer.html">3D</a>
          <a href="${DATA.instagramUrl}" target="_blank" rel="noopener">Instagram</a>
          <a href="${waLink(null, null)}" target="_blank" rel="noopener">WhatsApp</a>
        </div>
      </div>
    </footer>
  `;
}

function renderHomePage() {
  const prof = DATA.profile;
  const props = Object.values(DATA.properties);
  const totalReviews = props.reduce((s, p) => s + (p.reviewCount || 0), 0);
  const tenure = formatTenure(prof.establishedYear, prof.establishedFallback);

  document.getElementById("greetingText").textContent = getTimeGreeting();
  document.getElementById("heroHeadline").textContent = prof.headline;
  document.getElementById("heroLead").textContent = prof.lead;

  document.getElementById("heroMiniStats").innerHTML = `
    <div class="hero-mini-stat"><strong>5.0 ★</strong><span>${totalReviews} reviews</span></div>
    <div class="hero-mini-stat"><strong>${props.length} kos</strong><span>Tebet Barat</span></div>
    <div class="hero-mini-stat"><strong>${tenure.isSet ? tenure.main : "Est. ?"}</strong><span>${tenure.isSet ? prof.establishedYear : "data.js"}</span></div>
  `;

  document.getElementById("homeWaLink").href = waLink(null, null);
}

function renderProfilePage() {
  const prof = DATA.profile;
  const props = Object.values(DATA.properties);
  const totalReviews = props.reduce((s, p) => s + (p.reviewCount || 0), 0);
  const tenure = formatTenure(prof.establishedYear, prof.establishedFallback);

  document.getElementById("profileDesc").textContent = prof.about;
  document.getElementById("profileStatsGrid").innerHTML = `
    <div class="stat-card">
      <div class="stat-val accent">${tenure.isSet ? tenure.main : "Set Year"}</div>
      <div class="stat-label">${tenure.isSet ? `Since ${prof.establishedYear}` : "Operating"}</div>
    </div>
    <div class="stat-card">
      <div class="stat-val">5.0 ★</div>
      <div class="stat-label">${totalReviews} Google reviews</div>
    </div>
    <div class="stat-card">
      <div class="stat-val">${props.length} Branches</div>
      <div class="stat-label">Tebet Barat</div>
    </div>
    <div class="stat-card">
      <div class="stat-val">Private Gym</div>
      <div class="stat-label">Kos 2 · F1</div>
    </div>
  `;
  document.getElementById("profileFacilities").innerHTML = prof.highlights
    .map(h => `<span class="pill ${h.primary ? "highlight" : ""}">${h.text}</span>`).join("");
  document.getElementById("profileRules").innerHTML = prof.rules
    .map(r => `<span class="pill rule">${r}</span>`).join("");
  document.getElementById("profileLandmarks").innerHTML = prof.landmarks
    .map(l => `<li><span>${l.name}</span><span class="landmark-dist">${l.dist}</span></li>`).join("");
}

function renderOwnerPage() {
  const prof = DATA.profile;
  const owner = DATA.owner;
  const tenure = formatTenure(prof.establishedYear, prof.establishedFallback);

  const avatarContent = owner.photoUrl
    ? `<img src="${owner.photoUrl}" alt="${owner.name}" loading="lazy" />`
    : owner.avatarInitials;

  const ownerBadge = owner.nameConfirmed ? "" : `<span class="badge badge-sample">Unconfirmed</span>`;

  const timelineHtml = owner.milestones.map(m => {
    const label = m.year ? `${m.year} · ${formatTenure(m.year).main}` : m.fallbackLabel;
    return `
      <div class="tl-item">
        <div class="tl-year">${label}</div>
        <div>
          <div class="tl-title">${m.title}</div>
          <div class="tl-desc">${m.desc}</div>
        </div>
      </div>`;
  }).join("");

  document.getElementById("ownerCard").innerHTML = `
    <div class="owner-left">
      <div class="owner-avatar">${avatarContent}</div>
      <div>
        <h2 class="owner-name">${owner.name}</h2>
        <div class="owner-role">${owner.role}</div>
        ${ownerBadge}
      </div>
      <div class="owner-since-box">
        <div class="owner-since-label">Operating</div>
        <div class="owner-since-val">${tenure.isSet ? `Since ${prof.establishedYear} (${tenure.main})` : "Since —"}</div>
      </div>
    </div>
    <div class="owner-right">
      <blockquote class="owner-quote">"${owner.message}"</blockquote>
      <div class="section-title">Timeline</div>
      <div class="timeline">${timelineHtml}</div>
      <div class="owner-actions">
        <a class="btn-primary" href="explorer.html">3D Tour →</a>
        <a class="btn-secondary" href="${waLink(null, null)}" target="_blank" rel="noopener">WhatsApp</a>
        <a class="btn-secondary" href="${DATA.instagramUrl}" target="_blank" rel="noopener">Instagram</a>
      </div>
    </div>
  `;
}

function renderLocationsPage() {
  const props = Object.values(DATA.properties);

  document.getElementById("branchesGrid").innerHTML = props.map(p => {
    const avail = p.rooms.filter(r => r.status === "available").length;
    const totalRent = p.rooms.filter(r => r.status !== "facility").length;
    const minPrice = Math.min(...p.rooms.filter(r => r.price > 0).map(r => r.price));
    const branchTenure = p.openedYear ? `${p.openedYear} (${formatTenure(p.openedYear).main})` : "Set year";

    return `
      <article class="branch-card">
        <div class="branch-top">
          <span class="badge badge-rating">★ ${p.rating}</span>
          <span class="badge badge-available">${avail}/${totalRent} open</span>
        </div>
        <div>
          <h2 class="branch-name">${p.name}</h2>
          <p class="branch-addr">${p.address}</p>
        </div>
        <div class="branch-meta">
          <div class="branch-meta-box"><span>From</span><strong>${fmtIDR(minPrice)} / mo</strong></div>
          <div class="branch-meta-box"><span>Since</span><strong>${branchTenure}</strong></div>
          <div class="branch-meta-box"><span>Hours</span><strong>${p.hours}</strong></div>
          <div class="branch-meta-box"><span>WA</span><strong>${p.phoneLabel}</strong></div>
        </div>
        <div class="branch-actions">
          <a class="btn-primary" href="explorer.html?prop=${p.id}&mode=3d">3D →</a>
          <a class="btn-secondary" href="explorer.html?prop=${p.id}&mode=2d">2D</a>
          <a class="btn-secondary" href="${p.mapsUrl}" target="_blank" rel="noopener">Maps</a>
        </div>
        <a class="btn-wa" href="${waLink(p, null)}" target="_blank" rel="noopener">WhatsApp Admin</a>
      </article>`;
  }).join("");

  const k1 = DATA.properties.kos1;
  const k2 = DATA.properties.kos2;
  const minP = (p) => fmtIDR(Math.min(...p.rooms.filter(r => r.price > 0).map(r => r.price)));
  const availStr = (p) => `${p.rooms.filter(r => r.status === "available").length}/${p.rooms.filter(r => r.status !== "facility").length}`;
  const tenureStr = (p) => p.openedYear ? `${p.openedYear} (${formatTenure(p.openedYear).main})` : "—";

  document.getElementById("compareBody").innerHTML = `
    <tr><td>Highlight</td><td>${k1.highlightFeature}</td><td>${k2.highlightFeature}</td></tr>
    <tr><td>Rating</td><td>${k1.rating}</td><td>${k2.rating}</td></tr>
    <tr><td>From</td><td>${minP(k1)} / mo</td><td>${minP(k2)} / mo</td></tr>
    <tr><td>Open</td><td>${availStr(k1)}</td><td>${availStr(k2)}</td></tr>
    <tr><td>Since</td><td>${tenureStr(k1)}</td><td>${tenureStr(k2)}</td></tr>
    <tr><td>Hours</td><td>${k1.hours}</td><td>${k2.hours}</td></tr>
    <tr><td>WA</td><td>${k1.phoneLabel}</td><td>${k2.phoneLabel}</td></tr>
  `;

  document.getElementById("contactWaBtn").href = waLink(null, null);
  document.getElementById("contactWaText").textContent = `WhatsApp ${DATA.defaultPhoneLabel}`;
  document.getElementById("contactIgBtn").href = DATA.instagramUrl;
  document.getElementById("contactIgText").textContent = DATA.instagramHandle;
}

document.addEventListener("DOMContentLoaded", () => {
  const page = document.body.dataset.page || "home";
  renderHeader(page);
  if (page !== "explorer") renderFooter();

  if (page === "home") renderHomePage();
  else if (page === "profile") renderProfilePage();
  else if (page === "owner") renderOwnerPage();
  else if (page === "locations") renderLocationsPage();
});
