/* =========================================
   1. CONFIGURATION SUPABASE
   ========================================= */
const SUPABASE_URL = 'https://fxyijqmopezjrwymnlst.supabase.co';
const SUPABASE_KEY = 'sb_publishable_bAwvoYQe0pRFi91SCRe4Xg_pI7mDJLA';
const supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

/* =========================================
   2. STATE (DONNÉES GLOBALES)
   ========================================= */
const state = {
    // Données des logements
    data: {
        villa: { 
            id: 'villa',
            title: "Le Gecko", 
            location: "Rez de chaussée", 
            price: 60, 
            desc: "Un studio charmant entre terre et mer, idéal pour les couples.", 
            photos: ["https://images.unsplash.com/photo-1564013799919-ab600027ffc6?w=800","https://images.unsplash.com/photo-1576013551627-0cc20b96c2a7?w=800"], 
            reservedDates: [] 
        },
        studio: { 
            id: 'studio',
            title: "La Cigale", 
            location: "1er étage", 
            price: 90, 
            desc: "T2 spacieux avec vue imprenable, parfait pour les familles.", 
            photos: ["https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?w=800","https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?w=800"], 
            reservedDates: [] 
        }
    },
    // Utilisateur connecté
    user: JSON.parse(localStorage.getItem('site_user')) || { isLoggedIn: false, firstname: "", lastname: "", email: "", phone: "" },
    
    // Données spécifiques à l'Admin (Calendrier de blocage)
    admin: {
        displayedDate: new Date(),
        start: null,
        end: null
    },

    // Variables temporaires de fonctionnement
    currentLogementId: null,
    currentDetailPhotoIndex: 0,
    booking: { start: null, end: null },
    displayedDate: new Date(),
    lightbox: { id: null, index: 0 },
    tempReviewId: null
};

/* =========================================
   3. DOM ELEMENTS (CACHE)
   ========================================= */
const views = {
    home: document.getElementById('home-view'),
    detail: document.getElementById('detail-view'),
    profile: document.getElementById('profile-view'),
    bookings: document.getElementById('bookings-view'),
    admin: document.getElementById('admin-view')
};

/* =========================================
   4. INITIALISATION (DÉMARRAGE)
   ========================================= */
document.addEventListener('DOMContentLoaded', () => {
    console.log("Application démarrée.");
    renderListings(); 
    checkCookieConsent();
    updateAllRatings();
    setupEventListeners(); 
    checkAuthOnLoad();
});

/* =========================================
   5. NAVIGATION & VUES
   ========================================= */
async function switchView(viewName) {
    // 1. On cache toutes les vues
    Object.values(views).forEach(el => { 
        if(el) el.classList.add('hidden'); 
    });
    
    // 2. Gestion du Footer et Menu
    document.querySelector('footer').style.display = 'block';
    const menu = document.getElementById('dropdown-menu');
    if(menu) menu.classList.add('hidden');

    // 3. Affichage de la vue demandée
    if (viewName === 'home') {
        if(views.home) views.home.classList.remove('hidden');
        updateAllRatings();
    } 
    else if (viewName === 'profile') {
        if(views.profile) views.profile.classList.remove('hidden');
        updateAccountUI(); 
    } 
    else if (viewName === 'bookings') {
        // Sécurité : Si pas connecté, on renvoie au profil
        if (!state.user.isLoggedIn) {
            switchView('profile');
            alert("Veuillez vous connecter pour voir vos réservations.");
            return;
        }
        if(views.bookings) views.bookings.classList.remove('hidden');
        loadUserBookings(); 
    } 
    else if (viewName === 'admin') {
        if(views.admin) views.admin.classList.remove('hidden');
        loadAdminBookings();
        
        // Chargement du calendrier Admin
        const selectBox = document.getElementById('admin-block-id');
        if(selectBox) {
            await syncCalendarDates(selectBox.value); 
            renderAdminCalendar(); 
        }
    } 
    else if (viewName === 'detail') {
        if(views.detail) views.detail.classList.remove('hidden');
        window.scrollTo(0,0);
    }
}

/* =========================================
   6. AFFICHAGE DES ANNONCES (ACCUEIL)
   ========================================= */
function renderListings() {
    const container = document.getElementById('listings-container');
    if(!container) return;
    container.innerHTML = ''; 

    Object.entries(state.data).forEach(([key, item]) => {
        const card = document.createElement('div');
        card.className = 'listing-card';
        card.innerHTML = `
            <div class="image-container">
                <img src="${item.photos[0]}" class="listing-img">
            </div>
            <div class="listing-info">
                <div style="display:flex; justify-content:space-between;">
                    <h3>${item.title}</h3>
                    <span><i class="fas fa-star" style="font-size:0.8em; color:#ff385c;"></i> <span id="rating-${key}">--</span></span>
                </div>
                <p>${item.desc}</p>
                <div class="price"><strong>${item.price} €</strong> par nuit</div>
            </div>
        `;
        card.addEventListener('click', () => openDetail(key));
        container.appendChild(card);
    });
}

/* =========================================
   7. PAGE DÉTAIL & CALENDRIER CLIENT
   ========================================= */
async function openDetail(id) {
    state.currentLogementId = id;
    state.booking = { start: null, end: null };
    state.currentDetailPhotoIndex = 0;
    state.displayedDate = new Date();
    
    const item = state.data[id];
    
    // Remplissage du HTML
    document.getElementById('detail-title').innerText = item.title;
    document.getElementById('detail-loc').innerText = item.location;
    document.getElementById('detail-price').innerText = item.price;
    document.getElementById('detail-main-img').src = item.photos[0];
    
    // Description (avec sécurité si l'élément n'existe pas encore)
    const descBox = document.getElementById('detail-desc');
    if(descBox) descBox.innerText = item.desc;
    
    updateTotalDisplay();
    switchView('detail');
    
    loadReviews(id);
    await syncCalendarDates(id);
    renderCalendar();
}

function changeDetailSlide(step) {
    const photos = state.data[state.currentLogementId].photos;
    state.currentDetailPhotoIndex += step;
    if(state.currentDetailPhotoIndex < 0) state.currentDetailPhotoIndex = photos.length -1;
    if(state.currentDetailPhotoIndex >= photos.length) state.currentDetailPhotoIndex = 0;
    document.getElementById('detail-main-img').src = photos[state.currentDetailPhotoIndex];
}

async function syncCalendarDates(id) {
    state.data[id].reservedDates = []; 
    const targetTitle = state.data[id].title;
    
    const { data: serverBookings } = await supabase
        .from('bookings')
        .select('booked_days')
        .eq('title', targetTitle)
        .neq('status', 'Refusé');

    if (serverBookings) {
        serverBookings.forEach(booking => {
            if (booking.booked_days) state.data[id].reservedDates.push(...booking.booked_days);
        });
    }
}

function renderCalendar() {
    const wrap = document.getElementById('calendar-wrapper'); 
    if(!wrap) return;
    wrap.innerHTML="";
    
    const dDate = state.displayedDate;
    document.getElementById('current-month-display').innerText = dDate.toLocaleDateString('fr-FR', {month:'long', year:'numeric'});
    
    const year=dDate.getFullYear(), month=dDate.getMonth();
    const daysInMonth=new Date(year, month+1, 0).getDate();
    
    for(let d=1; d<=daysInMonth; d++) {
        let box=document.createElement('div'); 
        box.className='day'; 
        box.innerText=d;
        
        let dateObj = new Date(year, month, d);
        let isPast = dateObj < new Date().setHours(0,0,0,0);
        let isBooked = state.data[state.currentLogementId].reservedDates.includes(d) && month===new Date().getMonth();

        if(isPast) box.classList.add('past');
        else if(isBooked) box.classList.add('booked');
        else {
            box.classList.add('free');
            if(state.booking.start===d || state.booking.end===d) box.classList.add('selected-endpoint');
            if(state.booking.start && state.booking.end && d>state.booking.start && d<state.booking.end) box.classList.add('in-range');
            
            box.onclick = () => selectDate(d);
        }
        wrap.appendChild(box);
    }
}

function selectDate(d) {
    if(!state.booking.start || (state.booking.start && state.booking.end)) {
        state.booking.start=d; state.booking.end=null;
    } else if(d < state.booking.start) {
        state.booking.start=d; state.booking.end=null;
    } else {
        state.booking.end=d;
    }
    renderCalendar(); 
    updateTotalDisplay();
}

function updateTotalDisplay() {
    const totalBlock = document.getElementById('total-block');
    if(state.booking.start && state.booking.end) {
        totalBlock.classList.remove('hidden');
        const nights = state.booking.end - state.booking.start;
        document.getElementById('nights-count').innerText = nights + " nuits";
        document.getElementById('total-price-display').innerText = (nights * state.data[state.currentLogementId].price) + " €";
    } else {
        totalBlock.classList.add('hidden');
    }
}

async function confirmBooking() {
    if(!state.user.isLoggedIn) { alert("Connectez-vous"); switchView('profile'); return; }
    
    let daysList = []; 
    for(let i=state.booking.start; i<state.booking.end; i++) daysList.push(i);
    
    const item = state.data[state.currentLogementId];
    
    const { error } = await supabase.from('bookings').insert({
        title: item.title, 
        dates: `Du ${state.booking.start} au ${state.booking.end}`, 
        price: ((state.booking.end - state.booking.start) * item.price) + " €",
        client_name: (document.getElementById('user-firstname').value || state.user.firstname), 
        client_email: state.user.email, 
        client_phone: document.getElementById('user-phone').value,
        status: "En attente", 
        img: item.photos[0], 
        booked_days: daysList
    });

    if(!error) { 
        alert("Demande envoyée !"); 
        checkAdminNotifs(); 
        switchView('bookings'); 
    } else { 
        alert("Erreur: "+error.message); 
    }
}

/* =========================================
   8. ADMINISTRATION (CALENDRIER & LISTE)
   ========================================= */
function renderAdminCalendar() {
    const wrap = document.getElementById('admin-calendar-wrapper');
    if(!wrap) return;
    wrap.innerHTML="";
    
    const targetId = document.getElementById('admin-block-id').value;
    const dDate = state.admin.displayedDate;
    
    document.getElementById('admin-month-display').innerText = dDate.toLocaleDateString('fr-FR', {month:'long', year:'numeric'});
    
    const year=dDate.getFullYear(), month=dDate.getMonth();
    const daysInMonth=new Date(year, month+1, 0).getDate();
    
    // Dates déjà prises
    const existingBookings = state.data[targetId].reservedDates || [];

    for(let d=1; d<=daysInMonth; d++) {
        let box=document.createElement('div'); 
        box.className='day'; 
        box.innerText=d;
        
        let dateObj = new Date(year, month, d);
        let isPast = dateObj < new Date().setHours(0,0,0,0);
        let isAlreadyBooked = existingBookings.includes(d) && month === new Date().getMonth();

        if(isPast) {
            box.classList.add('past');
        } else if (isAlreadyBooked) {
            box.classList.add('booked');
            box.title = "Déjà réservé";
        } else {
            box.classList.add('free');
            // Sélection ADMIN
            if(state.admin.start === d || state.admin.end === d) box.classList.add('admin-selected');
            if(state.admin.start && state.admin.end && d > state.admin.start && d < state.admin.end) box.classList.add('admin-range');
            
            box.onclick = () => selectAdminDate(d);
        }
        wrap.appendChild(box);
    }
}

function selectAdminDate(d) {
    if(!state.admin.start || (state.admin.start && state.admin.end)) {
        state.admin.start = d; state.admin.end = null;
    } else if(d < state.admin.start) {
        state.admin.start = d; state.admin.end = null;
    } else {
        state.admin.end = d;
    }
    
    const txt = document.getElementById('admin-selection-text');
    if(state.admin.start && state.admin.end) {
        txt.innerText = `Du ${state.admin.start} au ${state.admin.end}`;
        txt.style.color = "#222";
    } else if (state.admin.start) {
        txt.innerText = `Début : le ${state.admin.start} (cliquez sur la fin)`;
    } else {
        txt.innerText = "Aucune date sélectionnée";
    }
    renderAdminCalendar();
}

async function adminBlockDates() {
    const start = state.admin.start;
    const end = state.admin.end;
    
    if(!start || !end) return alert("Veuillez sélectionner une période sur le calendrier.");
    
    let daysList = []; 
    for(let i=start; i<=end; i++) daysList.push(i);
    
    const item = state.data[document.getElementById('admin-block-id').value];
    
    const { error } = await supabase.from('bookings').insert({
        title: item.title, 
        dates: `Fermeture du ${start} au ${end}`, 
        price: "0 €", 
        client_name: "⛔ FERMETURE ADMIN", 
        client_email: state.user.email, 
        client_phone: "Admin",
        status: "Fermé", 
        img: item.photos[0], 
        booked_days: daysList
    });

    if(!error) { 
        alert(`Fermeture validée !`);
        state.admin.start = null; state.admin.end = null;
        document.getElementById('admin-selection-text').innerText = "Aucune date sélectionnée";
        await syncCalendarDates(item.id); 
        renderAdminCalendar();
    } else { 
        alert("Erreur: "+error.message); 
    }
}

async function loadAdminBookings() {
    const list = document.getElementById('admin-list');
    const { data: bookings } = await supabase.from('bookings').select('*').eq('status', 'En attente');

    if(!bookings || bookings.length === 0) {
        list.innerHTML = "<p style='text-align:center; color:#666;'>Aucune demande en attente.</p>";
        return;
    }

    let html = "";
    bookings.forEach(b => {
        html += `<div class="admin-card">
                    <h3>${b.title}</h3>
                    <p>${b.dates} - <strong>${b.price}</strong></p>
                    <div class="admin-client-info">Client: ${b.client_name}<br>Email: ${b.client_email}<br>Tel: ${b.client_phone}</div>
                    <div class="admin-actions">
                        <button class="btn-refuse" onclick="adminAction(${b.id}, 'Refusé')">Refuser</button>
                        <button class="btn-validate" onclick="adminAction(${b.id}, 'Confirmé')">Valider</button>
                    </div>
                 </div>`;
    });
    list.innerHTML = html;
}

async function adminAction(id, status) {
    await supabase.from('bookings').update({ status: status }).eq('id', id);
    alert("Statut mis à jour !");
    loadAdminBookings();
    checkAdminNotifs();
}

async function checkAdminNotifs() { 
    const { count } = await supabase.from('bookings').select('*', { count: 'exact', head: true }).eq('status', 'En attente');
    const badge = document.getElementById('admin-notif');
    if (count > 0) {
        badge.innerText = count;
        badge.classList.remove('hidden');
        badge.style.display = 'flex';
    } else {
        badge.classList.add('hidden');
    }
}

/* =========================================
   9. AUTHENTIFICATION & UTILISATEUR
   ========================================= */
function checkAuthOnLoad() {
    if(state.user.isLoggedIn) {
        if(state.user.email === "tonyflr1@gmail.com") {
            document.getElementById('admin-btn-container').classList.remove('hidden');
            document.getElementById('admin-btn-container').style.display = 'flex';
            checkAdminNotifs();
        }
        updateAccountUI();
    }
}

function handleLogin() {
    const mail = document.getElementById('login-email').value;
    if(mail.length < 3) return alert("Email invalide");
    
    state.user.isLoggedIn = true; 
    state.user.email = mail;
    
    if(state.user.email === "tonyflr1@gmail.com") { 
        state.user.firstname = "Admin"; 
        alert("Mode Admin Activé !");
    } else { 
        state.user.firstname = "Client"; 
        alert("Connexion réussie");
    }
    
    localStorage.setItem('site_user', JSON.stringify(state.user));
    updateAccountUI();
    switchView('home'); 
}

function handleLogout() {
    localStorage.removeItem('site_user');
    state.user = { isLoggedIn: false, firstname: "" };
    document.getElementById('login-email').value="";
    document.getElementById('admin-btn-container').classList.add('hidden');
    document.getElementById('dropdown-menu').classList.add('hidden');
    
    alert("Vous êtes déconnecté.");
    updateAccountUI();
    switchView('profile'); 
}

function updateAccountUI() {
    const btnHtml = document.getElementById('header-account-btn');
    const adminBtn = document.getElementById('admin-btn-container');

    if(state.user.isLoggedIn) {
        document.getElementById('login-section').classList.add('hidden'); 
        document.getElementById('profile-section').classList.remove('hidden');
        
        document.getElementById('user-email').value = state.user.email; 
        document.getElementById('user-firstname').value = state.user.firstname || "";
        
        btnHtml.innerHTML = `<i class="fas fa-user-check" style="color:#28a745;"></i> <span>${state.user.firstname || "Compte"}</span> <i class="fas fa-chevron-down" style="font-size:0.8em; margin-left:5px;"></i>`;
        
        if(state.user.email === "tonyflr1@gmail.com") {
             adminBtn.classList.remove('hidden'); 
             adminBtn.style.display = 'flex';
        } else {
             adminBtn.classList.add('hidden');
        }
        loadUserBookings();
    } else { 
        document.getElementById('login-section').classList.remove('hidden'); 
        document.getElementById('profile-section').classList.add('hidden');
        
        btnHtml.innerHTML = `<i class="fas fa-user-circle"></i> <span>Mon Compte</span>`;
        adminBtn.classList.add('hidden');
    }
}

async function loadUserBookings() {
    const { data: bookings } = await supabase.from('bookings').select('*').eq('client_email', state.user.email);
    let html = ""; 
    if(bookings && bookings.length > 0) {
        bookings.forEach(b => {
            let badge = b.status === "En attente" ? "pending" : (b.status === "Confirmé" ? "confirmed" : "refused");
            let btn = (b.status === "Confirmé" && !b.rating) ? `<button class="btn-rate" data-review-id="${b.id}">Laisser un avis</button>` : "";
            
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
    const historyDiv = document.getElementById('booking-history');
    if(historyDiv) {
        historyDiv.innerHTML = html;
        historyDiv.querySelectorAll('.btn-rate').forEach(btn => {
            btn.addEventListener('click', (e) => {
                openReviewModal(e.target.dataset.reviewId);
            });
        });
    }
}

/* =========================================
   10. AVIS, LIGHTBOX, COOKIES
   ========================================= */
function openReviewModal(id) { 
    state.tempReviewId = id; 
    document.getElementById('review-modal').classList.remove('hidden'); 
    document.getElementById('review-modal').style.display = 'flex';
}

async function submitReview() {
    const score = document.getElementById('review-score').value; 
    const comment = document.getElementById('review-comment').value;
    await supabase.from('bookings').update({ rating: score, review_text: comment }).eq('id', state.tempReviewId);
    alert("Merci !"); 
    document.getElementById('review-modal').classList.add('hidden');
    updateAccountUI();
}

async function loadReviews(id) {
    const { data: reviews } = await supabase.from('bookings').select('rating, review_text, client_name').eq('title', state.data[id].title).not('rating', 'is', null);
    let html = "", total = 0;
    
    if (reviews && reviews.length > 0) { 
        reviews.forEach(r => { 
            total += r.rating; 
            html += `<div class="review-item"><div class="review-header"><span>${r.client_name}</span><span style="color:#ff385c;">${"★".repeat(r.rating)}</span></div><div class="review-text">${r.review_text}</div></div>`; 
        }); 
        document.getElementById('avg-rating').innerText = (total/reviews.length).toFixed(1); 
        document.getElementById('review-count').innerText = reviews.length; 
    } else { 
        document.getElementById('avg-rating').innerText = "Nouveau"; 
        document.getElementById('review-count').innerText = "0"; 
        html = "<p style='color:#888;'>Aucun commentaire.</p>"; 
    }
    const list = document.getElementById('reviews-list');
    if(list) list.innerHTML = html;
}

async function updateAllRatings() {
    Object.values(state.data).forEach(async (item) => {
        const { data: r } = await supabase.from('bookings').select('rating').eq('title', item.title).not('rating', 'is', null);
        if(r && r.length > 0) { 
            let t=0; r.forEach(x=>t+=x.rating); 
            const el = document.getElementById('rating-'+item.id);
            if(el) el.innerText = (t/r.length).toFixed(1); 
        }
    });
}

function openLightbox(id) { 
    state.lightbox.id = id; state.lightbox.index = 0; updateLb(); 
    document.getElementById('lightbox').classList.remove('hidden'); 
    document.getElementById('lightbox').style.display = 'flex'; 
}

function closeLightbox() { 
    document.getElementById('lightbox').classList.add('hidden'); 
    document.getElementById('lightbox').style.display = ''; 
}

function changeLightboxSlide(d) { 
    state.lightbox.index += d; 
    const p = state.data[state.lightbox.id].photos; 
    if(state.lightbox.index < 0) state.lightbox.index = p.length-1; 
    if(state.lightbox.index >= p.length) state.lightbox.index = 0; 
    updateLb(); 
}

function updateLb() { 
    const p = state.data[state.lightbox.id].photos;
    document.getElementById('lightbox-img').src = p[state.lightbox.index]; 
    document.getElementById('lightbox-caption').innerText = `${state.data[state.lightbox.id].title} (${state.lightbox.index+1}/${p.length})`; 
}

function checkCookieConsent() { 
    if(!localStorage.getItem('cookie_consent')) { 
        document.getElementById('cookie-banner').classList.remove('hidden'); 
        document.getElementById('cookie-banner').style.display='flex'; 
    }
}

function handleCookies(a) { 
    localStorage.setItem('cookie_consent', a?'yes':'no'); 
    document.getElementById('cookie-banner').classList.add('hidden'); 
}

/* =========================================
   11. ÉCOUTEURS D'ÉVÉNEMENTS (SETUP)
   ========================================= */
function setupEventListeners() {
    // Navigation Logo
    document.getElementById('logo-btn').addEventListener('click', () => switchView('home'));
    
    // Boutons Retour (Vérification existence)
    const backIds = ['detail-back-btn', 'profile-back-btn', 'bookings-back-btn', 'admin-back-btn'];
    backIds.forEach(id => { 
        const el = document.getElementById(id); 
        if(el) el.addEventListener('click', () => switchView('home')); 
    });

    // Menu Dropdown
    const btnAccount = document.getElementById('header-account-btn');
    const menu = document.getElementById('dropdown-menu');
    if(btnAccount) {
        btnAccount.addEventListener('click', (e) => {
            e.stopPropagation();
            if(!state.user.isLoggedIn) {
                switchView('profile');
            } else {
                menu.classList.toggle('hidden');
            }
        });
    }

    // Fermeture menu au clic extérieur
    document.addEventListener('click', (e) => {
        if (menu && !menu.classList.contains('hidden') && btnAccount && !btnAccount.contains(e.target)) {
            menu.classList.add('hidden');
        }
    });

    // Liens Menu Dropdown
    document.getElementById('menu-home').addEventListener('click', (e) => { e.preventDefault(); switchView('home'); });
    document.getElementById('menu-account').addEventListener('click', (e) => { e.preventDefault(); switchView('profile'); });
    document.getElementById('menu-bookings').addEventListener('click', (e) => { e.preventDefault(); switchView('bookings'); });
    document.getElementById('menu-logout').addEventListener('click', (e) => { e.preventDefault(); handleLogout(); });

    // Footer
    document.getElementById('footer-home-link').addEventListener('click', (e) => { e.preventDefault(); switchView('home'); });
    document.getElementById('footer-account-link').addEventListener('click', (e) => { e.preventDefault(); switchView('profile'); });
    document.getElementById('admin-btn-container').addEventListener('click', () => switchView('admin'));

    // Admin Calendar Nav & Actions
    const btnBlock = document.getElementById('btn-admin-block');
    if(btnBlock) btnBlock.addEventListener('click', adminBlockDates);
    
    const adminPrev = document.getElementById('admin-cal-prev');
    if(adminPrev) adminPrev.addEventListener('click', () => { 
        state.admin.displayedDate.setMonth(state.admin.displayedDate.getMonth()-1); 
        renderAdminCalendar(); 
    });
    
    const adminNext = document.getElementById('admin-cal-next');
    if(adminNext) adminNext.addEventListener('click', () => { 
        state.admin.displayedDate.setMonth(state.admin.displayedDate.getMonth()+1); 
        renderAdminCalendar(); 
    });

    // Changement de logement dans l'Admin
    const selectAdminHousing = document.getElementById('admin-block-id');
    if(selectAdminHousing) {
        selectAdminHousing.addEventListener('change', async (e) => {
            await syncCalendarDates(e.target.value);
            state.admin.start = null; state.admin.end = null;
            renderAdminCalendar();
        });
    }

    // Détail Photos
    document.getElementById('detail-prev-photo').addEventListener('click', (e) => { e.stopPropagation(); changeDetailSlide(-1); });
    document.getElementById('detail-next-photo').addEventListener('click', (e) => { e.stopPropagation(); changeDetailSlide(1); });
    document.getElementById('detail-lightbox-trigger').addEventListener('click', () => openLightbox(state.currentLogementId));
    
    // Calendrier Client Nav
    document.getElementById('cal-prev').addEventListener('click', () => { state.displayedDate.setMonth(state.displayedDate.getMonth()-1); renderCalendar(); });
    document.getElementById('cal-next').addEventListener('click', () => { state.displayedDate.setMonth(state.displayedDate.getMonth()+1); renderCalendar(); });
    
    // Actions générales
    document.getElementById('btn-confirm-booking').addEventListener('click', confirmBooking);
    document.getElementById('btn-login').addEventListener('click', handleLogin);
    
    const btnLogoutProfile = document.getElementById('btn-logout');
    if(btnLogoutProfile) btnLogoutProfile.addEventListener('click', handleLogout);
    
    document.getElementById('btn-save-profile').addEventListener('click', () => {
        state.user.firstname = document.getElementById('user-firstname').value;
        state.user.lastname = document.getElementById('user-lastname').value;
        state.user.phone = document.getElementById('user-phone').value;
        localStorage.setItem('site_user', JSON.stringify(state.user));
        alert("Profil mis à jour !");
        updateAccountUI();
    });

    // Modals Review & Lightbox & Cookies
    document.getElementById('btn-cancel-review').addEventListener('click', () => document.getElementById('review-modal').classList.add('hidden'));
    document.getElementById('btn-submit-review').addEventListener('click', submitReview);
    document.getElementById('lb-close').addEventListener('click', closeLightbox);
    document.getElementById('lb-prev-btn').addEventListener('click', () => changeLightboxSlide(-1));
    document.getElementById('lb-next-btn').addEventListener('click', () => changeLightboxSlide(1));
    document.getElementById('cookie-no').addEventListener('click', () => handleCookies(false));
    document.getElementById('cookie-yes').addEventListener('click', () => handleCookies(true));
}