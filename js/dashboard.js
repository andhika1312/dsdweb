// ============================================================
// DASHBOARD — semua logic: auth guard, role, berangkas, keuangan,
// anggota, laporan, dan notifikasi webhook Discord.
// ============================================================

let currentUser = null;
let currentRole = null;   // 'og' | 'under_og' | 'local'
let currentName = null;
let webhookURL = null;

const $ = (sel)=>document.querySelector(sel);
const $$ = (sel)=>document.querySelectorAll(sel);

function slugify(s){
  return s.toLowerCase().trim()
    .replace(/[^a-z0-9\s-]/g,"")
    .replace(/\s+/g,"_");
}

function formatRupiah(n){
  return "Rp " + (Number(n)||0).toLocaleString("id-ID");
}

function timeAgo(date){
  if(!date) return "-";
  const s = Math.floor((Date.now() - date.getTime())/1000);
  if(s<60) return "baru saja";
  if(s<3600) return Math.floor(s/60)+" menit lalu";
  if(s<86400) return Math.floor(s/3600)+" jam lalu";
  return date.toLocaleDateString("id-ID",{day:"2-digit",month:"short",year:"numeric"});
}

function toast(msg, isErr=false){
  const el = document.createElement("div");
  el.className = "toast" + (isErr?" err":"");
  el.textContent = msg;
  $("#toastWrap").appendChild(el);
  setTimeout(()=>el.remove(), 4200);
}

// ------------------------------------------------------------
// DISCORD WEBHOOK
// ------------------------------------------------------------
async function sendWebhook(content){
  try{
    if(!webhookURL) return;
    await fetch(webhookURL, {
      method:"POST",
      headers:{"Content-Type":"application/json"},
      body: JSON.stringify({ content })
    });
  }catch(e){
    console.warn("Webhook gagal terkirim:", e);
  }
}

async function loadWebhookSetting(){
  try{
    const doc = await db.collection("settings").doc("discord").get();
    webhookURL = doc.exists ? doc.data().url : null;
    if(webhookURL) $("#webhookUrl").value = webhookURL;
  }catch(e){ /* non-OG tidak boleh baca, itu wajar */ }
}

// ------------------------------------------------------------
// LOG AKTIVITAS
// ------------------------------------------------------------
async function writeLog(type, message){
  await db.collection("logs").add({
    type, message,
    by: currentName || currentUser.email,
    at: firebase.firestore.FieldValue.serverTimestamp()
  });
}

// ------------------------------------------------------------
// AUTH GUARD
// ------------------------------------------------------------
auth.onAuthStateChanged(async (user)=>{
  if(!user){ window.location.href = "login.html"; return; }
  currentUser = user;

  try{
    const udoc = await db.collection("users").doc(user.uid).get();
    if(!udoc.exists){
      toast("Akun ini belum terdaftar sebagai anggota. Hubungi OG.", true);
      setTimeout(()=>auth.signOut(), 2500);
      return;
    }
    const data = udoc.data();
    currentRole = data.role;
    currentName = data.name || user.email;

    $("#whoName").textContent = currentName;
    $("#whoRole").textContent = currentRole.replace("_"," ").toUpperCase();
    $("#whoRole").className = "role-tag";

    applyRoleVisibility();
    $("#loading").style.display = "none";
    $("#dashRoot").style.display = "flex";

    initNav();
    loadOverview();
    loadVault();
    loadFinance();
    loadReports();
    if(currentRole === "og"){
      loadWebhookSetting();
      loadMembersManage();
    }
  }catch(e){
    console.error(e);
    toast("Gagal memuat data akun.", true);
  }
});

$("#logoutBtn").addEventListener("click", ()=>auth.signOut());

function applyRoleVisibility(){
  if(currentRole !== "og"){
    $("#navMembers").classList.add("locked");
    $("#navMembers").style.pointerEvents = "none";
    $("#navSettings").classList.add("locked");
    $("#navSettings").style.pointerEvents = "none";
  }
}

// ------------------------------------------------------------
// NAV SWITCHING
// ------------------------------------------------------------
function initNav(){
  $$(".dash-nav a").forEach(a=>{
    a.addEventListener("click", ()=>{
      if(a.classList.contains("locked")) return;
      $$(".dash-nav a").forEach(x=>x.classList.remove("active"));
      a.classList.add("active");
      $$(".view").forEach(v=>v.classList.remove("active"));
      $("#view-"+a.dataset.view).classList.add("active");
    });
  });
}

// ------------------------------------------------------------
// OVERVIEW
// ------------------------------------------------------------
function loadOverview(){
  db.collection("logs").orderBy("at","desc").limit(5).onSnapshot(snap=>{
    const el = $("#overviewLogs");
    if(snap.empty){ el.innerHTML = `<div class="empty-state">Belum ada aktivitas.</div>`; return; }
    el.innerHTML = "";
    snap.forEach(doc=>{
      const d = doc.data();
      const t = d.at ? d.at.toDate() : null;
      el.innerHTML += `<div class="log-item"><div class="t">${timeAgo(t)}</div><div class="body">${d.message}</div></div>`;
    });
  });

  db.collection("logs").onSnapshot(snap=>{
    const today = new Date(); today.setHours(0,0,0,0);
    let count = 0;
    snap.forEach(doc=>{
      const d = doc.data();
      if(d.at && d.at.toDate() >= today) count++;
    });
    $("#statLogsToday").textContent = count;
  });

  db.collection("members").onSnapshot(snap=>{
    $("#statMembers").textContent = snap.size;
  });
}

// ------------------------------------------------------------
// VAULT / BERANGKAS
// ------------------------------------------------------------
function loadVault(){
  db.collection("vault").orderBy("name","asc").onSnapshot(snap=>{
    const tbody = $("#vaultTable");
    const suggestions = $("#vaultSuggestions");
    tbody.innerHTML = "";
    suggestions.innerHTML = "";
    let totalUnits = 0;

    if(snap.empty){
      $("#vaultEmpty").style.display = "block";
    }else{
      $("#vaultEmpty").style.display = "none";
    }

    snap.forEach(doc=>{
      const d = doc.data();
      totalUnits += Number(d.qty)||0;
      const t = d.updatedAt ? d.updatedAt.toDate() : null;
      tbody.innerHTML += `
        <tr>
          <td>${d.name}</td>
          <td class="qty">${d.qty}</td>
          <td>${timeAgo(t)}</td>
          <td>${d.updatedBy || "-"}</td>
        </tr>`;
      suggestions.innerHTML += `<option value="${d.name}">`;
    });

    $("#statVaultItems").textContent = snap.size;
    $("#statVaultUnits").textContent = totalUnits.toLocaleString("id-ID") + " unit total";
    $("#vaultCount").textContent = snap.size + " jenis item";
  });
}

$("#vaultForm").addEventListener("submit", async (e)=>{
  e.preventDefault();
  const nameRaw = $("#vaultItemName").value.trim();
  const action = $("#vaultAction").value;
  const qty = Number($("#vaultQty").value);
  const note = $("#vaultNote").value.trim();
  if(!nameRaw || !qty || qty <= 0) return;

  const id = slugify(nameRaw);
  const ref = db.collection("vault").doc(id);
  const delta = action === "add" ? qty : -qty;

  try{
    let newQty = 0;
    await db.runTransaction(async (tx)=>{
      const doc = await tx.get(ref);
      const prev = doc.exists ? Number(doc.data().qty)||0 : 0;
      newQty = Math.max(0, prev + delta);
      tx.set(ref, {
        name: doc.exists ? doc.data().name : nameRaw,
        qty: newQty,
        updatedBy: currentName,
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      }, { merge:true });
    });

    const verb = action === "add" ? "menambahkan" : "mengurangi";
    const msg = `**${currentName}** ${verb} *${nameRaw}* sebanyak **${qty}** (stok sekarang: **${newQty}**)${note?`\n> ${note}`:""}`;
    await writeLog("vault", msg);
    sendWebhook(`📦 **[BERANGKAS]** ${msg}`);

    toast(`${nameRaw} diperbarui — stok sekarang ${newQty}`);
    $("#vaultForm").reset();
  }catch(err){
    console.error(err);
    toast("Gagal memperbarui berangkas.", true);
  }
});

// ------------------------------------------------------------
// FINANCE / KEUANGAN KOTA
// ------------------------------------------------------------
function loadFinance(){
  db.collection("meta").doc("finance").onSnapshot(doc=>{
    const bal = doc.exists ? Number(doc.data().balance)||0 : 0;
    $("#financeBalance").textContent = formatRupiah(bal);
    $("#statFinance").textContent = formatRupiah(bal);
  });

  db.collection("finance").orderBy("at","desc").limit(50).onSnapshot(snap=>{
    const tbody = $("#financeTable");
    tbody.innerHTML = "";
    $("#financeEmpty").style.display = snap.empty ? "block" : "none";
    snap.forEach(doc=>{
      const d = doc.data();
      const t = d.at ? d.at.toDate() : null;
      tbody.innerHTML += `
        <tr>
          <td>${timeAgo(t)}</td>
          <td><span class="pill ${d.type}">${d.type==='in'?'Masuk':'Keluar'}</span></td>
          <td class="qty">${formatRupiah(d.amount)}</td>
          <td>${d.note||"-"}</td>
          <td>${d.by||"-"}</td>
        </tr>`;
    });
  });
}

$("#financeForm").addEventListener("submit", async (e)=>{
  e.preventDefault();
  const type = $("#financeType").value;
  const amount = Number($("#financeAmount").value);
  const note = $("#financeNote").value.trim();
  if(!amount || amount<=0) return;

  const metaRef = db.collection("meta").doc("finance");
  const txRef = db.collection("finance").doc();
  const delta = type === "in" ? amount : -amount;

  try{
    let newBalance = 0;
    await db.runTransaction(async (tx)=>{
      const meta = await tx.get(metaRef);
      const prev = meta.exists ? Number(meta.data().balance)||0 : 0;
      newBalance = prev + delta;
      tx.set(metaRef, { balance: newBalance }, { merge:true });
      tx.set(txRef, {
        type, amount, note,
        by: currentName,
        at: firebase.firestore.FieldValue.serverTimestamp()
      });
    });

    const msg = `**${currentName}** mencatat ${type==='in'?'pemasukan':'pengeluaran'} **${formatRupiah(amount)}** — ${note}\n> Saldo sekarang: **${formatRupiah(newBalance)}**`;
    await writeLog("finance", msg);
    sendWebhook(`💰 **[KEUANGAN]** ${msg}`);

    toast("Transaksi tercatat — saldo " + formatRupiah(newBalance));
    $("#financeForm").reset();
  }catch(err){
    console.error(err);
    toast("Gagal mencatat transaksi.", true);
  }
});

// ------------------------------------------------------------
// REPORTS / LAPORAN
// ------------------------------------------------------------
let allLogsCache = [];
function loadReports(){
  db.collection("logs").orderBy("at","desc").limit(200).onSnapshot(snap=>{
    allLogsCache = [];
    snap.forEach(doc=>allLogsCache.push(doc.data()));
    renderReports();
  });
}
$("#reportFilter").addEventListener("change", renderReports);

function renderReports(){
  const filter = $("#reportFilter").value;
  const el = $("#reportLogs");
  const filtered = filter==="all" ? allLogsCache : allLogsCache.filter(l=>l.type===filter);
  if(filtered.length===0){ el.innerHTML = `<div class="empty-state">Belum ada aktivitas.</div>`; return; }
  el.innerHTML = filtered.map(d=>{
    const t = d.at ? d.at.toDate() : null;
    return `<div class="log-item"><div class="t">${timeAgo(t)}</div><div class="body">${d.message}</div></div>`;
  }).join("");
}

// ------------------------------------------------------------
// MEMBERS MANAGEMENT (OG ONLY)
// ------------------------------------------------------------
const TIER_LABEL = {
  original_satans:"Original Satans", hood_president:"Hood President",
  young_satans:"Young Satans", locals:"Locals"
};
const TIER_ORDER_NUM = { original_satans:1, hood_president:2, young_satans:3, locals:4 };

function loadMembersManage(){
  db.collection("members").orderBy("order","asc").onSnapshot(snap=>{
    const list = $("#memberList");
    $("#memberEmpty").style.display = snap.empty ? "block" : "none";
    list.innerHTML = "";
    snap.forEach(doc=>{
      const d = doc.data();
      const id = doc.id;
      list.innerHTML += `
        <div class="member-manage-card">
          <div class="thumb">${d.photoURL ? `<img src="${d.photoURL}">` : (d.name||"?")[0]}</div>
          <div class="meta">
            <div class="n">${d.name}</div>
            <div class="r">${d.title || ""} &middot; ${TIER_LABEL[d.tier]||d.tier}</div>
          </div>
          <select class="tier-select" data-id="${id}" style="background:var(--black);color:var(--ink);border:1px solid var(--line);padding:6px 8px;border-radius:3px;">
            ${Object.entries(TIER_LABEL).map(([k,v])=>`<option value="${k}" ${k===d.tier?"selected":""}>${v}</option>`).join("")}
          </select>
          <div class="actions">
            <button class="btn btn-ghost btn-small save-tier" data-id="${id}">Simpan</button>
            <button class="btn btn-danger btn-small del-member" data-id="${id}">Hapus</button>
          </div>
        </div>`;
    });

    $$(".save-tier").forEach(btn=>{
      btn.addEventListener("click", async ()=>{
        const id = btn.dataset.id;
        const sel = document.querySelector(`.tier-select[data-id="${id}"]`);
        const tier = sel.value;
        await db.collection("members").doc(id).update({ tier, order: TIER_ORDER_NUM[tier] });
        const msg = `**${currentName}** memindahkan anggota ke jenjang **${TIER_LABEL[tier]}**`;
        await writeLog("members", msg);
        sendWebhook(`👥 **[ANGGOTA]** ${msg}`);
        toast("Jenjang anggota diperbarui.");
      });
    });

    $$(".del-member").forEach(btn=>{
      btn.addEventListener("click", async ()=>{
        if(!confirm("Hapus anggota ini dari struktur? (akun login tidak otomatis terhapus)")) return;
        const id = btn.dataset.id;
        await db.collection("members").doc(id).delete();
        const msg = `**${currentName}** menghapus anggota dari struktur.`;
        await writeLog("members", msg);
        sendWebhook(`👥 **[ANGGOTA]** ${msg}`);
        toast("Anggota dihapus dari struktur.");
      });
    });
  });
}

$("#memberForm").addEventListener("submit", async (e)=>{
  e.preventDefault();
  const name = $("#mName").value.trim();
  const tier = $("#mTier").value;
  const title = $("#mTitle").value.trim();
  const photoURL = $("#mPhoto").value.trim();
  const role = $("#mRole").value;
  const email = $("#mEmail").value.trim();
  const pass = $("#mPass").value;

  if(!name || !email || pass.length<6){ toast("Lengkapi form dengan benar (sandi min. 6 karakter).", true); return; }

  try{
    // pakai app Firebase kedua supaya OG yang login gak ke-logout
    const cred = await secondaryAuth.createUserWithEmailAndPassword(email, pass);
    const uid = cred.user.uid;
    await secondaryAuth.signOut();

    await db.collection("users").doc(uid).set({ name, role, email, createdAt: firebase.firestore.FieldValue.serverTimestamp() });
    await db.collection("members").add({
      name, tier, title, photoURL,
      order: TIER_ORDER_NUM[tier],
      uid,
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });

    const msg = `**${currentName}** menambahkan anggota baru: **${name}** (${TIER_LABEL[tier]})`;
    await writeLog("members", msg);
    sendWebhook(`👥 **[ANGGOTA BARU]** ${msg}`);

    toast(`${name} berhasil ditambahkan.`);
    $("#memberForm").reset();
  }catch(err){
    console.error(err);
    let m = "Gagal membuat anggota.";
    if(err.code === "auth/email-already-in-use") m = "Email sudah dipakai akun lain.";
    if(err.code === "auth/weak-password") m = "Kata sandi terlalu lemah.";
    toast(m, true);
  }
});

// ------------------------------------------------------------
// SETTINGS (OG ONLY) — Discord Webhook
// ------------------------------------------------------------
$("#settingsForm").addEventListener("submit", async (e)=>{
  e.preventDefault();
  const url = $("#webhookUrl").value.trim();
  await db.collection("settings").doc("discord").set({ url });
  webhookURL = url;
  toast("Webhook Discord disimpan.");
});

$("#testWebhookBtn").addEventListener("click", async ()=>{
  if(!$("#webhookUrl").value.trim()){ toast("Isi URL webhook dulu.", true); return; }
  webhookURL = $("#webhookUrl").value.trim();
  await sendWebhook(`🔔 Tes koneksi webhook dari Dashboard DSD oleh **${currentName}**.`);
  toast("Pesan tes terkirim (cek channel Discord).");
});
