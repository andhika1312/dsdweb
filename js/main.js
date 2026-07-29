// ============================================================
// HALAMAN UTAMA — menampilkan struktur anggota dari Firestore
// Urutan tier SELALU dari atas ke bawah sesuai TIER_ORDER.
// Data diambil dari collection "members", diatur lewat Dashboard
// (menu Anggota, khusus role OG).
// ============================================================

const TIER_ORDER = [
  { key: "original_satans", label: "Original Satans", sub: "Pendiri & Sesepuh", icon: "OS" },
  { key: "hood_president",  label: "Hood President",   sub: "Pimpinan Wilayah",  icon: "HP" },
  { key: "young_satans",    label: "Young Satans",     sub: "Anggota Aktif",     icon: "YS" },
  { key: "locals",          label: "Locals",           sub: "Anggota Baru",      icon: "LC" },
];

function initials(name){
  return (name || "?").trim().split(/\s+/).slice(0,2).map(w=>w[0]).join("").toUpperCase();
}

function renderHierarchy(membersByTier){
  const wrap = document.getElementById("hierarchyWrap");
  wrap.innerHTML = "";

  TIER_ORDER.forEach(tier=>{
    const list = membersByTier[tier.key] || [];

    const tierEl = document.createElement("div");
    tierEl.className = "tier";
    tierEl.innerHTML = `
      <div class="tier-head">
        <div class="tier-badge">${tier.icon}</div>
        <h3>${tier.label}</h3>
        <span class="sub">${tier.sub} &middot; ${list.length} anggota</span>
      </div>
      <div class="member-row" id="row-${tier.key}"></div>
    `;
    wrap.appendChild(tierEl);

    const row = tierEl.querySelector(`#row-${tier.key}`);
    if(list.length === 0){
      row.innerHTML = `<div class="empty-slot">Belum ada anggota di jenjang ini</div>`;
      return;
    }
    list.forEach(m=>{
      const card = document.createElement("div");
      card.className = "member-card";
      card.innerHTML = `
        <div class="photo">${
          m.photoURL
            ? `<img src="${m.photoURL}" alt="${m.name}">`
            : initials(m.name)
        }</div>
        <div class="info">
          <div class="name">${m.name || "Tanpa Nama"}</div>
          <div class="role">${m.title || tier.label}</div>
        </div>
      `;
      row.appendChild(card);
    });
  });
}

function loadHierarchy(){
  db.collection("members").orderBy("order","asc").onSnapshot(snap=>{
    const grouped = {};
    snap.forEach(doc=>{
      const d = doc.data();
      if(!grouped[d.tier]) grouped[d.tier] = [];
      grouped[d.tier].push(d);
    });
    renderHierarchy(grouped);
  }, err=>{
    console.error("Gagal memuat struktur anggota:", err);
    document.getElementById("hierarchyWrap").innerHTML =
      `<div class="empty-state">Belum bisa memuat struktur anggota. Pastikan Firebase sudah dikonfigurasi di js/firebase-config.js</div>`;
  });
}

loadHierarchy();
