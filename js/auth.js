// ============================================================
// LOGIN — cek email/password ke Firebase Auth, kalau berhasil
// arahkan ke dashboard. Kalau sudah login, langsung skip ke dashboard.
// ============================================================

const msgEl = document.getElementById("msg");
const form = document.getElementById("loginForm");
const loginBtn = document.getElementById("loginBtn");

auth.onAuthStateChanged(user=>{
  if(user) window.location.href = "dashboard.html";
});

form.addEventListener("submit", async (e)=>{
  e.preventDefault();
  msgEl.textContent = "";
  msgEl.className = "auth-msg";
  loginBtn.disabled = true;
  loginBtn.textContent = "Memeriksa...";

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  try{
    await auth.signInWithEmailAndPassword(email, password);
    msgEl.textContent = "Berhasil masuk. Mengarahkan...";
    msgEl.className = "auth-msg ok";
    window.location.href = "dashboard.html";
  }catch(err){
    loginBtn.disabled = false;
    loginBtn.textContent = "Masuk";
    msgEl.className = "auth-msg err";
    switch(err.code){
      case "auth/invalid-email": msgEl.textContent = "Format email salah."; break;
      case "auth/user-not-found":
      case "auth/wrong-password":
      case "auth/invalid-credential": msgEl.textContent = "Email atau kata sandi salah."; break;
      case "auth/too-many-requests": msgEl.textContent = "Terlalu banyak percobaan. Coba lagi nanti."; break;
      default: msgEl.textContent = "Gagal masuk: " + err.message;
    }
  }
});
