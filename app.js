const PROJECT_ID = 'lkmlfbmwvioajyksajgb';
const SB_URL = 'https://' + PROJECT_ID + '.supabase.co';
const SB_KEY = 'sb_publishable_4bM4VEwqU0wcrM9WXc0kBA_qWIZobx8';
const BLANK_IMG = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

let session = JSON.parse(localStorage.getItem('mza_session') || 'null');
let allListings = [];
let selectedCategory = 'All';
let activeListing = null;

function openModal(id) { document.getElementById(id).classList.add('open'); }
function closeModal(id) { document.getElementById(id).classList.remove('open'); }

function headers(useAuth) {
const h = { 'apikey': SB_KEY, 'Content-Type': 'application/json' };
h['Authorization'] = 'Bearer ' + (useAuth && session && session.access_token ? session.access_token : SB_KEY);
return h;
}

function updateAuthUI() {
const area = document.getElementById('authArea');
area.innerHTML = (session && session.user)
? '<button class="btn btn-white" onclick="logout()">Logout</button>'
: '<button class="btn btn-white" onclick="openModal(\'authModal\')">Sign In</button>';
}

async function handleAuth(type) {
const email = document.getElementById('authEmail').value.trim();
const password = document.getElementById('authPassword').value.trim();
const full_name = document.getElementById('authName').value.trim() || email.split('@').shift();
const location = document.getElementById('authLocation').value.trim() || 'Ibhayi';

if (!email || !password) return alert('Enter email and password.');
if (password.length < 6) return alert('Password must be at least 6 characters.');

const btn = document.getElementById(type === 'signup' ? 'signupBtn' : 'loginBtn');
btn.disabled = true;
btn.textContent = 'Wait...';

try {
const endpoint = type === 'signup' ? '/auth/v1/signup' : '/auth/v1/token?grant_type=password';
const res = await fetch(SB_URL + endpoint, {
method: 'POST',
headers: headers(false),
body: JSON.stringify({ email, password })
});
const data = await res.json();
if (!res.ok) throw new Error(data.msg || data.error_description || data.message || 'Auth failed');

session = data;
localStorage.setItem('mza_session', JSON.stringify(session));

if (type === 'signup' && session.user) {
await fetch(SB_URL + '/rest/v1/profiles', {
method: 'POST',
headers: { ...headers(true), 'Prefer': 'resolution=merge-duplicates' },
body: JSON.stringify({ id: session.user.id, full_name, location })
});
}

updateAuthUI();
closeModal('authModal');
alert(type === 'signup' ? 'Welcome to MarketZA!' : 'Logged in!');
} catch (err) {
alert(err.message);
} finally {
btn.disabled = false;
btn.textContent = type === 'signup' ? 'Sign Up' : 'Log In';
}
}

function logout() {
session = null;
localStorage.removeItem('mza_session');
updateAuthUI();
  }
