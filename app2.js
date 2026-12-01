async function loadListings() {
try {
const res = await fetch(SB_URL + '/rest/v1/listings?select=*,profiles(full_name)&status=eq.active&order=created_at.desc', { headers: headers(false) });
const data = await res.json();
if (!res.ok) throw new Error(data.message || 'Could not load listings');
allListings = data || [];
allListings.sort((a, b) => (b.is_featured ? 1 : 0) - (a.is_featured ? 1 : 0));
renderListings();
} catch (err) {
document.getElementById('listingsGrid').innerHTML = '<p style="grid-column:1/-1;color:red;text-align:center;">Error: ' + err.message + '</p>';
}
}

function setCategory(cat, el) {
selectedCategory = cat;
document.querySelectorAll('.cat-btn').forEach(b => b.classList.remove('active'));
el.classList.add('active');
renderListings();
}

function renderListings() {
const q = document.getElementById('searchInput').value.toLowerCase();
const filtered = allListings.filter(item => {
const matchesCat = selectedCategory === 'All' || item.category === selectedCategory;
const biz = (item.profiles && item.profiles.full_name) ? item.profiles.full_name.toLowerCase() : '';
return matchesCat && (item.title.toLowerCase().includes(q) || (item.location || '').toLowerCase().includes(q) || biz.includes(q));
});

const grid = document.getElementById('listingsGrid');
if (!filtered.length) {
grid.innerHTML = '<p style="grid-column:1/-1;text-align:center;color:#64748b;padding:30px 0;">No items yet. Tap <b>+ Post Business Item</b> to list yours!</p>';
return;
}

grid.innerHTML = filtered.map((item, idx) =>
'<div class="card ' + (item.is_featured ? 'featured' : '') + '" onclick="openDetailByIndex(' + idx + ')">' +
(item.is_featured ? '<span class="feat-tag">FEATURED</span>' : '') +
'<img src="' + (item.image_url || BLANK_IMG) + '" />' +
'<div class="card-body">' +
'<p class="price">R ' + Number(item.price).toLocaleString() + '</p>' +
'<p class="title">' + item.title + '</p>' +
'<p class="biz">' + ((item.profiles && item.profiles.full_name) || 'Local Business') + '</p>' +
'<p class="meta">' + (item.location || 'Gqeberha') + '</p>' +
'</div></div>'
).join('');
window._filteredListings = filtered;
}

function openSellModal() {
if (!session || !session.user) return openModal('authModal');
openModal('sellModal');
}

async function createListing() {
const title = document.getElementById('itemTitle').value.trim();
const price = document.getElementById('itemPrice').value;
const category = document.getElementById('itemCategory').value;
const condition = document.getElementById('itemCondition').value;
const location = document.getElementById('itemLocation').value.trim() || 'Ibhayi';
const phone = document.getElementById('itemPhone').value.trim();
const rawDesc = document.getElementById('itemDesc').value.trim();
const description = phone ? rawDesc + '\nWhatsApp: ' + phone : rawDesc;
const file = document.getElementById('itemImage').files.item(0);

if (!title || !price) return alert('Please add a title and price.');
const btn = document.getElementById('postBtn');
btn.disabled = true; btn.textContent = 'Publishing...';

try {
let image_url = null;
if (file) {
const fileName = Date.now() + '-' + file.name.replace(/[^a-zA-Z0-9.]/g, '');
const upRes = await fetch(SB_URL + '/storage/v1/object/listing-images/' + fileName, {
method: 'POST',
headers: { 'apikey': SB_KEY, 'Authorization': 'Bearer ' + session.access_token, 'Content-Type': file.type || 'image/jpeg' },
body: file
});
if (!upRes.ok) throw new Error('Image upload failed');
image_url = SB_URL + '/storage/v1/object/public/listing-images/' + fileName;
}

const res = await fetch(SB_URL + '/rest/v1/listings', {
method: 'POST',
headers: headers(true),
body: JSON.stringify({ seller_id: session.user.id, title, price: Number(price), category, condition, location, description, image_url })
});
if (!res.ok) throw new Error('Failed to save listing');
closeModal('sellModal');
await loadListings();
} catch (err) { alert(err.message); }
finally { btn.disabled = false; btn.textContent = 'Publish Free Listing'; }
}

async function openDetailByIndex(idx) {
const item = window._filteredListings[idx];
activeListing = item;
document.getElementById('detailTitle').textContent = item.title;
document.getElementById('detailPrice').textContent = 'R ' + Number(item.price).toLocaleString();
document.getElementById('detailImg').src = item.image_url || BLANK_IMG;
document.getElementById('detailMeta').textContent = ((item.profiles && item.profiles.full_name) || 'Business') + ' • ' + item.category + ' • ' + (item.location || 'Gqeberha');
document.getElementById('detailDesc').textContent = item.description || 'No description provided.';
const waMatch = (item.description || '').match(/WhatsApp:\s*(0\d{9}|\+27\d{9})/);
let html = waMatch ? '<a class="btn btn-wa" target="_blank" href="https://' + 'wa.me/' + waMatch.pop().replace(/^0/, '27').replace(/\+/, '') + '?text=' + encodeURIComponent('Hi! I saw "' + item.title + '" on MarketZA.') + '">Order / Chat on WhatsApp</a>' : '';
if (session && session.user && session.user.id === item.seller_id) html += '<button class="btn btn-dark" style="width:100%;margin-bottom:10px;" onclick="markSold(\'' + item.id + '\')">Mark as Sold</button>';
document.getElementById('detailActions').innerHTML = html;
openModal('detailModal');
await loadMessages();
}

async function markSold(id) {
await fetch(SB_URL + '/rest/v1/listings?id=eq.' + id, { method: 'PATCH', headers: headers(true), body: JSON.stringify({ status: 'sold' }) });
closeModal('detailModal'); await loadListings();
}

async function loadMessages() {
const box = document.getElementById('chatBox');
if (!session || !session.user) { box.innerHTML = '<p style="color:#64748b;">Sign in to message this business.</p>'; return; }
const res = await fetch(SB_URL + '/rest/v1/messages?listing_id=eq.' + activeListing.id + '&order=created_at.asc', { headers: headers(true) });
const data = await res.json();
box.innerHTML = (!data || !data.length) ? '<p style="color:#64748b;">No messages yet.</p>' : data.map(m => '<div class="msg ' + (m.sender_id === session.user.id ? 'me' : '') + '"><span>' + m.content + '</span></div>').join('');
box.scrollTop = box.scrollHeight;
}

async function sendMessage() {
if (!session || !session.user) return openModal('authModal');
const input = document.getElementById('chatInput');
const content = input.value.trim();
if (!content) return;
await fetch(SB_URL + '/rest/v1/messages', { method: 'POST', headers: headers(true), body: JSON.stringify({ listing_id: activeListing.id, sender_id: session.user.id, receiver_id: activeListing.seller_id, content }) });
input.value = ''; await loadMessages();
}

updateAuthUI();
loadListings();
