// ============================================================
// KONFIGURASI FIREBASE — WAJIB DIISI SEBELUM WEBSITE BISA JALAN
// ============================================================
// Cara dapetin config ini:
// 1. Buka https://console.firebase.google.com
// 2. Buat project baru (nama bebas, misal "deadly-sins-disciples")
// 3. Di dashboard project -> klik ikon Web (</>) -> daftarkan app
// 4. Copy object firebaseConfig yang muncul, tempel di bawah ini
// 5. Aktifkan Authentication -> Sign-in method -> Email/Password
// 6. Aktifkan Firestore Database -> Start in production mode
// 7. Buka tab Rules di Firestore, tempel isi file firestore.rules
//    yang ada di folder project ini
// ============================================================

const firebaseConfig = {
  apiKey: "AIzaSyBZgsp_hMHYf-csTx9K8ZBjrGUK_F0-WI4",
  authDomain: "dsdweb-9f806.firebaseapp.com",
  projectId: "dsdweb-9f806",
  storageBucket: "dsdweb-9f806.firebasestorage.app",
  messagingSenderId: "352144304407",
  appId: "1:352144304407:web:fac254a809aa9f01fc2f52"
};

// Inisialisasi Firebase (pakai compat SDK biar gak perlu build tool)
firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();

// App kedua khusus untuk bikin akun anggota baru dari dashboard
// tanpa bikin OG yang lagi login ke-logout. Jangan diubah.
const secondaryApp = firebase.initializeApp(firebaseConfig, "Secondary");
const secondaryAuth = secondaryApp.auth();
