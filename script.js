/* --- 1. CONFIGURATION SUPABASE --- */
// ⚠️ REMETTRE VOS CLÉS ICI
    const SUPABASE_URL = 'https://fxyijqmopezjrwymnlst.supabase.co';
    const SUPABASE_KEY = 'sb_publishable_bAwvoYQe0pRFi91SCRe4Xg_pI7mDJLA';

const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

/* --- DATA --- */
const defaultReserved = { villa: [], studio: [] };

const data = {
    villa: { title: "Le Gecko", location: "Rez de chaussée", price: 60, desc: "Un studio charmant entre terre et mer.", photos: ["https://images.unsplash.com/photo-1564013799919-ab600027ffc6?w=800","https://images.unsplash.com/photo-1576013551627-0cc20b96c2a7?w=800"], reservedDates: [], currentPhotoIndex: 0 },
    studio: { title: "La Cigale", location: "1er étage", price: 90, desc: "T2 spacieux entre terre et mer.", photos: ["https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=800","https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=800"], reservedDates: [], currentPhotoIndex: 0 }
};

let selectedStart = null, selectedEnd = null, currentLogementId = null, displayedDate = new Date(); 
// Gestion mémoire utilisateur
let savedUser = localStorage.getItem('site_user');
let user = savedUser ? JSON.parse(savedUser) : { isLoggedIn: false, firstname: "", lastname: "", email: "", phone: "" };

/* --- INIT --- */
document.getElementById('img-villa').src = data.villa.photos[0];
document.getElementById('img-studio').src = data.studio.photos[0];
checkCookieConsent();
updateAllRatings();

// Vérification connexion au démarrage
if(user.isLoggedIn) {
    if(user.email === "tonyflr1@gmail.com") {
        document.getElementById('admin-btn-container').style.display = 'flex';
    }
    checkAdminNotifs();
}

/* --- NAVIGATION --- */
function hideAll() {
    document.getElementById('home-view').style.display = 'none';
    document.getElementById('detail-view').style.display = 'none';
    document.getElementById('account-view').style.display = 'none';
    document.getElementById('admin-view').style.display = 'none';
    document.querySelector('footer').style.display = 'block';
}

function goHome() { hideAll(); document.getElementById('home-view').style.display='block'; updateAllRatings(); }
function openAccountView() { hideAll(); document.getElementById('account-view').style.display='block'; updateAccountUI(); }

function openAdminView() { 
    hideAll(); 
    document.getElementById('admin-view').style.display='block'; 
    loadAdminBookings(); 
}

async function openDetail(id) { 
    hideAll(); 
    document.getElementById('detail-view').style.display='block'; 
    window.scrollTo(0,0);
    currentLogementId = id; selectedStart=null; selectedEnd=null; updateTotalDisplay(); displayedDate = new Date();
    
    document.getElementById('detail-title').innerText = data[id].title;
    document.getElementById('detail-loc').innerText = data[id].location;
    document.getElementById('detail-price').innerText = data[id].price;
    document.getElementById('detail-desc').innerText = data[id].desc;
    document.getElementById('detail-main-img').src = data[id].photos[0];
    
    loadReviews(id);
    await syncCalendarDates(id);
    renderCalendar();
}

/* --- LOGIQUE CALENDRIER --- */
async function syncCalendarDates(id) {
    data[id].reservedDates = [...defaultReserved[id]];
    const targetTitle = data[id].title;
    
    const { data: serverBookings } = await supabase
        .from('bookings')
        .select('booked_days')
        .eq('title', targetTitle)
        .neq('status', 'Refusé');

    if (serverBookings) {
        serverBookings.forEach(booking => {
            if (booking.booked_days) data[id].reservedDates.push(...booking.booked_days);
        });
    }
}

function changeMonth(step) { displayedDate.setMonth(displayedDate.getMonth()+step); renderCalendar(); }

function renderCalendar() {
    const wrap = document.getElementById('calendar-wrapper'); wrap.innerHTML="";
    document.getElementById('current-month-display').innerText = displayedDate.toLocaleDateString('fr-FR', {month:'long', year:'numeric'});
    const year=displayedDate.getFullYear(), month=displayedDate.getMonth(), days=new Date(year, month+1, 0).getDate();
    
    for(let d=1; d<=days; d++) {
        let box=document.createElement('div'); box.className='day'; box.innerText=d;
        let dateObj = new Date(year, month, d);
        
        if(dateObj < new Date().setHours(0,0,0,0)) box.classList.add('past');
        else if(data[currentLogementId].reservedDates.includes(d) && month===new Date().getMonth()) box.classList.add('booked');
        else {
            box.classList.add('free');
            if(selectedStart===d || selectedEnd===d) box.classList.add('selected-endpoint');
            if(selectedStart && selectedEnd && d>selectedStart && d<selectedEnd) box.classList.add('in-range');
            
            box.onclick=()=>{ 
                if(!selectedStart || (selectedStart && selectedEnd)) {selectedStart=d; selectedEnd=null;} 
                else if(d<selectedStart) {selectedStart=d; selectedEnd=null;} else selectedEnd=d; 
                renderCalendar(); updateTotalDisplay(); 
            }
        }
        wrap.appendChild(box);
    }
}

function updateTotalDisplay() {
    if(selectedStart && selectedEnd) {
        document.getElementById('total-block').style.display='block';
        document.getElementById('nights-count').innerText = (selectedEnd-selectedStart) + " nuits";
        document.getElementById('total-price-display').innerText = ((selectedEnd-selectedStart)*data[currentLogementId].price) + " €";
    } else document.getElementById('total-block').style.display='none';
}

/* --- AUTHENTIFICATION --- */
function handleLogin() {
    const mail = document.getElementById('login-email').value;
    if(mail.length < 3) return alert("Email invalide");
    
    user.isLoggedIn = true; user.email = mail;
    
    if(user.email === "tonyflr1@gmail.com") { 
        user.firstname = "Admin"; 
        document.getElementById('admin-btn-container').style.display = 'flex';
        alert("Mode Admin Activé !");
    } else { 
        user.firstname = "Client"; 
        document.getElementById('admin-btn-container').style.display = 'none'; 
        alert("Connexion réussie");
    }
    
    localStorage.setItem('site_user', JSON.stringify(user));
    updateAccountUI();
}

function handleLogout() { 
    localStorage.removeItem('site_user'); 
    user = { isLoggedIn: false }; 
    document.getElementById('login-email').value=""; 
    document.getElementById('admin-btn-container').style.display='none'; 
    openAccountView(); 
}

function saveProfile() { 
    user.firstname = document.getElementById('user-firstname').value; 
    user.lastname = document.getElementById('user-lastname').value; 
    user.phone = document.getElementById('user-phone').value; 
    localStorage.setItem('site_user', JSON.stringify(user)); 
    alert("Profil mis à jour !"); 
}

/* --- RESERVATIONS & ADMIN --- */
async function confirmBooking() {
    if(!user.isLoggedIn) { alert("Connectez-vous"); openAccountView(); return; }
    
    let daysList = []; 
    for(let i=selectedStart; i<selectedEnd; i++) daysList.push(i);
    
    const targetTitle = data[currentLogementId].title;

    const { error } = await supabase.from('bookings').insert({
        title: targetTitle, 
        dates: `Du ${selectedStart} au ${selectedEnd}`, 
        price: ((selectedEnd-selectedStart)*data[currentLogementId].price) + " €",
        client_name: (document.getElementById('user-firstname').value || user.firstname), 
        client_email: user.email, 
        client_phone: document.getElementById('user-phone').value,
        status: "En attente", 
        img: data[currentLogementId].photos[0], 
        booked_days: daysList
    });

    if(!error) { 
        alert("Demande envoyée !"); 
        checkAdminNotifs(); 
        openAccountView(); 
    } else { 
        alert("Erreur: "+error.message); 
    }
}

async function updateAccountUI() {
    if(user.isLoggedIn) {
        document.getElementById('login-section').style.display='none'; 
        document.getElementById('profile-section').style.display='block';
        document.getElementById('user-email').value = user.email; 
        document.getElementById('user-firstname').value = user.firstname || "";
        document.getElementById('header-account-btn').innerHTML = '<i class="fas fa-user-check"></i> ' + (user.firstname || "Compte");
        
        const { data: bookings } = await supabase.from('bookings').select('*').eq('client_email', user.email);
        
        let html = ""; 
        if(bookings && bookings.length > 0) {
            bookings.forEach(b => {
                let badge = b.status === "En attente" ? "pending" : (b.status === "Confirmé" ? "confirmed" : "refused");
                let btn = (b.status === "Confirmé" && !b.rating) ? `<button class="btn-rate" onclick="openReviewModal(${b.id})">Laisser un avis</button>` : "";
                
                html += `<div class="history-card">
                            <div style="display:flex; gap:10px;">
                                <img src="${b.img}" class="history-img">
                                <div>
                                    <strong>${b.title}</strong><br>
                                    <small>${b.dates}</small><br>
                                    <span class="status-badge status-${badge}">${b.status}</span>
                                </div>
                            </div>
                            <div style="text-align:right; margin-top:5px;">${btn}</div>
                         </div>`;
            });
        } else {
            html = "<p style='text-align:center; color:#666;'>Aucune réservation.</p>";
        }
        document.getElementById('booking-history').innerHTML = html;
    } else { 
        document.getElementById('login-section').style.display='block'; 
        document.getElementById('profile-section').style.display='none';
        document.getElementById('header-account-btn').innerHTML = '<i class="fas fa-user-circle"></i> Mon Compte';
    }
}

async function loadAdminBookings() {
    const list = document.getElementById('admin-list');
    
    const { data: bookings, error } = await supabase
        .from('bookings')
        .select('*')
        .eq('status', 'En attente');

    if(error) {
        console.error(error);
        list.innerHTML = "<p>Erreur de chargement.</p>";
        return;
    }

    if(!bookings || bookings.length === 0) {
        list.innerHTML = "<p style='text-align:center; color:#666;'>Aucune demande en attente.</p>";
    } else {
        let html = "";
        bookings.forEach(b => {
            html += `<div class="admin-card">
                        <h3>${b.title}</h3>
                        <p>${b.dates} - <strong>${b.price}</strong></p>
                        <div class="admin-client-info">
                            Client: ${b.client_name}<br>
                            Email: ${b.client_email}<br>
                            Tel: ${b.client_phone}
                        </div>
                        <div class="admin-actions">
                            <button class="btn-refuse" onclick="refuseBooking(${b.id})">Refuser</button>
                            <button class="btn-validate" onclick="validateBooking(${b.id})">Valider</button>
                        </div>
                     </div>`;
        });
        list.innerHTML = html;
    }
}

async function validateBooking(id) { 
    await supabase.from('bookings').update({ status: "Confirmé" }).eq('id', id); 
    alert("Validé !"); 
    loadAdminBookings(); 
    checkAdminNotifs(); 
}

async function refuseBooking(id) { 
    await supabase.from('bookings').update({ status: "Refusé" }).eq('id', id); 
    alert("Refusé."); 
    loadAdminBookings(); 
    checkAdminNotifs(); 
}

async function checkAdminNotifs() { 
    const { count } = await supabase
        .from('bookings')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'En attente');
        
    const badge = document.getElementById('admin-notif');
    if (count > 0) {
        badge.innerText = count;
        badge.style.display = 'flex';
    } else {
        badge.style.display = 'none';
    }
}

/* --- AVIS & LIGHTBOX --- */
let bookingToReviewId = null;
function openReviewModal(id) { bookingToReviewId = id; document.getElementById('review-modal').style.display = 'flex'; }
function closeReviewModal() { document.getElementById('review-modal').style.display = 'none'; }

async function submitReview() {
    const score = document.getElementById('review-score').value; 
    const comment = document.getElementById('review-comment').value;
    
    await supabase.from('bookings').update({ rating: score, review_text: comment }).eq('id', bookingToReviewId);
    
    alert("Merci !"); 
    closeReviewModal(); 
    updateAccountUI();
}

async function loadReviews(id) {
    const { data: reviews } = await supabase.from('bookings').select('rating, review_text, client_name').eq('title', data[id].title).not('rating', 'is', null);
    
    let html = ""; 
    let total = 0;
    
    if (reviews && reviews.length > 0) { 
        reviews.forEach(r => { 
            total += r.rating; 
            html += `<div class="review-item">
                        <div class="review-header">
                            <span>${r.client_name}</span>
                            <span style="color:#ff385c;">${"★".repeat(r.rating)}</span>
                        </div>
                        <div class="review-text">${r.review_text}</div>
                     </div>`; 
        }); 
        document.getElementById('avg-rating').innerText = (total/reviews.length).toFixed(1); 
        document.getElementById('review-count').innerText = reviews.length; 
    } else { 
        document.getElementById('avg-rating').innerText = "Nouveau"; 
        document.getElementById('review-count').innerText = "0"; 
        html = "<p style='color:#888;'>Aucun commentaire pour le moment.</p>"; 
    }
    document.getElementById('reviews-list').innerHTML = html;
}

async function updateAllRatings() {
    ['villa', 'studio'].forEach(async (key) => {
        const { data: r } = await supabase.from('bookings').select('rating').eq('title', data[key].title).not('rating', 'is', null);
        if(r && r.length > 0) { 
            let t=0; r.forEach(x=>t+=x.rating); 
            document.getElementById('rating-'+key).innerText = (t/r.length).toFixed(1); 
        } else {
            document.getElementById('rating-'+key).innerText = "--";
        }
    });
}

// Lightbox
let currentLbId=null, currentLbIndex=0;
function openLightbox(id) { currentLbId=id; currentLbIndex=0; updateLb(); document.getElementById('lightbox').style.display='flex'; }
function closeLightbox() { document.getElementById('lightbox').style.display='none'; }
function changeLightboxSlide(d) { 
    currentLbIndex+=d; 
    const p=data[currentLbId].photos; 
    if(currentLbIndex<0) currentLbIndex=p.length-1; 
    if(currentLbIndex>=p.length) currentLbIndex=0; 
    updateLb(); 
}
function updateLb() { 
    document.getElementById('lightbox-img').src=data[currentLbId].photos[currentLbIndex]; 
    document.getElementById('lightbox-caption').innerText=`${data[currentLbId].title} (${currentLbIndex+1}/${data[currentLbId].photos.length})`; 
}

// Keydown
document.addEventListener('keydown', function(event) {
    if (document.getElementById('lightbox').style.display === 'flex') {
        if (event.key === "Escape") closeLightbox();
        if (event.key === "ArrowLeft") changeLightboxSlide(-1);
        if (event.key === "ArrowRight") changeLightboxSlide(1);
    }
});

// Cookies
function checkCookieConsent() { if(!localStorage.getItem('cookie_consent')) document.getElementById('cookie-banner').style.display='flex'; }
function handleCookies(a) { localStorage.setItem('cookie_consent', a?'yes':'no'); document.getElementById('cookie-banner').style.display='none'; }