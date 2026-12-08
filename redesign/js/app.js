const firebaseConfig = {
            apiKey: "AIzaSyDLHENaXTeorjL87sExB1EJrH7mrEnNYOA",
            authDomain: "timetable-titus.firebaseapp.com",
            projectId: "timetable-titus",
            storageBucket: "timetable-titus.firebasestorage.app",
            messagingSenderId: "199146911555",
            appId: "1:199146911555:web:5d9436d716dfc6de7361f6",
            measurementId: "G-JQ02VEC325"
        };
firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();

           firebase.firestore().settings({
    cacheSizeBytes: firebase.firestore.CACHE_SIZE_UNLIMITED,
    experimentalAutoDetectLongPolling: true
});
firebase.firestore().enablePersistence({ synchronizeTabs: true })
    .catch(err => console.warn('Persistence:', err));

// Settings/main is needed by several loaders at startup; merge concurrent reads into one request.
let _settingsMainInFlight = null;
function fetchSettingsMain() {
    if (!_settingsMainInFlight) {
        _settingsMainInFlight = db.collection('Settings').doc('main').get().finally(() => {
            _settingsMainInFlight = null;
        });
    }
    return _settingsMainInFlight;
}
           
        const productsContainer = document.getElementById('products-container');
        const cartItemsList = document.getElementById('cart-items');
        const cartSubtotalElement = document.getElementById('cart-subtotal');
        const shippingCostElement = document.getElementById('shipping-cost');
        const cartTotalElement = document.getElementById('cart-total');
        const shippingInfoElement = document.getElementById('shipping-info');
        const checkoutForm = document.getElementById('checkout-form');
        const cartToggleButton = document.getElementById('cart-toggle-button');
        const cartContainer = document.getElementById('cart-container');
        const productModal = document.getElementById('product-modal');
        const modalProductImage = document.getElementById('modal-product-image');
        const modalProductTitle = document.getElementById('modal-product-title');
        const modalProductPrice = document.getElementById('modal-product-price');
        const modalProductDescription = document.getElementById('modal-product-description');
        const closeProductModalBtn = document.querySelector('.close-product-modal');
        const modalAddToCartBtn = document.getElementById('modal-add-to-cart');
        const customOptionsContainer = document.getElementById('custom-options-container');
        const couponInput = document.getElementById('coupon-input');
        const applyCouponBtn = document.getElementById('apply-coupon-btn');
        const couponMessage = document.getElementById('coupon-message');
        const contactForm = document.getElementById('contact-form');
        const announcementBar = document.querySelector('.announcement-text');
        const cartCountBadge = document.querySelector('.cart-count');

let cart = [];
        let products = [];
        let categories = [];
        let settings = null;
        const imageCache = new Map();

        // Resize + WebP through an image CDN so phones don't download full-size originals.
        // Every <img> keeps the original in data-orig and falls back to it if the CDN fails.
        const IMG_PROXY = 'https://wsrv.nl/';
        function imgUrl(u, w) {
            if (!u || !/^https?:\/\//i.test(u) || u.indexOf(IMG_PROXY) === 0 || (window.VIPDB_URL && u.indexOf(window.VIPDB_URL) === 0)) return u; // wsrv.nl cannot resolve the NAS (ts.net) address
            return IMG_PROXY + '?url=' + encodeURIComponent(u) + '&w=' + w + '&output=webp&q=78&we';
        }
        function preloadImage(url) {
            url = imgUrl(url, 480);
            if (!url || imageCache.has(url)) return;
            const img = new Image();
            img.onload = () => imageCache.set(url, url);
            img.onerror = () => {};
            img.src = url;
        }

        // Only warm the first main product images, a few at a time when the browser is idle.
        // Preloading every size chart / option image at once saturated the connection and delayed everything else.
        function preloadAllProductImages(productList) {
            const urls = productList.map(p => p.image).filter(Boolean).slice(0, 8);
            const run = () => {
                urls.splice(0, 4).forEach(preloadImage);
                if (urls.length) setTimeout(schedule, 400);
            };
            const schedule = () => ('requestIdleCallback' in window)
                ? requestIdleCallback(run, { timeout: 2000 })
                : setTimeout(run, 300);
            setTimeout(schedule, 1500);
        }
        let appliedCoupon = null;
        let currentModalProductId = null;
        let currentProductOptions = {};
        let currentProductPrice = 0;
        let subtotal = 0;
        let shippingCost = 0;
        let total = 0;
        let announcements = [];
        let currentAnnouncementIndex = 0;
        let currentCategoryFilter = 'all';
        let currentSubCategoryFilter = '';
        let couponLockedOptions = null;
        let isCouponProduct = false;
        let cartOpen = false;
        let currentClubMember = null;
        let clubModalOpen = false;
        let pointsToUse = 0;
        let pointsDiscount = 0;
let giftSelectedAmount = 0;
        let giftSenderData = {};
        let giftRecipientData = {};
        let giftDeliveryMethod = '';
let giftCurrentStep = 1;
        let appliedGiftCard = null;
        let pendingGiftLinksToShow = [];
        let pendingGiftLinkIndex = 0;


           const ADMIN_PHONE_MAP = {
    'admin1': '0534818358',
    'admin2': '0552724255'
};


function detectAdminCodeFromUrl() {
    const hash = window.location.hash.toLowerCase();
    const cleanHash = hash.replace('#', '').trim();
    if (Object.prototype.hasOwnProperty.call(ADMIN_PHONE_MAP, cleanHash)) {
        return cleanHash;
    }
    return null;
}

let ADMIN_MODE_CODE = detectAdminCodeFromUrl();

function isAdminMode() {
    return ADMIN_MODE_CODE !== null;
}

function isAdminClubMember() {
    if (!ADMIN_MODE_CODE || !currentClubMember) return false;
    const allowedPhone = ADMIN_PHONE_MAP[ADMIN_MODE_CODE];
    return currentClubMember.phone === allowedPhone;
}

function isAdminCheckoutActive() {
    return isAdminMode() && isAdminClubMember();
}

        // ===== MOBILE NAV HELPERS =====
        function setMobileActive(btnId) {
            document.querySelectorAll('.mobile-nav-btn').forEach(b => b.classList.remove('active'));
            const btn = document.getElementById(btnId);
            if (btn) btn.classList.add('active');
        }

        function focusMobileSearch() {
            const input = document.getElementById('global-search-input');
            if (input) {
                input.scrollIntoView({ behavior: 'smooth', block: 'center' });
                setTimeout(() => input.focus(), 300);
            }
        }

        function updateMobileCartBadge() {
            const badge = document.getElementById('mob-cart-badge');
            if (!badge) return;
            const count = cart.reduce((s, i) => s + i.quantity, 0);
            badge.textContent = count;
            badge.classList.toggle('visible', count > 0);
        }

function withTimeout(promise, ms = 10000) {
    return Promise.race([
        promise,
        new Promise((_, reject) =>
            setTimeout(() => reject(new Error('timeout')), ms)
        )
    ]);
}

function clearCart() {
    if (!confirm('האם לנקות את העגלה?')) return;
    
    cart = [];
    appliedCoupon = null;
    appliedGiftCard = null;
    pointsToUse = 0;
    pointsDiscount = 0;
    
    couponInput.value = '';
    couponInput.disabled = false;
    applyCouponBtn.disabled = false;
    couponMessage.innerHTML = '';
    
    const pointsSlider = document.getElementById('points-slider');
    if (pointsSlider) pointsSlider.value = pointsSlider.min || 10;
    
    localStorage.removeItem('vipshirts_cart');
    localStorage.removeItem('vipshirts_coupon');
    
    updateCartDisplay();
}
        
        function getProductCategories(product) {
            if (Array.isArray(product.categories) && product.categories.length > 0) {
                return product.categories;
            }
            if (product.category) {
                return [product.category];
            }
            return [];
        }

        function productInCategory(product, cat) {
            return getProductCategories(product).includes(cat);
        }

        // ===== ENHANCED CART TOGGLE WITH BUTTON STATE CHANGE =====
        function setModalImage(url) {
            modalProductImage.classList.remove('img-loaded');
            modalProductImage.dataset.orig = url || '';
            modalProductImage.dataset.failed = '';
            modalProductImage.src = imgUrl(url, 900);
        }
        function updateCartButton() {
            const btn = document.getElementById('cart-toggle-button');
            if (btn) {
                if (cartOpen) {
                    btn.classList.add('cart-open-state');
                    btn.innerHTML = '<span class="close-icon">✕</span>';
                } else {
                    btn.classList.remove('cart-open-state');
                    const itemCount = cart.reduce((sum, item) => sum + item.quantity, 0);
                    if (itemCount > 0) {
                        btn.innerHTML = `<span class="cart-icon">🛒</span><span class="cart-count">${itemCount}</span>`;
                    } else {
                        btn.innerHTML = `<span class="cart-icon">🛒</span><span class="cart-text">עגלת קניות</span>`;
                    }
                }
            }
            updateMobileCartBadge();
        }

        let paypalLoaded = false;

function loadPayPalSDK() {
    if (paypalLoaded || window.paypal) {
        paypalLoaded = true;
        return Promise.resolve();
    }
    return new Promise(resolve => {
        const s = document.createElement('script');
        s.src = 'https://www.paypal.com/sdk/js?client-id=AcvNAO7_IAc9jQw98w56c_oLCYgNofTqSzLQiFSy1JcC77TRkbQdoxIjlgixjyo5NYKPFdkqV9ZXNn4I&currency=ILS';
        s.onload = () => { paypalLoaded = true; resolve(); };
        document.head.appendChild(s);
    });
}

function openCart() {
    const container = document.getElementById('cart-container');
    if (!container) return;
    cartOpen = true;
    container.classList.add('open');
    document.body.classList.add('cart-open');
    const backdrop = document.getElementById('cart-backdrop');
    if (backdrop) backdrop.classList.add('visible');
    updateCartButton();
    loadPayPalSDK().then(() => {
        if (typeof renderPayPalButton === 'function') renderPayPalButton();
    });
}

        function closeCart() {
            const container = document.getElementById('cart-container');
            if (!container) return;
            cartOpen = false;
            container.classList.remove('open');
            document.body.classList.remove('cart-open');
            const backdrop = document.getElementById('cart-backdrop');
            if (backdrop) backdrop.classList.remove('visible');
            updateCartButton();
        }

        function toggleCart() {
            if (cartOpen) closeCart();
            else openCart();
        }

        cartToggleButton.addEventListener('click', toggleCart);
        document.getElementById('cart-close-btn').addEventListener('click', closeCart);

        async function loadClubMember() {
            const memberData = localStorage.getItem('vipshirts_club_member');
            if (memberData) {
                try {
                    const member = JSON.parse(memberData);
                    const memberDoc = await db.collection('ClubMembers').doc(member.id).get();
                    if (memberDoc.exists) {
                        currentClubMember = { id: memberDoc.id, ...memberDoc.data() };
                        updateClubButton();
                        updateClubModal();
                        return true;
                    } else {
                        localStorage.removeItem('vipshirts_club_member');
                    }
                } catch (e) {
                    localStorage.removeItem('vipshirts_club_member');
                }
            }
            return false;
        }

        function saveClubMember() {
            if (currentClubMember) {
                localStorage.setItem('vipshirts_club_member', JSON.stringify(currentClubMember));
            } else {
                localStorage.removeItem('vipshirts_club_member');
            }
        }

        function updateClubButton() {
            const clubButton = document.getElementById('club-toggle-button');
            const label = currentClubMember ? currentClubMember.name.split(' ')[0] : 'מועדון VIP';
            clubButton.innerHTML = '<span class="club-icon"><img src="account.png" alt="חבר מועדון" class="club-icon-img"></span><span class="club-text"></span>';
            clubButton.querySelector('.club-text').textContent = label; // textContent: avoids HTML injection via member name
        }

function updateClubModal() {
    const guestView = document.getElementById('club-guest-view');
    const memberView = document.getElementById('club-member-view');
    const modalTitle = document.getElementById('club-modal-title');

    if (currentClubMember) {
        guestView.style.display = 'none';
        memberView.style.display = 'block';
        modalTitle.textContent = `שלום ${currentClubMember.name.split(' ')[0]}!`;
        
        document.getElementById('member-points').textContent = currentClubMember.points || 0;
        document.getElementById('member-points-value').textContent = (currentClubMember.points || 0).toFixed(2);
        
        document.getElementById('profile-name').value = currentClubMember.name || '';
        document.getElementById('profile-email').value = currentClubMember.email || '';
        document.getElementById('profile-phone').value = currentClubMember.phone || '';
        
        if (currentClubMember.address) {
            const addressParts = currentClubMember.address.split(',').map(p => p.trim());
            
            if (addressParts.length >= 3) {
                const streetHouse = addressParts[0].trim();
                const houseMatch = streetHouse.match(/\s+(\d+[א-ת]?)$/);
                
                if (houseMatch) {
                    document.getElementById('profile-address-house').value = houseMatch[1];
                    document.getElementById('profile-address-street').value = streetHouse.replace(/\s+\d+[א-ת]?$/, '').trim();
                } else {
                    document.getElementById('profile-address-street').value = streetHouse;
                    document.getElementById('profile-address-house').value = '';
                }
                
                document.getElementById('profile-address-city').value = addressParts[1] || '';
                
                const countryZip = addressParts[2].trim().split(/\s+/);
                const lastPart = countryZip[countryZip.length - 1];
                
                if (lastPart && /^\d+$/.test(lastPart)) {
                    document.getElementById('profile-address-zip').value = lastPart;
                    document.getElementById('profile-address-country').value = countryZip.slice(0, -1).join(' ') || 'ישראל';
                } else {
                    document.getElementById('profile-address-zip').value = '';
                    document.getElementById('profile-address-country').value = addressParts[2] || 'ישראל';
                }
            }
        } else {
            document.getElementById('profile-address-street').value = '';
            document.getElementById('profile-address-house').value = '';
            document.getElementById('profile-address-city').value = '';
            document.getElementById('profile-address-zip').value = '';
            document.getElementById('profile-address-country').value = 'ישראל';
        }
        
        loadMemberOrders();
    } else {
        guestView.style.display = 'block';
        memberView.style.display = 'none';
        modalTitle.textContent = 'מועדון VIP';
    }
    
    refreshMailingStatusUI();
    updateCheckoutForm();
    updatePointsUsage();
}


async function loadMemberOrders() {
    const ordersList = document.getElementById('member-orders-list');
    if (!currentClubMember) return;
    
    try {
        ordersList.innerHTML = '<p style="text-align: center; color: #999;">טוען הזמנות...</p>';
        
        const ordersSnapshot = await db.collection('orders')
            .where('clubMemberId', '==', currentClubMember.id)
            .get();
        
        if (ordersSnapshot.empty) {
            ordersList.innerHTML = '<p style="text-align: center; color: #999;">אין הזמנות עדיין</p>';
            return;
        }

        const sortedOrders = ordersSnapshot.docs
            .map(doc => ({ id: doc.id, ...doc.data() }))
            .sort((a, b) => {
                const dateA = a.orderDate ? a.orderDate.toDate() : new Date(0);
                const dateB = b.orderDate ? b.orderDate.toDate() : new Date(0);
                return dateB - dateA;
            });
        
        ordersList.innerHTML = '';
        
        sortedOrders.forEach(order => {
            const orderDate = order.orderDate ? new Date(order.orderDate.toDate()).toLocaleDateString('he-IL') : 'לא ידוע';
            const statusClass = order.completed ? 'completed' : 'pending';
            const statusText = order.completed ? 'הושלם' : 'בטיפול';
            const amount = (order.totalAmount && typeof order.totalAmount === 'number') 
                ? order.totalAmount.toFixed(2) 
                : '0.00';
            const itemsText = (Array.isArray(order.items)) 
                ? order.items.map(item => `${item.quantity}x ${item.productName || item.name || 'מוצר'}`).join(', ')
                : 'אין פירוט פריטים';
            
            const orderHTML = `
                <div class="club-order-item">
                    <div class="club-order-header">
                        <span class="club-order-date">${orderDate}</span>
                        <span class="club-order-total">₪${amount}</span>
                    </div>
                    <div class="club-order-items">${itemsText}</div>
                    <span class="club-order-status ${statusClass}">${statusText}</span>
                </div>
            `;
            ordersList.insertAdjacentHTML('beforeend', orderHTML);
        });

    } catch (error) {
        console.error('Error loading orders:', error);
        ordersList.innerHTML = `<p style="text-align: center; color: #ff3d2e;">שגיאה בטעינת הזמנות: ${error.message}</p>`;
    }
}

function updateCheckoutForm() {
    const joinClubSection = document.getElementById('join-club-section');
    
    if (currentClubMember) {
        document.getElementById('name').value = currentClubMember.name || '';
        document.getElementById('email').value = currentClubMember.email || '';
        document.getElementById('phone').value = currentClubMember.phone || '';
        
        if (currentClubMember.address) {
            const addressParts = currentClubMember.address.split(',').map(p => p.trim());
            
            if (addressParts.length >= 3) {
                const streetHouse = addressParts[0].trim();
                const houseMatch = streetHouse.match(/\s+(\d+[א-ת]?)$/);
                
                if (houseMatch) {
                    document.getElementById('address-house').value = houseMatch[1];
                    document.getElementById('address-street').value = streetHouse.replace(/\s+\d+[א-ת]?$/, '').trim();
                } else {
                    document.getElementById('address-street').value = streetHouse;
                    document.getElementById('address-house').value = '';
                }
                
                document.getElementById('address-city').value = addressParts[1] || '';
                
                const countryZip = addressParts[2].trim().split(/\s+/);
                const lastPart = countryZip[countryZip.length - 1];
                
                if (lastPart && /^\d+$/.test(lastPart)) {
                    document.getElementById('address-zip').value = lastPart;
                    const country = countryZip.slice(0, -1).join(' ');
                    document.getElementById('address-country').value = country || 'ישראל';
                } else {
                    document.getElementById('address-zip').value = '';
                    document.getElementById('address-country').value = addressParts[2] || 'ישראל';
                }
            }
        }
        
        joinClubSection.style.display = 'none';
    } else {
        joinClubSection.style.display = 'block';
    }
}

function updatePointsUsage() {
    const pointsContainer = document.getElementById('points-usage-container');
    const slider = document.getElementById('points-slider');
    
    if (currentClubMember && currentClubMember.points >= 10) {
        pointsContainer.style.display = 'block';
        
        const maxPoints = Math.min(currentClubMember.points, Math.floor(subtotal));
        
        slider.min = 10;
        slider.max = maxPoints;
        
        if (pointsToUse < 10) {
            pointsToUse = 0;
            slider.value = 10;
        } else {
            slider.value = Math.min(pointsToUse, maxPoints);
        }
        
        document.getElementById('cart-available-points').textContent = currentClubMember.points;
        document.getElementById('cart-points-value').textContent = currentClubMember.points.toFixed(2);
        
        updatePointsDisplay();
    } else {
        pointsContainer.style.display = 'none';
        pointsToUse = 0;
        pointsDiscount = 0;
    }
}
function updatePointsDisplay() {
            document.getElementById('points-to-use').textContent = pointsToUse;
            document.getElementById('points-discount').textContent = pointsDiscount.toFixed(2);
        }

        // ============================================
        // GIFT CARD MODAL LOGIC
        // ============================================
        const GIFT_PRESET_AMOUNTS = [100, 150, 200, 250, 300, 500];

        function renderGiftAmountGrid() {
            const grid = document.getElementById('gift-amount-grid');
            if (!grid) return;
            grid.innerHTML = '';
            GIFT_PRESET_AMOUNTS.forEach(amt => {
                const btn = document.createElement('button');
                btn.className = 'gift-amount-btn';
                btn.type = 'button';
                btn.textContent = amt + ' ₪';
                btn.addEventListener('click', () => {
                    giftSelectedAmount = amt;
                    document.querySelectorAll('.gift-amount-btn').forEach(b => b.classList.remove('selected'));
                    btn.classList.add('selected');
                    document.getElementById('gift-custom-amount-input').value = '';
                    document.getElementById('gift-custom-amount-wrap').classList.remove('active');
                });
                grid.appendChild(btn);
            });
        }

        function openGiftModal() {
            giftCurrentStep = 1;
            giftSelectedAmount = 0;
            giftSenderData = {};
            giftRecipientData = {};
            giftDeliveryMethod = '';
            renderGiftAmountGrid();
            goToGiftStep(1);
            document.getElementById('gift-custom-amount-input').value = '';
            ['gift-sender-name','gift-sender-phone','gift-sender-email','gift-sender-address',
             'gift-recipient-name','gift-recipient-phone','gift-recipient-email','gift-recipient-message']
             .forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
            document.querySelectorAll('.gift-delivery-card').forEach(c => c.classList.remove('selected'));
            document.getElementById('gift-modal').classList.add('active');
        }

        function closeGiftModal() {
            document.getElementById('gift-modal').classList.remove('active');
        }

        function goToGiftStep(step) {
            giftCurrentStep = step;
            document.querySelectorAll('.gift-step').forEach(s => s.classList.remove('active'));
            const target = document.querySelector(`.gift-step[data-step="${step}"]`);
            if (target) target.classList.add('active');
            document.querySelectorAll('.gift-step-dot').forEach(dot => {
                dot.classList.toggle('active', dot.dataset.step == step);
            });
        }

        document.getElementById('open-gift-modal-btn')?.addEventListener('click', openGiftModal);
        document.getElementById('gift-close-btn')?.addEventListener('click', closeGiftModal);
        document.getElementById('gift-modal')?.addEventListener('mousedown', (e) => {
            if (e.target.id === 'gift-modal') closeGiftModal();
        });

        document.querySelectorAll('.gift-nav-buttons .gift-btn-back').forEach(btn => {
            btn.addEventListener('click', () => goToGiftStep(parseInt(btn.dataset.back)));
        });

        document.getElementById('gift-custom-amount-input')?.addEventListener('input', (e) => {
            const val = parseFloat(e.target.value);
            document.querySelectorAll('.gift-amount-btn').forEach(b => b.classList.remove('selected'));
            document.getElementById('gift-custom-amount-wrap').classList.toggle('active', !!e.target.value);
            giftSelectedAmount = val > 0 ? val : 0;
        });

        // שלב 1 -> 2
        document.getElementById('gift-step1-next')?.addEventListener('click', () => {
            const errEl = document.getElementById('gift-error-step1');
            if (!giftSelectedAmount || giftSelectedAmount <= 0) {
                errEl.style.display = 'block';
                return;
            }
            errEl.style.display = 'none';
            goToGiftStep(2);
        });

        // שלב 2 -> 3
        document.getElementById('gift-step2-next')?.addEventListener('click', () => {
            const name = document.getElementById('gift-sender-name').value.trim();
            const phone = document.getElementById('gift-sender-phone').value.trim();
            const email = document.getElementById('gift-sender-email').value.trim();
            const address = document.getElementById('gift-sender-address').value.trim();
            const errEl = document.getElementById('gift-error-step2');
            if (!name || !phone || !email || !address) {
                errEl.style.display = 'block';
                return;
            }
            errEl.style.display = 'none';
            giftSenderData = { name, phone, email, address };
            goToGiftStep(3);
        });

        // שלב 3 -> 4
        document.getElementById('gift-step3-next')?.addEventListener('click', () => {
            const name = document.getElementById('gift-recipient-name').value.trim();
            const phone = document.getElementById('gift-recipient-phone').value.trim();
            const email = document.getElementById('gift-recipient-email').value.trim();
            const message = document.getElementById('gift-recipient-message').value.trim();
            const errEl = document.getElementById('gift-error-step3');
            if (!name || !phone || !email || !message) {
                errEl.style.display = 'block';
                return;
            }
            errEl.style.display = 'none';
            giftRecipientData = { name, phone, email, message };
            goToGiftStep(4);
        });

        // בחירת אופן מסירה
        document.querySelectorAll('.gift-delivery-card').forEach(card => {
            card.addEventListener('click', () => {
                document.querySelectorAll('.gift-delivery-card').forEach(c => c.classList.remove('selected'));
                card.classList.add('selected');
                giftDeliveryMethod = card.dataset.delivery;
                document.getElementById('gift-error-step4').style.display = 'none';
                renderGiftSummary('gift-summary-box');
            });
        });

        function renderGiftSummary(targetId) {
    const box = document.getElementById(targetId);
    if (!box) return;
    
    box.innerHTML = `
        <div class="gift-summary-row"><span>סכום השובר</span><strong>${giftSelectedAmount.toFixed(2)} ₪</strong></div>
        <div class="gift-summary-row"><span>שולח</span><strong>${giftSenderData.name || ''}</strong></div>
        <div class="gift-summary-row"><span>מקבל</span><strong>${giftRecipientData.name || ''}</strong></div>
        ${giftDeliveryMethod ? `<div class="gift-summary-row"><span>אופן מסירה</span><strong>${giftDeliveryMethod === 'email' ? 'שליחה במייל' : 'קישור ישיר'}</strong></div>` : ''}
    `;
}

// שלב 4 -> הוספה לעגלה (במקום תשלום נפרד)
        document.getElementById('gift-step4-next')?.addEventListener('click', () => {
            const errEl = document.getElementById('gift-error-step4');
            if (!giftDeliveryMethod) {
                errEl.style.display = 'block';
                return;
            }
            errEl.style.display = 'none';
            addGiftCardToCart();
        });

function generateGiftCode() {
            const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
            let part1 = '', part2 = '';
            for (let i = 0; i < 4; i++) part1 += chars[Math.floor(Math.random() * chars.length)];
            for (let i = 0; i < 4; i++) part2 += chars[Math.floor(Math.random() * chars.length)];
            return `VIP-${part1}-${part2}`;
        }

        async function sendGiftReceiptEmail(giftData, invoiceLink) {
            try {
                await emailjs.send(window.GIFT_EMAILJS_SERVICE_ID, 'invoicegift', {
                    to_email: giftData.senderEmail,
                    sender_name: giftData.senderName,
                    recipient_name: giftData.recipientName,
                    amount: giftData.amount.toFixed(2),
                    gift_code: giftData.code,
                    invoice_link: invoiceLink,
                    delivery_method: giftData.deliveryMethod === 'email' ? 'נשלח במייל למקבל' : 'קישור ישיר',
                    date: new Date().toLocaleDateString('he-IL', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })
                }, window.GIFT_EMAILJS_PUBLIC_KEY);
                return true;
            } catch (error) {
                console.error('Error sending gift receipt email:', error);
                return false;
            }
        }

        async function sendGiftToRecipientEmail(giftData, giftLink) {
            try {
                await emailjs.send(window.GIFT_EMAILJS_SERVICE_ID, 'gift', {
                    to_email: giftData.recipientEmail,
                    recipient_name: giftData.recipientName,
                    sender_name: giftData.senderName,
                    amount: giftData.amount.toFixed(2),
                    gift_code: giftData.code,
                    gift_message: giftData.message,
                    gift_link: giftLink
                }, window.GIFT_EMAILJS_PUBLIC_KEY);
                return true;
            } catch (error) {
                console.error('Error sending gift email to recipient:', error);
                return false;
            }
        }

async function createGiftCardRecord(giftCardData, orderPaymentMeta) {
            const code = generateGiftCode();
            const giftData = {
                code: code,
                amount: giftCardData.amount,
                remainingAmount: giftCardData.amount,
                senderName: giftCardData.senderName,
                senderPhone: giftCardData.senderPhone,
                senderEmail: giftCardData.senderEmail,
                senderAddress: giftCardData.senderAddress,
                recipientName: giftCardData.recipientName,
                recipientPhone: giftCardData.recipientPhone,
                recipientEmail: giftCardData.recipientEmail,
                message: giftCardData.message,
                deliveryMethod: giftCardData.deliveryMethod,
                status: 'active',
                createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                paymentType: orderPaymentMeta.paymentType,
                paypalOrderId: orderPaymentMeta.paypalOrderId,
                redemptions: []
            };

            const giftRef = await db.collection('GiftCards').add(giftData);
            const giftLink = `${window.location.origin}/gift.html#${encodeURIComponent(code)}`;
            const invoiceLink = `${window.location.origin}/gift-invoice.html#${giftRef.id}`;

            // קבלה לשולח - תמיד נשלחת
            await sendGiftReceiptEmail(giftData, invoiceLink);

            // מייל מתנה למקבל - רק אם נבחרה שליחה מיידית
            if (giftCardData.deliveryMethod === 'email') {
                await sendGiftToRecipientEmail(giftData, giftLink);
            }

            return {
                id: giftRef.id,
                code,
                giftLink,
                deliveryMethod: giftCardData.deliveryMethod,
                recipientName: giftCardData.recipientName,
                amount: giftCardData.amount
            };
        }

function addGiftCardToCart() {
            const GIFT_LOGO = 'https://amitmatyas.github.io/Vip-Shirts/logo.png';
            cart.push({
                id: 'giftcard-' + Date.now(),
                name: 'שובר מתנה',
                image: GIFT_LOGO,
                quantity: 1,
                price: giftSelectedAmount,
                originalPrice: null,
                selectedOptions: null,
                displayImage: GIFT_LOGO,
                isFreebie: false,
                isGiftCard: true,
                customShipping: 0,
                giftCardData: {
                    amount: giftSelectedAmount,
                    senderName: giftSenderData.name,
                    senderPhone: giftSenderData.phone,
                    senderEmail: giftSenderData.email,
                    senderAddress: giftSenderData.address,
                    recipientName: giftRecipientData.name,
                    recipientPhone: giftRecipientData.phone,
                    recipientEmail: giftRecipientData.email,
                    message: giftRecipientData.message,
                    deliveryMethod: giftDeliveryMethod
                }
            });
            updateCartDisplay();
            closeGiftModal();
            openCart();
        }

        // ============================================
        // GIFT LINK SUCCESS MODAL (קישור ישיר - לאחר תשלום)
        // ============================================
        function showNextPendingGiftLink() {
            if (pendingGiftLinkIndex >= pendingGiftLinksToShow.length) {
                closeGiftModal();
                pendingGiftLinksToShow = [];
                pendingGiftLinkIndex = 0;
                return;
            }
            const giftInfo = pendingGiftLinksToShow[pendingGiftLinkIndex];

            goToGiftStep('success');

            const successText = document.getElementById('gift-success-text');
            if (successText) {
                successText.textContent = `שובר בסך ${giftInfo.amount.toFixed(2)} ₪ עבור ${giftInfo.recipientName} נוצר בהצלחה.`;
            }

            const revealBox = document.getElementById('gift-link-reveal-box');
            const linkInput = document.getElementById('gift-final-link');
            if (revealBox) revealBox.style.display = 'block';
            if (linkInput) linkInput.value = giftInfo.link;

            document.getElementById('gift-modal').classList.add('active');
        }

        document.getElementById('gift-copy-final-link')?.addEventListener('click', () => {
            const linkInput = document.getElementById('gift-final-link');
            if (!linkInput) return;
            linkInput.select();
            const btn = document.getElementById('gift-copy-final-link');
            const originalText = btn.textContent;
            navigator.clipboard.writeText(linkInput.value).then(() => {
                btn.textContent = '✓ הועתק!';
                setTimeout(() => { btn.textContent = originalText; }, 2000);
            }).catch(() => {
                document.execCommand('copy');
                btn.textContent = '✓ הועתק!';
                setTimeout(() => { btn.textContent = originalText; }, 2000);
            });
        });

        document.getElementById('gift-finish-btn')?.addEventListener('click', () => {
            pendingGiftLinkIndex++;
            showNextPendingGiftLink();
        });

        // ============================================
        // GIFT CARD REDEMPTION (hooked into coupon system)
        // ============================================
        async function checkAndApplyGiftCard(code) {
            const snapshot = await db.collection('GiftCards').where('code', '==', code).limit(1).get();
            if (snapshot.empty) return null;
            const doc = snapshot.docs[0];
            const gift = { id: doc.id, ...doc.data() };
            if (gift.status === 'redeemed' || gift.remainingAmount <= 0) return { error: 'שובר זה נוצל במלואו' };
            return gift;
        }

        function showClubMessage(message, type = 'success') {
            const messageDiv = document.getElementById('club-message');
            messageDiv.className = `club-message ${type}`;
            messageDiv.textContent = message;
            messageDiv.style.display = 'block';
            setTimeout(() => {
                messageDiv.style.display = 'none';
            }, 5000);
        }

        function openClubModal() {
            if (clubModalOpen) return;
            clubModalOpen = true;
            document.getElementById('club-modal').classList.add('active');
            updateClubModal();
        }

        function closeClubModal() {
            if (!clubModalOpen) return;
            clubModalOpen = false;
            document.getElementById('club-modal').classList.remove('active');
            document.getElementById('club-message').style.display = 'none';
        }

        document.getElementById('club-toggle-button').addEventListener('click', openClubModal);
        document.querySelector('.close-club-modal').addEventListener('click', closeClubModal);
        
        document.getElementById('club-modal').addEventListener('click', (e) => {
            if (e.target.id === 'club-modal') closeClubModal();
        });

        document.querySelectorAll('.club-tab').forEach(tab => {
            tab.addEventListener('click', () => {
                const targetTab = tab.dataset.tab;
                const isGuestView = document.getElementById('club-guest-view').style.display !== 'none';
                
                tab.parentElement.querySelectorAll('.club-tab').forEach(t => t.classList.remove('active'));
                tab.classList.add('active');
                
                const contentContainer = isGuestView ? 'club-guest-view' : 'club-member-view';
                document.querySelectorAll(`#${contentContainer} .club-tab-content`).forEach(content => {
                    content.classList.remove('active');
                });
                document.getElementById(`${targetTab}-tab`).classList.add('active');
            });
        });

        document.getElementById('club-login-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('login-email').value.trim();
            const password = document.getElementById('login-password').value;
            
            try {
                const membersSnapshot = await db.collection('ClubMembers')
                    .where('email', '==', email)
                    .where('password', '==', password)
                    .limit(1)
                    .get();
                
                if (membersSnapshot.empty) {
                    showClubMessage('אימייל או סיסמה שגויים', 'error');
                    return;
                }
                
                const memberDoc = membersSnapshot.docs[0];
                currentClubMember = { id: memberDoc.id, ...memberDoc.data() };
                saveClubMember();
                updateClubButton();
                updateClubModal();
                showClubMessage('התחברת בהצלחה!');
                
                document.getElementById('club-login-form').reset();
            } catch (error) {
                console.error('Login error:', error);
                showClubMessage('שגיאה בהתחברות', 'error');
            }
        });

        // ===== מערכת דיוור (Mailing List) =====
        async function subscribeToMailingList({ name, email, phone, clubMemberId }) {
            if (!email) return null;
            try {
                const existingSnapshot = await db.collection('mailing_list')
                    .where('email', '==', email)
                    .limit(1)
                    .get();

                if (!existingSnapshot.empty) {
                    const existingDoc = existingSnapshot.docs[0];
                    const updateData = {
                        name: name || existingDoc.data().name || '',
                        phone: phone || existingDoc.data().phone || ''
                    };
                    if (clubMemberId) updateData.clubMemberId = clubMemberId;
                    if (existingDoc.data().subscribed === false) {
                        updateData.subscribed = true;
                        updateData.resubscribedAt = firebase.firestore.FieldValue.serverTimestamp();
                    }
                    await existingDoc.ref.update(updateData);
                    return existingDoc.id;
                }

                const newSubscriber = {
                    name: name || '',
                    email: email,
                    phone: phone || '',
                    clubMemberId: clubMemberId || null,
                    subscribed: true,
                    createdAt: firebase.firestore.FieldValue.serverTimestamp()
                };
                const subscriberRef = await db.collection('mailing_list').add(newSubscriber);
                await subscriberRef.update({ mailingId: subscriberRef.id });
                return subscriberRef.id;
            } catch (error) {
                console.error('Error subscribing to mailing list:', error);
                return null;
            }
        }

        async function getMailingDocForEmail(email) {
            if (!email) return null;
            try {
                const snap = await db.collection('mailing_list').where('email', '==', email).limit(1).get();
                if (snap.empty) return null;
                return { id: snap.docs[0].id, ...snap.docs[0].data() };
            } catch (error) {
                console.error('Error fetching mailing doc:', error);
                return null;
            }
        }

        // מעדכן את מצב הדיוור בממשק: תיבת הדיוור בקופה + כפתור ההפעלה/ביטול בפרופיל האישי
        async function refreshMailingStatusUI() {
            const checkoutWrap = document.getElementById('join-mailing-checkbox-wrap');
            const profileContainer = document.getElementById('profile-mailing-status');

            if (!currentClubMember) {
                if (checkoutWrap) checkoutWrap.style.display = 'block';
                if (profileContainer) profileContainer.innerHTML = '';
                return;
            }

            const mailingDoc = await getMailingDocForEmail(currentClubMember.email);
            const isSubscribed = !!(mailingDoc && mailingDoc.subscribed !== false);
            currentClubMember.mailingDocId = mailingDoc ? mailingDoc.id : null;
            currentClubMember.mailingSubscribed = isSubscribed;

            // הערה 2: בקופה - אם החבר כבר הסכים לדיוור, לא מציגים את התיבה. אם לא הסכים, כן מציגים.
            if (checkoutWrap) {
                checkoutWrap.style.display = isSubscribed ? 'none' : 'block';
            }

            // הערה 1: בפרופיל האישי - מציגים אפשרות להפעיל/לבטל לפי המצב הנוכחי
            if (profileContainer) {
                if (isSubscribed) {
                    profileContainer.innerHTML = `
                        <div class="join-mailing-checkbox" style="text-align:center;">
                            <p style="margin:0 0 10px;">✓ את/ה רשום/ה לקבלת עדכונים ומבצעים</p>
                            <button type="button" class="club-submit-btn" id="toggle-mailing-btn" style="background:#6c757d;">בטל דיוור</button>
                        </div>`;
                } else {
                    profileContainer.innerHTML = `
                        <div class="join-mailing-checkbox" style="text-align:center;">
                            <p style="margin:0 0 10px;color:#666;">לא רשום/ה לקבלת עדכונים ומבצעים</p>
                            <button type="button" class="club-submit-btn" id="toggle-mailing-btn">הפעל דיוור</button>
                        </div>`;
                }
                document.getElementById('toggle-mailing-btn').addEventListener('click', () => toggleMailingSubscription(isSubscribed));
            }
        }

        async function toggleMailingSubscription(currentlySubscribed) {
            if (!currentClubMember) return;
            const btn = document.getElementById('toggle-mailing-btn');
            if (btn) { btn.disabled = true; btn.textContent = 'מעדכן...'; }
            try {
                if (currentlySubscribed && currentClubMember.mailingDocId) {
                    await db.collection('mailing_list').doc(currentClubMember.mailingDocId).update({
                        subscribed: false,
                        unsubscribedAt: firebase.firestore.FieldValue.serverTimestamp()
                    });
                } else {
                    await subscribeToMailingList({
                        name: currentClubMember.name,
                        email: currentClubMember.email,
                        phone: currentClubMember.phone,
                        clubMemberId: currentClubMember.id
                    });
                }
                await refreshMailingStatusUI();
            } catch (error) {
                console.error('Error toggling mailing subscription:', error);
                alert('שגיאה בעדכון הגדרות הדיוור');
                if (btn) { btn.disabled = false; btn.textContent = currentlySubscribed ? 'בטל דיוור' : 'הפעל דיוור'; }
            }
        }

        document.getElementById('club-register-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const name = document.getElementById('register-name').value.trim();
            const email = document.getElementById('register-email').value.trim();
            const phone = document.getElementById('register-phone').value.trim();
            const password = document.getElementById('register-password').value;
            const passwordConfirm = document.getElementById('register-password-confirm').value;
            
            if (password !== passwordConfirm) {
                showClubMessage('הסיסמאות אינן תואמות', 'error');
                return;
            }
            
            try {
                const existingSnapshot = await db.collection('ClubMembers')
                    .where('email', '==', email)
                    .limit(1)
                    .get();
                
                if (!existingSnapshot.empty) {
                    showClubMessage('האימייל כבר רשום במערכת', 'error');
                    return;
                }
                
                const newMember = {
                    name: name,
                    email: email,
                    phone: phone,
                    password: password,
                    points: 0,
                    address: '',
                    joinDate: firebase.firestore.FieldValue.serverTimestamp(),
                    totalSpent: 0,
                    orderCount: 0
                };
                
                const memberRef = await db.collection('ClubMembers').add(newMember);
                currentClubMember = { id: memberRef.id, ...newMember };
                saveClubMember();
                updateClubButton();
                updateClubModal();
                showClubMessage('נרשמת בהצלחה למועדון VIP!');

                if (document.getElementById('register-join-mailing-checkbox').checked) {
                    subscribeToMailingList({ name, email, phone, clubMemberId: memberRef.id });
                }

                document.getElementById('club-register-form').reset();
            } catch (error) {
                console.error('Registration error:', error);
                showClubMessage('שגיאה ברישום', 'error');
            }
        });

document.getElementById('club-profile-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!currentClubMember) return;
    
    const name = document.getElementById('profile-name').value.trim();
    const phone = document.getElementById('profile-phone').value.trim();
    
    const street = document.getElementById('profile-address-street').value.trim();
    const house = document.getElementById('profile-address-house').value.trim();
    const city = document.getElementById('profile-address-city').value.trim();
    const zip = document.getElementById('profile-address-zip').value.trim();
    const country = document.getElementById('profile-address-country').value.trim();
    
    let address = '';
    if (street || house || city) {
        address = `${street} ${house}, ${city}, ${country} ${zip}`.trim();
    }
    
    try {
        await db.collection('ClubMembers').doc(currentClubMember.id).update({
            name: name,
            phone: phone,
            address: address
        });
        
        currentClubMember.name = name;
        currentClubMember.phone = phone;
        currentClubMember.address = address;
        saveClubMember();
        updateClubButton();
        showClubMessage('הפרטים עודכנו בהצלחה!');
    } catch (error) {
        console.error('Profile update error:', error);
        showClubMessage('שגיאה בעדכון פרטים', 'error');
    }
});

document.getElementById('club-logout-btn').addEventListener('click', () => {
    currentClubMember = null;
    pointsToUse = 0;
    pointsDiscount = 0;
    
    const pointsSlider = document.getElementById('points-slider');
    if (pointsSlider) {
        pointsSlider.value = 10;
    }
    
    saveClubMember();
    updateClubButton();
    updateClubModal();
    updateCartDisplay();
    showClubMessage('התנתקת בהצלחה');
});

document.getElementById('points-slider').addEventListener('input', (e) => {
    let value = parseInt(e.target.value) || 0;
    
    if (!currentClubMember || currentClubMember.points < 10) {
        pointsToUse = 0;
        pointsDiscount = 0;
        e.target.value = 10;
        updatePointsDisplay();
        updateCartDisplay();
        return;
    }
    
    if (value < 10) {
        pointsToUse = 0;
        pointsDiscount = 0;
        e.target.value = 10;
    } else {
        pointsToUse = Math.min(value, currentClubMember.points, Math.floor(subtotal));
        pointsDiscount = pointsToUse;
    }
    
    updatePointsDisplay();
    updateCartDisplay();
});

        document.getElementById('join-club-checkbox').addEventListener('change', (e) => {
            const registrationFields = document.getElementById('club-registration-fields');
            const passwordField = document.getElementById('club-password');
            
            if (e.target.checked) {
                registrationFields.style.display = 'block';
                passwordField.required = true;
            } else {
                registrationFields.style.display = 'none';
                passwordField.required = false;
            }
        });
        
        function loadCartFromStorage() {
            const savedCart = localStorage.getItem('vipshirts_cart');
            const savedCoupon = localStorage.getItem('vipshirts_coupon');

            if (savedCart) {
                try {
                    cart = JSON.parse(savedCart);
                } catch (e) {
                    cart = [];
                }
            }

            if (savedCoupon) {
                try {
                    const couponData = JSON.parse(savedCoupon);
                    
                    const getSafeDate = (dateVal) => {
                        if (!dateVal) return null;
                        if (dateVal instanceof Date) return dateVal;
                        if (typeof dateVal === 'string') {
                            if (dateVal.includes('-')) return new Date(dateVal);
                            const parts = dateVal.split(/[/.]/);
                            if (parts.length === 3) {
                                return new Date(parts[2], parts[1] - 1, parts[0]);
                            }
                        }
                        return new Date(dateVal);
                    };

                    if (couponData.ExpiryDate) {
                        const expiry = getSafeDate(couponData.ExpiryDate);
                        const today = new Date();
                        today.setHours(0, 0, 0, 0);
                        if (expiry) expiry.setHours(0, 0, 0, 0);

                        if (expiry && expiry >= today) {
                            appliedCoupon = couponData;
                            couponInput.value = couponData.Code;
                            couponMessage.innerHTML = '<span class="coupon-applied">✓ קופון הוחל בהצלחה!</span>';
                        } else {
                            localStorage.removeItem('vipshirts_coupon');
                            appliedCoupon = null;
                        }
                    } else {
                        appliedCoupon = couponData;
                        couponInput.value = couponData.Code;
                        couponMessage.innerHTML = '<span class="coupon-applied">✓ קופון הוחל בהצלחה!</span>';
                    }
                    
                } catch (e) {
                    console.error("שגיאה בטעינת קופון:", e);
                    appliedCoupon = null;
                    localStorage.removeItem('vipshirts_coupon');
                }
            } 
        }

        function saveCartToStorage() {
            localStorage.setItem('vipshirts_cart', JSON.stringify(cart));
            if (appliedCoupon) {
                localStorage.setItem('vipshirts_coupon', JSON.stringify(appliedCoupon));
            } else {
                localStorage.removeItem('vipshirts_coupon');
            }
        }

        async function loadAnnouncements() {
            try {
                const settingsDoc = await fetchSettingsMain();
                if (settingsDoc.exists) {
                    const data = settingsDoc.data();
                    announcements = data.Announcements || [];
                    if (data.Shipping && data.Shipping.FreeThreshold > 0) {
                        announcements.push(`משלוח חינם על קניות מעל ${data.Shipping.FreeThreshold}₪!`);
                    }
                    if (announcements.length > 0) {
                        showNextAnnouncement();
                        setInterval(showNextAnnouncement, 5000);
                        const bar = document.getElementById('announcement-bar');
                        if (bar) {
                            document.documentElement.style.setProperty('--announcement-height', bar.offsetHeight + 'px');
                        }
                    }
                }
            } catch (error) {
                console.error('Error loading announcements:', error);
            }
        }

        function showNextAnnouncement() {
            if (announcements.length === 0) return;
            announcementBar.textContent = announcements[currentAnnouncementIndex];
            currentAnnouncementIndex = (currentAnnouncementIndex + 1) % announcements.length;
        }

        const searchInput = document.getElementById('search-input');
        const sortSelect = document.getElementById('sort-select');

        function applyFilters() {
            let filtered = [...products];

            if (currentCategoryFilter !== 'all') {
                filtered = filtered.filter(p => productInCategory(p, currentCategoryFilter));
            }
            if (currentSubCategoryFilter) {
                filtered = filtered.filter(p => {
                    const subCats = Array.isArray(p.subCategories) && p.subCategories.length > 0
                        ? p.subCategories
                        : (p.subCategory ? [p.subCategory] : []);
                    return subCats.includes(currentSubCategoryFilter);
                });
            }

            const searchValue = searchInput.value.toLowerCase();
            if (searchValue) {
                filtered = filtered.filter(p => p.name.toLowerCase().includes(searchValue));
            }

            if (sortSelect.value === 'price-asc') {
                filtered.sort((a, b) => getEffectivePrice(a) - getEffectivePrice(b));
            } else if (sortSelect.value === 'price-desc') {
                filtered.sort((a, b) => getEffectivePrice(b) - getEffectivePrice(a));
            }

            renderFilteredProducts(filtered);
        }

        // ===== GLOBAL SEARCH =====
        (function initGlobalSearch() {
            const input = document.getElementById('global-search-input');
            const clearBtn = document.getElementById('global-search-clear');
            const resultsBox = document.getElementById('global-search-results');
            if (!input) return;

            const placeholders = [
                'חפש חולצת ברצלונה...',
                'חפש חולצת ריאל מדריד...',
                'חפש חולצת נבחרת ישראל...',
                'חפש כל מוצר...'
            ];
            let phIndex = 0;
            setInterval(() => {
                phIndex = (phIndex + 1) % placeholders.length;
                input.placeholder = placeholders[phIndex];
            }, 3000);

            let debounceTimer;

            input.addEventListener('input', () => {
                const val = input.value.trim();
                clearBtn.style.display = val ? 'block' : 'none';
                clearTimeout(debounceTimer);
                if (!val) { resultsBox.classList.remove('open'); return; }
                debounceTimer = setTimeout(() => runGlobalSearch(val), 180);
            });

            clearBtn.addEventListener('click', () => {
                input.value = '';
                clearBtn.style.display = 'none';
                resultsBox.classList.remove('open');
                input.focus();
            });

            document.addEventListener('click', (e) => {
                if (!document.getElementById('global-search-bar').contains(e.target)) {
                    resultsBox.classList.remove('open');
                }
            });

            input.addEventListener('keydown', (e) => {
                if (e.key === 'Escape') { resultsBox.classList.remove('open'); input.blur(); }
            });
        })();

        function highlightMatch(text, query) {
            if (!query) return text;
            const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            return text.replace(new RegExp(`(${escaped})`, 'gi'), '<mark>$1</mark>');
        }

        function runGlobalSearch(query) {
            const resultsBox = document.getElementById('global-search-results');
            if (!products.length) return;

            const q = query.toLowerCase();
            const matched = products.filter(p =>
                p.name.toLowerCase().includes(q) ||
                (p.description || '').toLowerCase().includes(q) ||
                getProductCategories(p).some(c => c.toLowerCase().includes(q))
            ).slice(0, 8);

            resultsBox.innerHTML = '';

            if (matched.length === 0) {
                resultsBox.innerHTML = `<div class="search-no-results">לא נמצאו תוצאות עבור "<strong>${query}</strong>"</div>`;
                resultsBox.classList.add('open');
                return;
            }

            matched.forEach(product => {
                const onSale = isProductOnSale(product);
                const effectivePrice = getEffectivePrice(product);
                const cats = getProductCategories(product).join(' · ');

                let priceHTML = '';
                if (onSale) {
                    priceHTML = `<span class="old-price">${product.price.toFixed(2)} ₪</span>${effectivePrice.toFixed(2)} ₪`;
                } else {
                    priceHTML = `${effectivePrice.toFixed(2)} ₪`;
                }

                const item = document.createElement('div');
                item.className = 'search-result-item';
                item.innerHTML = `
                    <img src="${imgUrl(product.image, 120)}" data-orig="${product.image}" alt="${product.name}" loading="lazy" decoding="async">
                    <div class="search-result-info">
                        <div class="search-result-name">${highlightMatch(product.name, query)}</div>
                        ${cats ? `<div class="search-result-cats">${cats}</div>` : ''}
                    </div>
                    <div class="search-result-price">${priceHTML}</div>
                `;
                item.addEventListener('click', () => {
                    resultsBox.classList.remove('open');
                    document.getElementById('global-search-input').value = '';
                    document.getElementById('global-search-clear').style.display = 'none';
                    openProductModal(product.id);
                });
                resultsBox.appendChild(item);
            });

            resultsBox.classList.add('open');
        }

        function getEffectivePrice(product) {
            if (product.salePrice && product.salePrice > 0) {
                if (product.saleEndDate) {
                    const endDate = new Date(product.saleEndDate);
                    if (endDate >= new Date()) return product.salePrice;
                } else {
                    return product.salePrice;
                }
            }
            return product.price;
        }

        function isProductOnSale(product) {
            if (!product.salePrice || product.salePrice <= 0) return false;
            if (product.saleEndDate) {
                const endDate = new Date(product.saleEndDate);
                return endDate >= new Date();
            }
            return true;
        }

        function renderFilteredProducts(list) {
            productsContainer.innerHTML = '';
            if (list.length === 0) {
                productsContainer.innerHTML = '<p style="text-align: center; width: 100%; padding: 40px;">לא נמצאו מוצרים.</p>';
                return;
            }

            list.forEach((product, cardIndex) => {
                const card = document.createElement('div');
                card.className = 'product-card';

                const onSale = isProductOnSale(product);
                const effectivePrice = getEffectivePrice(product);

                let priceHTML = `<p class="price">${effectivePrice.toFixed(2)} ₪</p>`;
                let saleBadge = '';

                if (onSale) {
                    const discount = Math.round(((product.price - product.salePrice) / product.price) * 100);
                    saleBadge = `<div class="sale-badge">-${discount}%</div>`;
                    priceHTML = `<p class="price on-sale">
                        <span class="original-price">${product.price.toFixed(2)} ₪</span>
                        <span class="sale-price">${product.salePrice.toFixed(2)} ₪</span>
                    </p>`;
                }

                let badgeHTML = '';

                card.innerHTML = `
                    ${saleBadge}
                    <img src="${imgUrl(product.image, 480)}" data-orig="${product.image}" alt="${product.name}" width="400" height="440" decoding="async" ${cardIndex < 4 ? 'fetchpriority="high"' : 'loading="lazy"'}>
                    ${badgeHTML}
                    <h3>${product.name}</h3>
                    ${priceHTML}
                    <button onclick="openProductModal('${product.id}')">הוסף לעגלה</button>
                `;
                card.querySelector('img').addEventListener('click', () => openProductModal(product.id));
                card.querySelector('h3').addEventListener('click', () => openProductModal(product.id));
                productsContainer.appendChild(card);
            });
        }

        searchInput.addEventListener('input', applyFilters);
        sortSelect.addEventListener('change', applyFilters);

        function updateCategoryFilter() {
            renderCategoriesStrip();
        }

        function showHomePage() {
            currentCategoryFilter = 'all';
            currentSubCategoryFilter = '';
            document.getElementById('products-browse-section').style.display = 'none';
            document.getElementById('subcategories-section').style.display = 'none';
            document.getElementById('categories-home-section').style.display = 'block';
            document.getElementById('featured-section').style.display = 'block';
            setMobileActive('mob-home-btn');
        }

        function renderCategoriesStrip() {
            const container = document.getElementById('categories-cards-container');
            if (!container) return;
            container.innerHTML = '';
            const LOGO = 'logo.png';
            
            const allCard = document.createElement('div');
            allCard.className = 'category-card';
            allCard.innerHTML = `
                <img src="${LOGO}" alt="כל המוצרים" loading="lazy">
                <div class="cat-card-name">כל המוצרים</div>
            `;
            allCard.addEventListener('click', () => {
                currentCategoryFilter = 'all';
                currentSubCategoryFilter = '';
                document.getElementById('products-browse-section').style.display = 'block';
                document.getElementById('categories-home-section').style.display = 'none';
                document.getElementById('featured-section').style.display = 'none';
                document.getElementById('subcategories-section').style.display = 'none';
                renderCategoryBar();
                applyFilters();
            });
            container.appendChild(allCard);

            categories.forEach(cat => {
                const catImg = (settings && settings.CategoryImages && settings.CategoryImages[cat]) || LOGO;
                const card = document.createElement('div');
                card.className = 'category-card';
                card.innerHTML = `
                    <img src="${imgUrl(catImg, 360)}" data-orig="${catImg}" alt="${cat}" loading="lazy" decoding="async">
                    <div class="cat-card-name">${cat}</div>
                `;
                card.addEventListener('click', () => enterCategory(cat));
                container.appendChild(card);
            });
        }

        async function renderFeaturedProducts() {
            const container = document.getElementById('featured-products-container');
            const section = document.getElementById('featured-section');
            if (!container || !settings) return;
            const featuredIds = settings.FeaturedProducts || [];
            if (featuredIds.length === 0) { section.style.display = 'none'; return; }
            const featuredProducts = featuredIds.map(id => products.find(p => p.id === id)).filter(Boolean);
            if (featuredProducts.length === 0) { section.style.display = 'none'; return; }
            section.style.display = 'block';
            container.innerHTML = '';
            featuredProducts.forEach((product, featuredIndex) => {
                const onSale = isProductOnSale(product);
                const effectivePrice = getEffectivePrice(product);
                let priceHTML = `${effectivePrice.toFixed(2)} ₪`;
                if (onSale) {
                    priceHTML = `<span style="text-decoration:line-through;color:#bbb;font-size:0.82em;">${product.price.toFixed(2)} ₪</span><br><span style="color:#e74c3c;font-weight:900;">${product.salePrice.toFixed(2)} ₪</span>`;
                }
                const card = document.createElement('div');
                card.className = 'featured-card';
                card.innerHTML = `
                    <img src="${imgUrl(product.image, 360)}" data-orig="${product.image}" alt="${product.name}" decoding="async" ${featuredIndex < 3 ? 'fetchpriority="high"' : 'loading="lazy"'}>
                    <div class="featured-name">${product.name}</div>
                    <div class="featured-price">${priceHTML}</div>
                `;
                card.addEventListener('click', () => openProductModal(product.id));
                container.appendChild(card);
            });
        }

        function renderCategoryBar() {
            const filterDiv = document.getElementById('category-filter');
            const LOGO = 'logo.png';
            
            if (currentCategoryFilter === 'all') {
                filterDiv.innerHTML = '<button class="active" data-category="all">← דף הבית</button>';
                filterDiv.querySelector('[data-category="all"]').addEventListener('click', showHomePage);
            } else {
                const subCats = subCategoriesMap[currentCategoryFilter] || [];
                filterDiv.innerHTML = '';

                const backBtn = document.createElement('button');
                backBtn.textContent = '← חזרה';
                backBtn.classList.add('back-btn');
                backBtn.addEventListener('click', () => { showHomePage(); });
                filterDiv.appendChild(backBtn);

                if (subCats.length > 0) {
                    const catImg = (settings && settings.CategoryImages && settings.CategoryImages[currentCategoryFilter]) || LOGO;
                    const allSubBtn = document.createElement('button');
                    const allImg = document.createElement('img');
                    allImg.src = catImg;
                    allImg.alt = 'הכל';
                    const allSpan = document.createElement('span');
                    allSpan.textContent = 'הכל';
                    allSubBtn.appendChild(allImg);
                    allSubBtn.appendChild(allSpan);
                    if (!currentSubCategoryFilter) allSubBtn.classList.add('active');
                    allSubBtn.addEventListener('click', () => {
                        currentSubCategoryFilter = '';
                        renderCategoryBar();
                        applyFilters();
                    });
                    filterDiv.appendChild(allSubBtn);
                    subCats.forEach(sc => {
                        const scImg = (settings && settings.SubCategoryImages && settings.SubCategoryImages[currentCategoryFilter + '::' + sc]) || LOGO;
                        const btn = document.createElement('button');
                        const img = document.createElement('img');
                        img.src = scImg;
                        img.alt = sc;
                        const span = document.createElement('span');
                        span.textContent = sc;
                        btn.appendChild(img);
                        btn.appendChild(span);
                        if (sc === currentSubCategoryFilter) btn.classList.add('active');
                        btn.addEventListener('click', () => {
                            currentSubCategoryFilter = sc;
                            renderCategoryBar();
                            applyFilters();
                        });
                        filterDiv.appendChild(btn);
                    });
                }
            }
        }

        function enterCategory(cat) {
            currentCategoryFilter = cat;
            currentSubCategoryFilter = '';
            document.getElementById('subcategories-section').style.display = 'none';
            document.getElementById('products-browse-section').style.display = 'block';
            document.getElementById('categories-home-section').style.display = 'none';
            document.getElementById('featured-section').style.display = 'none';
            renderCategoryBar();
            applyFilters();
        }

        function enterSubCategory(cat, subCat) {
            currentCategoryFilter = cat;
            currentSubCategoryFilter = subCat;
            document.getElementById('subcategories-section').style.display = 'none';
            document.getElementById('products-browse-section').style.display = 'block';
            document.getElementById('categories-home-section').style.display = 'none';
            document.getElementById('featured-section').style.display = 'none';
            renderCategoryBar();
            applyFilters();
        }
        
        function filterByCategory(category) {
            currentCategoryFilter = category;
            currentSubCategoryFilter = '';
            renderCategoryBar();
            applyFilters();
        }

        let subCategoriesMap = {};

function applySettingsDoc(doc) {
    if (doc.exists) {
        const data = doc.data();
        settings = data;
        categories = data.Categories || [];
        subCategoriesMap = data.SubCategories || {};
        updateCategoryFilter();
        renderCategoriesStrip();
        renderFeaturedProducts();
    } else {
        settings = { Shipping: { Method: 'fixed', Value: 30, FreeThreshold: 0 }, Coupons: [], Categories: [], SubCategories: {} };
        subCategoriesMap = {};
    }
}

function loadSettings() {
    // Paint from the local cache immediately on repeat visits; the server read below refreshes it.
    let serverApplied = false;
    db.collection('Settings').doc('main').get({ source: 'cache' })
        .then(doc => { if (!serverApplied && doc.exists) applySettingsDoc(doc); })
        .catch(() => {});
    return fetchSettingsMain()
        .then(doc => { serverApplied = true; applySettingsDoc(doc); })
        .catch(err => {
            console.error('Settings error:', err);
            settings = { Shipping: { Method: 'fixed', Value: 30, FreeThreshold: 0 }, Coupons: [], Categories: [], SubCategories: {} };
            subCategoriesMap = {};
        });
}

function fetchProducts() {
    let lastSignature = '';
    let deepLinkHandled = false;

    const applyProducts = snap => {
        const list = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        const signature = JSON.stringify(list);
        if (signature === lastSignature) return;
        lastSignature = signature;
        products = list;
        preloadAllProductImages(products);
        renderFeaturedProducts();
        if (!deepLinkHandled) {
            deepLinkHandled = true;
            handleDeepLink();
        }
    };

    const showError = () => {
        productsContainer.innerHTML = `<div style="text-align:center;padding:60px;width:100%;grid-column:1/-1;">
            <div style="font-size:3em;margin-bottom:15px;">⚠️</div>
            <p style="font-size:1.1em;color:#ff3d2e;font-weight:bold;">שגיאה בטעינת המוצרים</p>
            <button onclick="location.reload()" style="background:#ff3d2e;color:white;border:none;padding:12px 24px;border-radius:0;cursor:pointer;font-size:1em;font-weight:bold;">רענן דף</button>
        </div>`;
    };

    const ref = db.collection('soccer_shirts');
    let serverLoaded = false;

    // Repeat visits: show cached products right away, then refresh from the server.
    ref.get({ source: 'cache' })
        .then(snap => { if (!serverLoaded && !snap.empty) applyProducts(snap); })
        .catch(() => {});

    ref.get()
        .then(snap => { serverLoaded = true; applyProducts(snap); })
        .catch(err => {
            console.warn('Products fetch failed:', err);
            if (!lastSignature) showError();
        });
}

function calculateShipping() {
            if (!settings || !settings.Shipping) { shippingCost = 0; return; }
            const shipping = settings.Shipping;

            const itemsWithCustomShipping = [];
            const itemsWithoutCustomShipping = [];

            cart.forEach(item => {
                const product = products.find(p => p.id === item.id);
                const effectiveCustomShipping = (item.customShipping !== undefined && item.customShipping >= 0)
                    ? item.customShipping
                    : (product && product.customShipping !== undefined && product.customShipping >= 0)
                        ? product.customShipping
                        : undefined;

                if (effectiveCustomShipping !== undefined) {
                    itemsWithCustomShipping.push({ item, product, customShipping: effectiveCustomShipping });
                } else {
                    itemsWithoutCustomShipping.push({ item, product });
                }
            });

            const customShippingTotal = itemsWithCustomShipping.reduce((sum, { item, customShipping }) => {
                return sum + customShipping * item.quantity;
            }, 0);

            let globalShipping = 0;

            if (itemsWithoutCustomShipping.length > 0) {
                const subtotalWithoutCustom = itemsWithoutCustomShipping.reduce((sum, { item }) => {
                    return sum + item.price * item.quantity;
                }, 0);

                if (shipping.Method === 'percentage') {
                    globalShipping = (subtotalWithoutCustom * shipping.Value) / 100;
                } else if (shipping.Method === 'per_item') {
                    const countWithout = itemsWithoutCustomShipping.reduce((sum, { item }) => sum + item.quantity, 0);
                    globalShipping = shipping.Value * countWithout;
                } else {
                    globalShipping = shipping.Value;
                }
            } else if (itemsWithCustomShipping.length > 0 && shipping.Method === 'fixed') {
                globalShipping = 0;
            }

            shippingCost = customShippingTotal + globalShipping;

            if (shipping.FreeThreshold > 0 && subtotal >= shipping.FreeThreshold) {
                shippingCost = 0;
                shippingInfoElement.innerHTML = '<strong style="color: #28a745;">✓ זכאי למשלוח חינם!</strong>';
                return;
            }

            if (shipping.FreeThreshold > 0) {
                const remaining = shipping.FreeThreshold - subtotal;
                if (remaining > 0) {
                    shippingInfoElement.innerHTML = `הוסף עוד ${remaining.toFixed(2)}₪ וקבל משלוח חינם!`;
                } else {
                    shippingInfoElement.innerHTML = '';
                }
            } else {
                shippingInfoElement.innerHTML = '';
            }
        }

              function applyCouponDiscount() {
            if (appliedGiftCard) {
                // שובר מתנה מקזז מהסכום הכולל (מוצרים + משלוח), עד גובה היתרה הזמינה
                const maxDiscount = subtotal + shippingCost;
                return Math.min(appliedGiftCard.remainingAmount, maxDiscount);
            }
            if (!appliedCoupon) return 0;
            let discount = 0;
            if (appliedCoupon.Type === 'free_shipping') {
                discount = shippingCost;
                shippingCost = 0;
            } else if (appliedCoupon.Type === 'fixed_discount') {
                discount = Math.min(appliedCoupon.Value, subtotal);
            } else if (appliedCoupon.Type === 'percentage_discount') {
                discount = (subtotal * appliedCoupon.Value) / 100;
            }
            return discount;
        }

function buildShippingBreakdown() {
            if (!settings || !settings.Shipping || cart.length === 0) return '';
            
            const lines = [];
            
            cart.forEach(item => {
                const product = products.find(p => p.id === item.id);
                const effectiveCustomShipping = (item.customShipping !== undefined && item.customShipping >= 0)
                    ? item.customShipping
                    : (product && product.customShipping !== undefined && product.customShipping >= 0)
                        ? product.customShipping
                        : undefined;

                if (effectiveCustomShipping !== undefined) {
                    if (effectiveCustomShipping > 0) {
                        lines.push(`<div style="font-size:0.8em;color:#888;margin-top:3px;">• ${item.name}: ${effectiveCustomShipping.toFixed(2)}₪</div>`);
                    }
                } else if (settings.Shipping.Method === 'per_item') {
                    lines.push(`<div style="font-size:0.8em;color:#888;margin-top:3px;">• ${item.name}: ${(settings.Shipping.Value * item.quantity).toFixed(2)}₪</div>`);
                }
            });
            
            if (lines.length === 0) return '';
            return '<div style="margin-top:4px;">' + lines.join('') + '</div>';
        }
        
function updateCartDisplay() {
            cartItemsList.innerHTML = '';
            subtotal = 0;

            if (cart.length === 0) {
                cartItemsList.innerHTML = `
                    <div class="empty-cart-message">
                        <div class="empty-icon">🛒</div>
                        <p>העגלה ריקה</p>
                        <p style="font-size: 0.9em; color: #999;">הוסף מוצרים כדי להמשיך</p>
                    </div>
                `;
                shippingInfoElement.innerHTML = '';
            } else {
                cart.forEach(item => {
                    const listItem = document.createElement('li');
                    let optionsText = '';
                    if (item.selectedOptions) {
                        Object.keys(item.selectedOptions).forEach(key => {
                            if (item.selectedOptions[key]) {
                                optionsText += `${key}: ${item.selectedOptions[key]} `;
                            }
                        });
                    }
                    const freebieTag = item.isFreebie ? '<span class="freebie-badge">מתנה</span>' : '';

                    const quantityControlsHTML = item.isGiftCard
                        ? `<span style="font-weight:600;padding:0 6px;">${item.quantity}</span>`
                        : `<button class="decrease-quantity" data-cart-index="${cart.indexOf(item)}">-</button>
                           <span>${item.quantity}</span>
                           <button class="increase-quantity" data-cart-index="${cart.indexOf(item)}">+</button>`;

                    listItem.innerHTML = `
                        <div class="cart-item-details">
                            <img src="${imgUrl(item.displayImage || item.image, 140)}" data-orig="${item.displayImage || item.image}" alt="${item.name}" loading="lazy" decoding="async">
                            <div class="cart-item-info">
                                <span><strong>${freebieTag}${item.name}</strong></span>
                                ${optionsText ? `<span style="font-size:0.85em;color:#666;">${optionsText}</span>` : ''}
                                <span style="color:#28a745;font-weight:600;">${item.price.toFixed(2)} ₪</span>
                            </div>
                        </div>
                        <div class="cart-item-quantity">
                            ${quantityControlsHTML}
                        </div>
                        <button class="remove-from-cart" data-cart-index="${cart.indexOf(item)}" title="הסר">🗑</button>
                    `;
                    cartItemsList.appendChild(listItem);
                    subtotal += item.price * item.quantity;
                });
            }

            calculateShipping();
            const couponDiscount = applyCouponDiscount();
            
            updatePointsUsage();
            
            total = subtotal + shippingCost - couponDiscount - pointsDiscount;
            if (total < 0) total = 0;

            // Build cart totals dynamically
            const cartTotalsSection = document.querySelector('.cart-totals');
            let totalsHTML = `
                <div class="total-row">
                    <span>סה"כ מוצרים:</span>
                    <span>${subtotal.toFixed(2)} ₪</span>
                </div>
                <div class="total-row">
                    <span>דמי משלוח:${buildShippingBreakdown()}</span>
                    <span>${shippingCost.toFixed(2)} ₪</span>
                </div>
            `;

              if (couponDiscount > 0) {
                const discountLabel = appliedGiftCard ? 'שובר מתנה:' : 'הנחת קופון:';
                totalsHTML += `
                <div class="total-row" style="color: #28a745;">
                    <span>${discountLabel}</span>
                    <span>-${couponDiscount.toFixed(2)} ₪</span>
                </div>
                `;
            }

            if (pointsDiscount > 0) {
                totalsHTML += `
                <div class="total-row" style="color: #28a745;">
                    <span>הנחת נקודות:</span>
                    <span>-${pointsDiscount.toFixed(2)} ₪</span>
                </div>
                `;
            }

            totalsHTML += `
                <div class="total-row grand-total">
                    <span>סה"כ לתשלום:</span>
                    <span>${total.toFixed(2)} ₪</span>
                </div>
            `;

            cartTotalsSection.innerHTML = totalsHTML;

            updateCartButton();
            saveCartToStorage();
            
            if (cartOpen) {
    loadPayPalSDK().then(() => renderPayPalButton());
}
        }

        function removeFromCart(cartIndex) {
            cart.splice(cartIndex, 1);
            updateCartDisplay();
        }

        function addToCart(productId, selectedOptions, displayImage, finalPrice, isFreebie = false) {
            const productToAdd = products.find(p => p.id === productId);

            const existingItemIndex = cart.findIndex(item => {
                if (item.id !== productToAdd.id) return false;
                if (item.isFreebie !== isFreebie) return false;
                if (!item.selectedOptions && !selectedOptions) return true;
                if (!item.selectedOptions || !selectedOptions) return false;
                return JSON.stringify(item.selectedOptions) === JSON.stringify(selectedOptions);
            });

            if (existingItemIndex !== -1) {
                cart[existingItemIndex].quantity++;
            } else {
                const originalPrice = isProductOnSale(productToAdd) && !isFreebie ? productToAdd.price : null;
                cart.push({
                    ...productToAdd,
                    quantity: 1,
                    price: finalPrice,
                    originalPrice: originalPrice,
                    selectedOptions: selectedOptions,
                    displayImage: displayImage,
                    isFreebie: isFreebie
                });
            }
            updateCartDisplay();
            openCart();
        }

        function changeQuantity(cartIndex, change) {
            if (cart[cartIndex]) {
                cart[cartIndex].quantity += change;
                if (cart[cartIndex].quantity < 1) cart.splice(cartIndex, 1);
                updateCartDisplay();
            }
        }

        cartItemsList.addEventListener('click', (event) => {
            const cartIndex = parseInt(event.target.dataset.cartIndex);
            if (!isNaN(cartIndex)) {
                if (event.target.classList.contains('increase-quantity')) changeQuantity(cartIndex, 1);
                else if (event.target.classList.contains('decrease-quantity')) changeQuantity(cartIndex, -1);
                else if (event.target.classList.contains('remove-from-cart')) removeFromCart(cartIndex);
            }
        });

applyCouponBtn.addEventListener('click', async () => {
            const code = couponInput.value.trim();
            if (!code) { couponMessage.innerHTML = '<span style="color: red;">אנא הזן קוד קופון</span>'; return; }

            // ===== בדיקה אם זה שובר מתנה לפני בדיקת קופון רגיל =====
            couponMessage.innerHTML = '<span style="color:#888;">בודק קוד...</span>';
            try {
                const giftResult = await checkAndApplyGiftCard(code);
                if (giftResult) {
                    if (giftResult.error) {
                        couponMessage.innerHTML = `<span style="color: red;">${giftResult.error}</span>`;
                        return;
                    }
                    appliedGiftCard = giftResult;
                    appliedCoupon = null;
                    couponInput.disabled = true;
                    updateCartDisplay();
                    couponMessage.innerHTML = `<span class="coupon-applied">✓ שובר מתנה הוחל! יתרה: ${giftResult.remainingAmount.toFixed(2)} ₪</span>`;
                    return;
                }
            } catch (e) {
                console.error('Gift card check error:', e);
            }

            if (!settings || !settings.Coupons) { couponMessage.innerHTML = '<span style="color: red;">קוד קופון לא תקין</span>'; return; }
            
            const coupon = settings.Coupons.find(c => c.Code === code);
            if (!coupon) { couponMessage.innerHTML = '<span style="color: red;">קוד קופון לא קיים</span>'; return; }
            appliedGiftCard = null;
            
            if (coupon.ExpiryDate) {
                const expiry = new Date(coupon.ExpiryDate);
                const today = new Date();
                today.setHours(0, 0, 0, 0);
                if (expiry < today) { couponMessage.innerHTML = '<span style="color: red;">תוקף הקופון עבר</span>'; return; }
            }

            if (appliedCoupon && appliedCoupon.Type === 'free_product' && appliedCoupon.ProductId) {
                cart = cart.filter(item => !(item.id === appliedCoupon.ProductId && item.isFreebie));
            }
            appliedCoupon = coupon;

            if (coupon.Type === 'free_product' && coupon.ProductId) {
                const freeProduct = products.find(p => p.id === coupon.ProductId);
                if (freeProduct) {
                    const exists = cart.find(item => item.id === coupon.ProductId && item.isFreebie);
                    if (!exists) {
                        if (freeProduct.customFields && freeProduct.customFields.length > 0) {
                            const hasUnfilledRequired = freeProduct.customFields.some(field => {
                                if (!field.required) return false;
                                if (coupon.SelectedOptions && coupon.SelectedOptions[field.name]) return false;
                                return true;
                            });
                            const hasTextFields = freeProduct.customFields.some(field => field.type === 'text');
                            if (hasUnfilledRequired || hasTextFields) {
                                couponLockedOptions = coupon.SelectedOptions || {};
                                isCouponProduct = true;
                                openProductModal(coupon.ProductId, true);
                                couponMessage.innerHTML = '<span style="color: #3498db;">אנא מלא את הפרטים החסרים למוצר המתנה</span>';
                                return;
                            }
                        }
                        addToCart(coupon.ProductId, coupon.SelectedOptions || {}, freeProduct.image, 0, true);
                    }
                }
            }

            updateCartDisplay();
            couponMessage.innerHTML = '<span class="coupon-applied">✓ קופון הוחל בהצלחה!</span>';
        });

    function openProductModal(productId, isCouponFreebie = false, preselectedOptions = {}) {
        const product = products.find(p => p.id === productId);
        if (!product) return;

        setModalImage(product.image);
        modalProductImage.alt = product.name;
        modalProductTitle.textContent = product.name;
        modalProductDescription.innerHTML = (product.description || '').replace(/\n/g, '<br>');

        const onSale = isProductOnSale(product);
        const effectivePrice = getEffectivePrice(product);
        currentProductPrice = isCouponFreebie ? 0 : effectivePrice;

        if (isCouponFreebie) {
            modalProductPrice.innerHTML = '<span style="color: #28a745; font-weight: 900;">מתנה - 0.00 ₪</span>';
        } else if (onSale) {
            modalProductPrice.innerHTML = `
                <span class="price on-sale">
                    <span class="original-price">${product.price.toFixed(2)} ₪</span>
                    <span class="sale-price">${product.salePrice.toFixed(2)} ₪</span>
                </span>`;
        } else {
            modalProductPrice.textContent = `${currentProductPrice.toFixed(2)} ₪`;
        }

        const existingCarousel = document.getElementById('size-charts-carousel-section');
        if (existingCarousel) existingCarousel.remove();

        if (product.sizeCharts && product.sizeCharts.length > 0) {
            const carouselSection = document.createElement('div');
            carouselSection.id = 'size-charts-carousel-section';
            carouselSection.className = 'size-charts-carousel';

            const titleDiv = document.createElement('div');
            titleDiv.className = 'size-charts-carousel-title';
            titleDiv.textContent = `טבלת מידות`;
            carouselSection.appendChild(titleDiv);

            const trackContainer = document.createElement('div');
            trackContainer.className = 'carousel-track-container';

            const track = document.createElement('div');
            track.className = 'carousel-track';
            track.style.cssText = 'display:flex; transition: transform 0.3s ease; will-change: transform;';

            product.sizeCharts.forEach((chart, i) => {
                const img = document.createElement('img');
                img.src = chart;
                img.alt = `טבלת מידות ${i + 1}`;
                img.style.cssText = 'flex-shrink:0; width:100%; max-height:300px; object-fit:contain; background:#fafafa; cursor:zoom-in; display:block;';
                img.addEventListener('click', () => openSizeChartZoom(chart));
                track.appendChild(img);
            });

            trackContainer.appendChild(track);
            carouselSection.appendChild(trackContainer);

            if (product.sizeCharts.length > 1) {
                let currentSlide = 0;
                const totalSlides = product.sizeCharts.length;

                const controls = document.createElement('div');
                controls.className = 'carousel-controls';

                const prevBtn = document.createElement('button');
                prevBtn.className = 'carousel-btn';
                prevBtn.textContent = '‹';
                prevBtn.type = 'button';
                prevBtn.disabled = true;

                const counter = document.createElement('span');
                counter.className = 'carousel-counter';
                counter.textContent = `1 / ${totalSlides}`;

                const nextBtn = document.createElement('button');
                nextBtn.className = 'carousel-btn';
                nextBtn.textContent = '›';
                nextBtn.type = 'button';

                function goToSlide(index) {
                    currentSlide = index;
                    const imgs = track.querySelectorAll('img');
                    const slideWidth = imgs[0] ? imgs[0].getBoundingClientRect().width : trackContainer.getBoundingClientRect().width;
                    track.style.transform = `translateX(${currentSlide * slideWidth}px)`;
                    counter.textContent = `${currentSlide + 1} / ${totalSlides}`;
                    prevBtn.disabled = currentSlide === 0;
                    nextBtn.disabled = currentSlide === totalSlides - 1;
                }

                prevBtn.addEventListener('click', () => { if (currentSlide > 0) goToSlide(currentSlide - 1); });
                nextBtn.addEventListener('click', () => { if (currentSlide < totalSlides - 1) goToSlide(currentSlide + 1); });

                controls.appendChild(prevBtn);
                controls.appendChild(counter);
                controls.appendChild(nextBtn);
                carouselSection.appendChild(controls);
            }

            customOptionsContainer.parentNode.insertBefore(carouselSection, modalAddToCartBtn);
        }

        currentProductOptions = {};
        customOptionsContainer.innerHTML = '';

if (product.customFields && product.customFields.length > 0) {
            product.customFields.forEach((field, index) => {
                const optionGroup = document.createElement('div');
                optionGroup.className = 'option-group';

                const isLocked = isCouponFreebie && couponLockedOptions && couponLockedOptions[field.name];
                const preselectedValue = preselectedOptions[field.name] || '';

                const label = document.createElement('label');
                label.textContent = field.name + (field.required ? ' *' : '') + ':';
                if (field.extraPrice && field.extraPrice > 0 && !isCouponFreebie) {
                    const priceTag = document.createElement('span');
                    priceTag.className = 'option-price-tag';
                    priceTag.textContent = ` (+${field.extraPrice.toFixed(2)}₪)`;
                    label.appendChild(priceTag);
                }
                optionGroup.appendChild(label);

                if (field.type === 'select') {
                    const select = document.createElement('select');
                    select.id = `custom-field-${index}`;
                    select.dataset.fieldExtraPrice = (!isCouponFreebie && field.extraPrice) ? field.extraPrice : 0;
                    select.innerHTML = '<option value="" data-extra-price="0">בחר ' + field.name + '</option>';

                    field.options.forEach(option => {
                        const opt = document.createElement('option');
                        opt.value = option.value;
                        const optionPrice = (!isCouponFreebie && option.extraPrice) ? option.extraPrice : 0;
                        opt.textContent = option.value + (optionPrice > 0 ? ` (+${optionPrice.toFixed(2)}₪)` : '');
                        opt.dataset.image = option.image || '';
                        opt.dataset.extraPrice = optionPrice;

                        const shouldSelect =
                            (isLocked && option.value === couponLockedOptions[field.name]) ||
                            (!isLocked && preselectedValue && option.value === preselectedValue);
                        if (shouldSelect) opt.selected = true;

                        select.appendChild(opt);
                    });

                        if (isLocked) {
                        select.disabled = true;
                        select.classList.add('locked-option');
                        currentProductOptions[field.name] = couponLockedOptions[field.name];
                        const lockedOption = field.options.find(o => o.value === couponLockedOptions[field.name]);
                        if (lockedOption && lockedOption.image) setModalImage(lockedOption.image);
                    } else if (preselectedValue) {
                        currentProductOptions[field.name] = preselectedValue;
                        const preOpt = field.options.find(o => o.value === preselectedValue);
                        if (preOpt && preOpt.image) setModalImage(preOpt.image);
                        updateModalPrice();
                    }

                    select.addEventListener('change', (e) => {
                        currentProductOptions[field.name] = e.target.value;
                        const selectedOption = field.options.find(o => o.value === e.target.value);
                        if (selectedOption && selectedOption.image) setModalImage(selectedOption.image);
                        else setModalImage(product.image);
                        if (!isCouponFreebie) updateModalPrice();
                    });
                    optionGroup.appendChild(select);
                } else if (field.type === 'text') {
                    const input = document.createElement('input');
                    input.type = 'text';
                    input.id = `custom-field-${index}`;
                    input.placeholder = 'הזן ' + field.name;
                    input.dataset.fieldExtraPrice = (!isCouponFreebie && field.extraPrice) ? field.extraPrice : 0;

                    if (preselectedValue) {
                        input.value = preselectedValue;
                        currentProductOptions[field.name] = preselectedValue;
                        updateModalPrice();
                    }

                        if (preselectedValue) {
                        input.value = preselectedValue;
                        currentProductOptions[field.name] = preselectedValue;
                        updateModalPrice();
                    }

                    input.addEventListener('input', (e) => {
                        currentProductOptions[field.name] = e.target.value;
                        if (!isCouponFreebie) updateModalPrice();
                    });
                    optionGroup.appendChild(input);
                }
                customOptionsContainer.appendChild(optionGroup);
            });
        }

productModal.style.display = 'flex';
        currentModalProductId = product.id;
        const hashOptions = Object.keys(preselectedOptions).length > 0
            ? '?' + Object.entries(preselectedOptions).map(([k, v]) =>
                encodeURIComponent(k).replace(/%2F/gi, '%252F') + '=' +
                encodeURIComponent(v).replace(/%2F/gi, '%252F')
              ).join('&')
            : '';
        window.history.replaceState(null, '', window.location.pathname + window.location.search + '#product:' + encodeURIComponent(product.name) + hashOptions);
    }

        function updateModalPrice() {
            const product = products.find(p => p.id === currentModalProductId);
            if (!product) return;

            const basePrice = getEffectivePrice(product);
            let totalPrice = basePrice;

            if (product.customFields) {
                product.customFields.forEach((field, index) => {
                    const fieldElement = document.getElementById(`custom-field-${index}`);
                    if (!fieldElement) return;
                    const fieldExtraPrice = parseFloat(field.extraPrice) || 0;
                    if (field.type === 'select' && fieldElement.value) {
                        totalPrice += fieldExtraPrice;
                        const selectedOption = fieldElement.options[fieldElement.selectedIndex];
                        const optionExtraPrice = parseFloat(selectedOption.dataset.extraPrice) || 0;
                        totalPrice += optionExtraPrice;
                    } else if (field.type === 'text' && fieldElement.value) {
                        totalPrice += fieldExtraPrice;
                    }
                });
            }

            currentProductPrice = totalPrice;

            const onSale = isProductOnSale(product);
            if (onSale) {
                const extraCost = totalPrice - basePrice;
                const originalTotalPrice = product.price + extraCost;
                modalProductPrice.innerHTML = `
                    <span class="price on-sale">
                        <span class="original-price">${originalTotalPrice.toFixed(2)} ₪</span>
                        <span class="sale-price">${totalPrice.toFixed(2)} ₪</span>
                    </span>`;
            } else {
                modalProductPrice.textContent = `${totalPrice.toFixed(2)} ₪`;
            }
        }

        modalAddToCartBtn.addEventListener('click', function () {
            const product = products.find(p => p.id === currentModalProductId);
            if (!product) return;

            if (product.customFields && product.customFields.length > 0) {
                for (let i = 0; i < product.customFields.length; i++) {
                    const field = product.customFields[i];
                    if (field.required && !currentProductOptions[field.name]) {
                        alert('אנא מלא את השדה: ' + field.name);
                        return;
                    }
                }
            }

            const currentDisplayImage = modalProductImage.dataset.orig || modalProductImage.src;
            addToCart(currentModalProductId, { ...currentProductOptions }, currentDisplayImage, currentProductPrice, isCouponProduct);

            if (isCouponProduct) {
                couponMessage.innerHTML = '<span class="coupon-applied">✓ קופון הוחל בהצלחה!</span>';
                isCouponProduct = false;
                couponLockedOptions = null;
            }

            productModal.style.display = 'none';
            currentProductOptions = {};
        });

function closeProductModal() {
            productModal.style.display = 'none';
            currentProductOptions = {};
            isCouponProduct = false;
            couponLockedOptions = null;
            window.history.replaceState(null, '', window.location.pathname + window.location.search);
        }

        closeProductModalBtn.addEventListener('click', closeProductModal);
        productModal.addEventListener('mousedown', function (e) {
            if (e.target === productModal) closeProductModal();
        });

        window.addEventListener('keydown', function (e) {
            if (productModal.style.display === 'flex' && e.key === 'Escape') closeProductModal();
        });

        contactForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const contactData = {
                name: document.getElementById('contact-name').value,
                phone: document.getElementById('contact-phone').value,
                email: document.getElementById('contact-email').value,
                message: document.getElementById('contact-message').value,
                createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                status: 'open',
                linkedOrderId: null
            };
            try {
                const ordersSnapshot = await db.collection('orders')
                    .where('customerPhone', '==', contactData.phone)
                    .where('customerEmail', '==', contactData.email).get();
                if (!ordersSnapshot.empty && ordersSnapshot.docs.length === 1) {
                    contactData.linkedOrderId = ordersSnapshot.docs[0].id;
                }
                await db.collection('ContactLeads').add(contactData);
                alert('הפנייה נשלחה בהצלחה! ניצור איתך קשר בהקדם.');
                contactForm.reset();
            } catch (error) {
                console.error('Error submitting contact form:', error);
                alert('אירעה שגיאה בשליחת הפנייה. אנא נסה שוב.');
            }
        });

        function getFullAddress() {
            const street = document.getElementById('address-street').value.trim();
            const house = document.getElementById('address-house').value.trim();
            const city = document.getElementById('address-city').value.trim();
            const country = document.getElementById('address-country').value.trim();
            const zip = document.getElementById('address-zip').value.trim();
            return `${street} ${house}, ${city}, ${country} ${zip}`;
        }

// ===== לוגיקה משותפת ליצירת הזמנה (משמשת גם את PayPal וגם את כפתור האדמין) =====
        async function finalizeOrder(orderPaymentMeta) {
            const name = document.getElementById('name').value;
            const email = document.getElementById('email').value;
            const phone = document.getElementById('phone').value;
            const address = getFullAddress();

            let clubMemberId = currentClubMember ? currentClubMember.id : null;
            const joinClubChecked = document.getElementById('join-club-checkbox').checked;

            if (!currentClubMember && joinClubChecked) {
                const clubPassword = document.getElementById('club-password').value;
                if (clubPassword && clubPassword.length >= 6) {
                    try {
                        const newMember = {
                            name: name,
                            email: email,
                            phone: phone,
                            password: clubPassword,
                            points: 0,
                            address: address,
                            joinDate: firebase.firestore.FieldValue.serverTimestamp(),
                            totalSpent: 0,
                            orderCount: 0
                        };
                        
                        const memberRef = await db.collection('ClubMembers').add(newMember);
                        clubMemberId = memberRef.id;
                        currentClubMember = { id: memberRef.id, ...newMember };
                        saveClubMember();
                        updateClubButton();
                    } catch (error) {
                        console.error('Error creating club member:', error);
                    }
                }
            }

            if (document.getElementById('join-mailing-checkbox').checked) {
                subscribeToMailingList({ name, email, phone, clubMemberId });
            }

            const pointsEarned = Math.floor(total * 0.01);

            const giftDiscountApplied = appliedGiftCard ? Math.min(appliedGiftCard.remainingAmount, subtotal + shippingCost) : 0;

              const orderRef = await db.collection('orders').add({
                customerName: name,
                customerEmail: email,
                customerPhone: phone,
                customerAddress: address,
                items: cart.map(item => ({
                    productId: item.id,
                    productName: item.name,
                    name: item.name,
                    quantity: item.quantity,
                    price: item.price,
                    originalPrice: item.originalPrice || null,
                    selectedOptions: item.selectedOptions || null,
                    isFreebie: item.isFreebie || false
                })),
                subtotal: parseFloat(subtotal.toFixed(2)),
                shippingCost: parseFloat(shippingCost.toFixed(2)),
                totalAmount: parseFloat(total.toFixed(2)),
                appliedCoupon: appliedGiftCard ? appliedGiftCard.code : (appliedCoupon ? appliedCoupon.Code : null),
                couponDetails: appliedCoupon || null,
                giftCardUsed: appliedGiftCard ? { id: appliedGiftCard.id, code: appliedGiftCard.code, amountUsed: parseFloat(giftDiscountApplied.toFixed(2)) } : null,
                clubMemberId: clubMemberId,
                pointsUsed: pointsToUse,
                pointsEarned: pointsEarned,
                orderDate: firebase.firestore.FieldValue.serverTimestamp(),
                status: 'completed',
                completed: false,
                paymentType: orderPaymentMeta.paymentType,
                paypalOrderId: orderPaymentMeta.paypalOrderId,
                orderNotes: document.getElementById('order-notes').value.trim() || null,
            });

const purchasedGiftCards = cart.filter(item => item.isGiftCard && item.giftCardData);
            const linkGiftCardsToShow = [];
            for (const giftItem of purchasedGiftCards) {
                try {
                    const giftResult = await createGiftCardRecord(giftItem.giftCardData, orderPaymentMeta);
                    if (giftResult.deliveryMethod === 'link') {
                        linkGiftCardsToShow.push({
                            link: giftResult.giftLink,
                            recipientName: giftResult.recipientName,
                            amount: giftResult.amount
                        });
                    }
                } catch (e) {
                    console.error('Error creating gift card from cart item:', e);
                }
            }

            // עדכון יתרת שובר המתנה אם נוצל
            if (appliedGiftCard && giftDiscountApplied > 0) {
                try {
                    const newRemaining = parseFloat((appliedGiftCard.remainingAmount - giftDiscountApplied).toFixed(2));
                    await db.collection('GiftCards').doc(appliedGiftCard.id).update({
                        remainingAmount: newRemaining,
                        status: newRemaining <= 0 ? 'redeemed' : 'partially_used',
                        redemptions: firebase.firestore.FieldValue.arrayUnion({
                            orderId: orderRef.id,
                            amountUsed: giftDiscountApplied,
                            date: new Date().toISOString()
                        })
                    });
                } catch (e) { console.error('Error updating gift card balance:', e); }
            }

            if (clubMemberId) {
                try {
                    await db.collection('ClubMembers').doc(clubMemberId).update({
                        points: firebase.firestore.FieldValue.increment(pointsEarned - pointsToUse),
                        totalSpent: firebase.firestore.FieldValue.increment(total),
                        orderCount: firebase.firestore.FieldValue.increment(1)
                    });
                    
                    if (currentClubMember) {
                        currentClubMember.points = (currentClubMember.points || 0) + pointsEarned - pointsToUse;
                        currentClubMember.totalSpent = (currentClubMember.totalSpent || 0) + total;
                        currentClubMember.orderCount = (currentClubMember.orderCount || 0) + 1;
                        saveClubMember();
                    }
                } catch (error) {
                    console.error('Error updating club points:', error);
                }
            }

            const emailSent = await sendReceiptEmail({
                orderId: orderRef.id,
                customerName: name,
                customerEmail: email,
                customerPhone: phone,
                customerAddress: address,
                items: cart,
                subtotal: subtotal,
                shippingCost: shippingCost,
                totalAmount: total,
                appliedCoupon: appliedCoupon ? appliedCoupon.Code : null,
                couponDetails: appliedCoupon
            });

if (emailSent) {
                alert(`תודה לך, ${name}! ההזמנה בוצעה בהצלחה.\nקבלה נשלחה למייל שלך.\nסך הכל: ${total.toFixed(2)} ₪`);
                if (linkGiftCardsToShow.length > 0) {
                    pendingGiftLinksToShow = linkGiftCardsToShow;
                    pendingGiftLinkIndex = 0;
                    showNextPendingGiftLink();
                }
            } else {
                const overlay = document.createElement('div');
                overlay.style.cssText = `
                    position: fixed; top: 0; left: 0; right: 0; bottom: 0;
                    background: rgba(0,0,0,0.75); z-index: 9999;
                    display: flex; align-items: center; justify-content: center;
                `;
                overlay.innerHTML = `
                    <div style="background: white; border-radius: 0; padding: 40px; max-width: 400px; width: 90%; text-align: center; direction: rtl;">
                        <div style="font-size: 2.5em; margin-bottom: 15px;">✅</div>
                        <h2 style="color: #1a1a1a; margin-bottom: 10px;">ההזמנה בוצעה בהצלחה!</h2>
                        <p style="color: #555; margin-bottom: 8px;">תודה לך, ${name}!</p>
                        <p style="color: #555; margin-bottom: 20px;">סך הכל: <strong>${total.toFixed(2)} ₪</strong></p>
                        <div style="background: #fff5e6; border: 1px solid #ffd54f; border-radius: 0; padding: 15px; margin-bottom: 20px;">
                            <p style="color: #d35400; font-weight: 600; margin-bottom: 5px;">שגיאה בשליחת הקבלה למייל</p>
                            <p style="color: #666; font-size: 0.9em;">מעביר אותך לחשבונית בעוד...</p>
                        </div>
                        <div style="font-size: 3em; font-weight: 900; color: #ff3d2e;" id="countdown-num">3</div>
                    </div>
                `;
                document.body.appendChild(overlay);

                let count = 3;
                const countdownEl = overlay.querySelector('#countdown-num');
                const timer = setInterval(() => {
                    count--;
                    countdownEl.textContent = count;
                    if (count <= 0) {
                        clearInterval(timer);
                        document.body.removeChild(overlay);
                        if (linkGiftCardsToShow.length > 0) {
                            pendingGiftLinksToShow = linkGiftCardsToShow;
                            pendingGiftLinkIndex = 0;
                            showNextPendingGiftLink();
                        } else {
                            window.open(`../invoice.html#${orderRef.id}`, '_blank');
                        }
                    }
                }, 1000);
            }

            cart = [];
            appliedCoupon = null;
            appliedGiftCard = null;
            pointsToUse = 0;
            pointsDiscount = 0;
            couponInput.value = '';
            couponInput.disabled = false;
            applyCouponBtn.disabled = false;
            couponMessage.innerHTML = '';

            const pointsSlider = document.getElementById('points-slider');
            if (pointsSlider) {
                pointsSlider.value = pointsSlider.min || 10;
            }

            localStorage.removeItem('vipshirts_cart');
            localStorage.removeItem('vipshirts_coupon');
            updateCartDisplay();
            updateClubModal();
            checkoutForm.reset();
            closeCart();
        }

function renderPayPalButton() {
            const container = document.getElementById('paypal-button-container');
            if (!container) return;
            
            container.innerHTML = "";
            
            if (cart.length === 0) return;

            // ===== טוטל 0 ש"ח (למשל בזכות נקודות/קופון/שובר): כפתור "שלח הזמנה" לכל לקוח =====
            if (total <= 0) {
                const freeOrderBtn = document.createElement('button');
                freeOrderBtn.type = 'button';
                freeOrderBtn.textContent = 'שלח הזמנה';
                freeOrderBtn.style.cssText = `
                    width: 100%;
                    background: #28a745;
                    color: #fff;
                    border: none;
                    padding: 14px;
                    border-radius: 0;
                    font-size: 1.05em;
                    font-weight: 800;
                    cursor: pointer;
                    font-family: 'Heebo', Arial, sans-serif;
                    box-shadow: none;
                    transition: background 0.2s, transform 0.15s;
                `;
                freeOrderBtn.addEventListener('click', async () => {
                    freeOrderBtn.disabled = true;
                    freeOrderBtn.textContent = 'שולח הזמנה...';
                    try {
                        await finalizeOrder({ paymentType: 'free_order', paypalOrderId: null });
                    } catch (error) {
                        console.error('Error:', error);
                        alert("אירעה שגיאה בתהליך שליחת ההזמנה. נסה שוב.");
                        freeOrderBtn.disabled = false;
                        freeOrderBtn.textContent = 'שלח הזמנה';
                    }
                });
                container.appendChild(freeOrderBtn);
                return;
            }

            // ===== מצב אדמין: כפתור "שלח הזמנה" במקום PayPal (לסכום > 0) =====
            if (isAdminCheckoutActive()) {
                const adminBtn = document.createElement('button');
                adminBtn.type = 'button';
                adminBtn.textContent = 'שלח הזמנה';
                adminBtn.style.cssText = `
                    width: 100%;
                    background: #28a745;
                    color: #fff;
                    border: none;
                    padding: 14px;
                    border-radius: 0;
                    font-size: 1.05em;
                    font-weight: 800;
                    cursor: pointer;
                    font-family: 'Heebo', Arial, sans-serif;
                    box-shadow: none;
                    transition: background 0.2s, transform 0.15s;
                `;
                adminBtn.addEventListener('click', async () => {
                    adminBtn.disabled = true;
                    adminBtn.textContent = 'שולח הזמנה...';
                    try {
                        await finalizeOrder({ paymentType: 'admin_manual', paypalOrderId: null });
                    } catch (error) {
                        console.error('Error:', error);
                        alert("אירעה שגיאה בתהליך שליחת ההזמנה. נסה שוב.");
                        adminBtn.disabled = false;
                        adminBtn.textContent = 'שלח הזמנה';
                    }
                });
                container.appendChild(adminBtn);
                return;
            }

            paypal.Buttons({
                style: { 
                    color: 'blue', 
                    shape: 'pill', 
                    label: 'pay', 
                    height: 45,
                    layout: 'vertical'
                },
                createOrder: function (data, actions) {
                    return actions.order.create({
                        purchase_units: [{
                            amount: { value: total.toFixed(2), currency_code: 'ILS' },
                            description: 'רכישה בVIP Shirts'
                        }]
                    });
                },
                onApprove: function (data, actions) {
                    return actions.order.capture().then(async function (details) {
                        try {
                            await finalizeOrder({ paymentType: 'paypal', paypalOrderId: details.id });
                        } catch (error) {
                            console.error('Error:', error);
                            alert("אירעה שגיאה בתהליך התשלום. נסה שוב.");
                        }
                    });
                },
                onCancel: function () { alert('התשלום בוטל.'); },
                onError: function (err) { alert('שגיאה בתשלום: נסה שוב.'); console.error(err); }
            }).render('#paypal-button-container');
        }

        const EMAILJS_SERVICE_ID = 'service_pypll0n';
        const EMAILJS_TEMPLATE_ID = 'vipshirts';
        const EMAILJS_PUBLIC_KEY = 'f-U3pdugkQiavzAvU';
        emailjs.init(EMAILJS_PUBLIC_KEY);

        async function sendReceiptEmail(orderData) {
            try {
                const productsListHTML = orderData.items.map(item => {
                    const finalName = item.productName || item.name || "מוצר VIP";
                    const optionsText = item.selectedOptions
                        ? Object.entries(item.selectedOptions).filter(([_, value]) => value).map(([key, value]) => `${key}: ${value}`).join(', ')
                        : '';
                    const freebieTag = item.isFreebie ? ' <strong style="color: #28a745;">(מתנה)</strong>' : '';
                    let priceDisplay = `₪${item.price.toFixed(2)}`;
                    if (item.originalPrice && item.originalPrice > item.price && !item.isFreebie) {
                        priceDisplay = `<span style="text-decoration: line-through; color: #999; font-size: 0.9em;">₪${item.originalPrice.toFixed(2)}</span><br><span style="color: #e74c3c; font-weight: bold;">₪${item.price.toFixed(2)}</span>`;
                    }
                    const productDescription = `<div style="font-weight: bold; margin-bottom: 4px;">${finalName}${freebieTag}</div>${optionsText ? `<div style="font-size: 13px; color: #666;">(${optionsText})</div>` : ''}`;
                    return `<tr>
                        <td style="padding: 12px; border-bottom: 1px solid #eee; text-align: right; vertical-align: top;">${productDescription}</td>
                        <td style="padding: 12px; border-bottom: 1px solid #eee; text-align: right; vertical-align: top;">${item.quantity}</td>
                        <td style="padding: 12px; border-bottom: 1px solid #eee; text-align: right; vertical-align: top;">${priceDisplay}</td>
                        <td style="padding: 12px; border-bottom: 1px solid #eee; text-align: right; vertical-align: top;">₪${(item.price * item.quantity).toFixed(2)}</td>
                    </tr>`;
                }).join('');

                let discountAmount = 0;
                const coupon = orderData.couponDetails;
                if (orderData.appliedCoupon && coupon) {
                    if (coupon.Type === 'fixed_discount') discountAmount = coupon.Value;
                    else if (coupon.Type === 'percentage_discount') discountAmount = (orderData.subtotal * coupon.Value) / 100;
                }

                const templateParams = {
                    to_email: orderData.customerEmail,
                    to_name: orderData.customerName,
                    name: orderData.customerName,
                    email: orderData.customerEmail,
                    phone: orderData.customerPhone,
                    address: orderData.customerAddress,
                    order_id: orderData.orderId,
                    date: new Date().toLocaleDateString('he-IL', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
                    products_list: productsListHTML,
                    subtotal: orderData.subtotal.toFixed(2),
                    coupon_code: orderData.appliedCoupon || '',
                    discount_amount: discountAmount.toFixed(2),
                    shipping_cost: orderData.shippingCost.toFixed(2),
                    total_amount: orderData.totalAmount.toFixed(2),
                    order_notes: orderData.orderNotes || 'אין הערות',
                };

                const response = await emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, templateParams);
                console.log('Email sent successfully:', response);
                return true;
            } catch (error) {
                console.error('Error sending email:', error);
                return false;
            }
        }

        // ===== COUNTDOWN =====
// ===== COUNTDOWN =====
let countdownInterval = null;
let matchWidgetInterval = null;
let countdownCfg = null;

function handleCountdownBtnClick(btnUrl) {
    if (!btnUrl) return;
    if (btnUrl.startsWith('#')) {
        const raw = decodeURIComponent(btnUrl.substring(1));
        if (raw.startsWith('category:')) {
            const catName = raw.substring('category:'.length).trim();
            const matched = categories.find(c => c.toLowerCase() === catName.toLowerCase());
            if (matched) { enterCategory(matched); return; }
        }
        if (raw.startsWith('subcategory:')) {
            const parts = raw.substring('subcategory:'.length).split(':');
            if (parts.length >= 2) {
                const matchedCat = categories.find(c => c.toLowerCase() === parts[0].trim().toLowerCase());
                if (matchedCat) {
                    const subCats = subCategoriesMap[matchedCat] || [];
                    const matchedSub = subCats.find(s => s.toLowerCase() === parts[1].trim().toLowerCase());
                    if (matchedSub) { enterSubCategory(matchedCat, matchedSub); return; }
                    enterCategory(matchedCat); return;
                }
            }
        }
        if (raw.startsWith('product:')) {
            const productName = raw.substring('product:'.length).split('?')[0].trim();
            const product = products.find(p => p.name.trim().toLowerCase() === productName.toLowerCase());
            if (product) { openProductModal(product.id); return; }
        }
        window.location.hash = btnUrl.substring(1);
        handleDeepLink();
    } else {
        window.open(btnUrl, '_blank');
    }
}

function openShirtByName(productName) {
    if (!productName) return;
    const product = products.find(p => p.name.trim().toLowerCase() === productName.trim().toLowerCase());
    if (product) { openProductModal(product.id); }
}

function removeHebrewVowels(text) {
    return text.replace(/[\u0591-\u05C7]/g, "");
}

async function translateTeamName(englishName) {
    if (!englishName) return "";
    if (englishName.toLowerCase() === 'usa') return 'ארה"ב';
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=he&dt=t&q=${encodeURIComponent(englishName)}`;
    try {
        const response = await fetch(url);
        const data = await response.json();
        let translated = "";
        data[0].forEach(s => { if (s[0]) translated += s[0]; });
        return removeHebrewVowels(translated.trim());
    } catch(e) { return englishName; }
}

/* ────────────────────────────────────────────────
   MATCH WIDGET — shows only the next/live match
   with a countdown timer until kickoff
   ──────────────────────────────────────────────── */
async function renderMatchWidget(cfg) {
    const widget = document.getElementById('match-widget');
    if (!widget) return;

    // Hide widget if mode doesn't include match
    const mode = cfg.displayMode || (cfg.showMatch ? 'both' : 'countdown_only');
    if (mode === 'countdown_only' || mode === 'none') {
        widget.style.display = 'none';
        return;
    }

    try {
        const response = await fetch('https://site.api.espn.com/apis/site/v2/sports/soccer/fifa.world/scoreboard');
        const data = await response.json();
        if (!data.events || data.events.length === 0) { widget.style.display = 'none'; return; }

        // Priority: live match first, then next upcoming
        const liveMatch = data.events.find(e => e.status.type.state === 'in');
        const nextMatch = (() => {
            const upcoming = data.events
                .filter(e => e.status.type.state === 'pre')
                .sort((a, b) => new Date(a.date) - new Date(b.date));
            return upcoming.length > 0 ? upcoming[0] : null;
        })();

        const match = liveMatch || nextMatch;
        if (!match) { widget.style.display = 'none'; return; }

        const competition = match.competitions[0];
        const home = competition.competitors.find(c => c.homeAway === 'home');
        const away = competition.competitors.find(c => c.homeAway === 'away');
        const isLive = match.status.type.state === 'in';

        const homeName = await translateTeamName(home.team.displayName);
        const awayName = await translateTeamName(away.team.displayName);
        const DEFAULT_LOGO = 'https://a.espncdn.com/i/teamlogos/default-soccer.png';

        // Shirt buttons — look up by match id in cfg.matchShirts
        const matchId  = match.id;
        const shirts   = (cfg.matchShirts || {})[matchId] || {};
        const homeShirt = shirts.home || {};
        const awayShirt = shirts.away || {};

function makeShirtBtn(shirtCfg, teamName) {
    if (!shirtCfg.productName) return '';
    const label = shirtCfg.btnText || `חולצת ${teamName}`;
    const imgTag = shirtCfg.image
        ? `<img src="${shirtCfg.image}" alt="">`
        : '';
    return `<button class="mw-shirt-btn" onclick="openShirtByName('${shirtCfg.productName.replace(/'/g,"\\'")}')">
                ${imgTag}${label}
            </button>`;
}
           
        const shirtRow = (homeShirt.productName || awayShirt.productName)
            ? `<div class="mw-shirts">
                   ${makeShirtBtn(homeShirt, homeName)}
                   ${makeShirtBtn(awayShirt, awayName)}
               </div>`
            : '';

        if (isLive) {
            widget.innerHTML = `
                <div style="text-align:center;">
                    <div class="mw-live-badge">● LIVE</div>
                </div>
                <div class="mw-teams">
                    <div class="mw-team">
                        <img src="${home.team.logo || DEFAULT_LOGO}" alt="${homeName}">
                        <div class="mw-team-name">${homeName}</div>
                        <div class="mw-score">${home.score}</div>
                    </div>
                    <div class="mw-middle">
                        <div class="mw-vs">-</div>
                        <div class="mw-clock">${match.status.type.detail}</div>
                    </div>
                    <div class="mw-team">
                        <img src="${away.team.logo || DEFAULT_LOGO}" alt="${awayName}">
                        <div class="mw-team-name">${awayName}</div>
                        <div class="mw-score">${away.score}</div>
                    </div>
                </div>
                ${shirtRow}
            `;
        } else {
            // Upcoming — show countdown timer until kickoff
            const matchDate = new Date(match.date);
            const matchTimeStr = matchDate.toLocaleString('he-IL', {
                day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit'
            });

            widget.innerHTML = `
                <div style="text-align:center;">
                    <div class="mw-upcoming-label">המשחק הבא · ${matchTimeStr}</div>
                </div>
                <div class="mw-teams">
                    <div class="mw-team">
                        <img src="${home.team.logo || DEFAULT_LOGO}" alt="${homeName}">
                        <div class="mw-team-name">${homeName}</div>
                    </div>
                    <div class="mw-middle">
                        <div class="mw-vs">נגד</div>
                        <div id="match-countdown-widget" style="margin-top:6px;"></div>
                    </div>
                    <div class="mw-team">
                        <img src="${away.team.logo || DEFAULT_LOGO}" alt="${awayName}">
                        <div class="mw-team-name">${awayName}</div>
                    </div>
                </div>
                ${shirtRow}
            `;

            // Start in-widget countdown
            if (window._matchWidgetCountdownIv) clearInterval(window._matchWidgetCountdownIv);
            const cdEl = document.getElementById('match-countdown-widget');
            function tickMatch() {
                const diff = matchDate - Date.now();
                if (!cdEl) { clearInterval(window._matchWidgetCountdownIv); return; }
                if (diff <= 0) {
                    cdEl.innerHTML = '<div class="mw-clock">המשחק מתחיל!</div>';
                    clearInterval(window._matchWidgetCountdownIv);
                    return;
                }
                const d = Math.floor(diff / 86400000);
                const h = Math.floor((diff % 86400000) / 3600000);
                const m = Math.floor((diff % 3600000) / 60000);
                const s = Math.floor((diff % 60000) / 1000);
                const parts = [];
                if (d > 0) parts.push(`${d}י`);
                parts.push(String(h).padStart(2,'0'));
                parts.push(String(m).padStart(2,'0'));
                parts.push(String(s).padStart(2,'0'));
                cdEl.innerHTML = `<div class="mw-clock" style="font-size:1em;letter-spacing:1px;">${parts.join(':')}</div>`;
            }
            tickMatch();
            window._matchWidgetCountdownIv = setInterval(tickMatch, 1000);
        }

        widget.style.display = 'block';
    } catch(e) {
        console.error('Match widget error:', e);
        widget.style.display = 'none';
    }
}

async function loadCountdown() {
    try {
        const doc = await db.collection('Settings').doc('countdown').get();
        if (!doc.exists) return;
        const cfg = doc.data();
        countdownCfg = cfg;

        const mode = cfg.displayMode || (cfg.enabled ? (cfg.showMatch ? 'both' : 'countdown_only') : 'none');
        if (mode === 'none') return;

        const section = document.getElementById('countdown-section');
        section.style.display = 'block';

        // Custom countdown (shown for 'both' and 'countdown_only')
        const showCustom = (mode === 'both' || mode === 'countdown_only');
        document.getElementById('countdown-title').textContent = showCustom ? (cfg.title || '') : '';

        if (cfg.bgImage) {
            document.getElementById('countdown-bg').style.backgroundImage = `url('${cfg.bgImage}')`;
        }
        document.getElementById('countdown-overlay').style.background =
            `rgba(0,0,0,${cfg.overlayOpacity ?? 0.45})`;

        const numColor = cfg.numColor || '#f5c518';
        const boxColor = cfg.boxColor || '#000000';
        document.querySelectorAll('.cd-num').forEach(el => el.style.color = numColor);
        document.querySelectorAll('.cd-colon').forEach(el => el.style.color = numColor);
        document.querySelectorAll('.cd-box').forEach(el => el.style.background = boxColor);

        // Show/hide custom countdown boxes
        const cdBoxesEl = document.querySelector('.countdown-boxes');
        if (cdBoxesEl) cdBoxesEl.style.display = showCustom ? '' : 'none';

        const btn = document.getElementById('countdown-btn');
        if (showCustom && cfg.btnText) {
            btn.textContent = cfg.btnText;
            btn.style.display = 'inline-block';
            btn.onclick = function(e) {
                e.preventDefault();
                handleCountdownBtnClick(cfg.btnUrl || '');
            };
        } else {
            btn.style.display = 'none';
        }

        if (showCustom && cfg.targetDate) {
            const target = new Date(cfg.targetDate);
            clearInterval(countdownInterval);
            function tick() {
                const diff = target - Date.now();
                if (diff <= 0) { clearInterval(countdownInterval); return; }
                document.getElementById('cd-d').textContent = String(Math.floor(diff / 86400000)).padStart(2,'0');
                document.getElementById('cd-h').textContent = String(Math.floor((diff % 86400000) / 3600000)).padStart(2,'0');
                document.getElementById('cd-m').textContent = String(Math.floor((diff % 3600000) / 60000)).padStart(2,'0');
                document.getElementById('cd-s').textContent = String(Math.floor((diff % 60000) / 1000)).padStart(2,'0');
            }
            tick();
            countdownInterval = setInterval(tick, 1000);
        }

        // Match widget (shown for 'both' and 'match_only')
        await renderMatchWidget(cfg);
        clearInterval(matchWidgetInterval);
        matchWidgetInterval = setInterval(() => renderMatchWidget(cfg), 60000);

    } catch(e) { console.error('Countdown error:', e); }
}
        
let testimonialsCarouselInterval = null;

async function loadTestimonials() {
    try {
        const settingsDoc = await fetchSettingsMain();
        if (!settingsDoc.exists) return;
        const data = settingsDoc.data();
        const testimonialsData = data.Testimonials || [];
        const section = document.getElementById('testimonials-section');
        const track = document.getElementById('testimonials-track');
        const arrowLeft = document.getElementById('testimonials-arrow-right');
        const arrowRight = document.getElementById('testimonials-arrow-left');

        if (testimonialsCarouselInterval) { clearInterval(testimonialsCarouselInterval); testimonialsCarouselInterval = null; }

        if (!testimonialsData.length) {
            section.style.display = 'none';
            return;
        }

        section.style.display = 'block';
        track.innerHTML = '';

function renderCard(t) {
    const card = document.createElement('div');
    card.className = 'testimonial-card';
    if (!t.productId) card.classList.add('no-product-link');
    const displayName = (t.anonymous || !t.name) ? 'אנונימי' : t.name;
    const rawRating = parseFloat(t.rating);
    const rating = Math.max(0, Math.min(5, isNaN(rawRating) ? 5 : rawRating));
    let stars = '';
    for (let i = 1; i <= 5; i++) {
        const fillPercent = Math.max(0, Math.min(100, (rating - (i - 1)) * 100));
        stars += `<span class="star-wrap"><span class="star-bg">★</span><span class="star-fg" style="width:${fillPercent}%;">★</span></span>`;
    }
    const productBtnHtml = t.productId
        ? `<button type="button" class="testimonial-product-btn" onclick="openProductModal('${t.productId}')">למוצר</button>`
        : '';
    card.innerHTML = `
        <div class="testimonial-photo-wrap">
            <img class="testimonial-photo" src="${imgUrl(t.image || 'logo.png', 400)}" data-orig="${t.image || 'logo.png'}" alt="${displayName}" loading="lazy" decoding="async">
        </div>
        <div class="testimonial-body">
            <p class="testimonial-text">${(t.text || '').replace(/</g, '&lt;')}</p>
            <div class="testimonial-stars">${stars}<span class="star-count">${rating.toFixed(1)}</span></div>
            <div class="testimonial-name">${displayName.replace(/</g, '&lt;')}</div>
            ${productBtnHtml}
        </div>
    `;
    return card;
}

        const total = testimonialsData.length;
        const hasMultiple = total > 1;

        if (hasMultiple) {
            // Triple-render for a seamless infinite loop in both directions
            for (let copy = 0; copy < 3; copy++) {
                testimonialsData.forEach(t => track.appendChild(renderCard(t)));
            }
        } else {
            track.appendChild(renderCard(testimonialsData[0]));
        }

        if (arrowRight) arrowRight.style.display = hasMultiple ? 'flex' : 'none';
        if (arrowLeft) arrowLeft.style.display = hasMultiple ? 'flex' : 'none';

        if (!hasMultiple) {
            track.style.transition = 'none';
            track.style.transform = 'translateX(0px)';
            return;
        }

        let renderIndex = total; // start at the beginning of the middle copy

        function applyTransform(instant) {
            const firstCard = track.children[0];
            const step = firstCard.offsetWidth + 22; // card width + gap
            track.style.transition = instant ? 'none' : 'transform 0.6s cubic-bezier(0.4, 0, 0.2, 1)';
            track.style.transform = `translateX(${renderIndex * step}px)`;
        }

        function goNext() {
            renderIndex++;
            applyTransform(false);
            if (renderIndex >= 2 * total) {
                setTimeout(() => { renderIndex -= total; applyTransform(true); }, 650);
            }
        }

        function goPrev() {
            renderIndex--;
            applyTransform(false);
            if (renderIndex <= 0) {
                setTimeout(() => { renderIndex += total; applyTransform(true); }, 650);
            }
        }

        function restartAutoplay() {
            if (testimonialsCarouselInterval) clearInterval(testimonialsCarouselInterval);
            testimonialsCarouselInterval = setInterval(goNext, 5000);
        }

        applyTransform(true);
        restartAutoplay();

        if (arrowRight) arrowRight.onclick = () => { goNext(); restartAutoplay(); };
        if (arrowLeft) arrowLeft.onclick = () => { goPrev(); restartAutoplay(); };
    } catch (error) {
        console.error('Error loading testimonials:', error);
    }
}

        // ============================================
        // MYSTERY WHEEL (גלגל המיסטרי)
        // ============================================
        let wheelParticipants = []; // { id, name }
        let wheelIdCounter = 0;
        let wheelCurrentRotation = 0;
        let wheelIsSpinning = false;
        let wheelPendingWinnerId = null;

        const WHEEL_COLORS = ['#ff3d2e', '#28a745', '#ffb300', '#007bff', '#8e44ad', '#17a2b8', '#e67e22', '#0b0b0c'];

        function openWheelModal() {
            document.getElementById('wheel-modal').classList.add('active');
            renderWheel();
            renderWheelParticipantsList();
        }

        function closeWheelModal() {
            document.getElementById('wheel-modal').classList.remove('active');
        }

        document.getElementById('wheel-close-btn')?.addEventListener('click', closeWheelModal);
        document.getElementById('wheel-modal')?.addEventListener('mousedown', (e) => {
            if (e.target.id === 'wheel-modal') closeWheelModal();
        });

        function addWheelName() {
            const input = document.getElementById('wheel-name-input');
            const name = input.value.trim();
            if (!name) return;
            wheelParticipants.push({ id: 'w' + (wheelIdCounter++), name });
            input.value = '';
            input.focus();
            renderWheel();
            renderWheelParticipantsList();
        }

        document.getElementById('wheel-add-name-btn')?.addEventListener('click', addWheelName);
        document.getElementById('wheel-name-input')?.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') { e.preventDefault(); addWheelName(); }
        });

        function removeWheelParticipant(id) {
            wheelParticipants = wheelParticipants.filter(p => p.id !== id);
            renderWheel();
            renderWheelParticipantsList();
        }

        function startEditWheelParticipant(id) {
            renderWheelParticipantsList(id);
        }

        function saveEditWheelParticipant(id, newName) {
            const trimmed = newName.trim();
            const p = wheelParticipants.find(p => p.id === id);
            if (p && trimmed) p.name = trimmed;
            renderWheel();
            renderWheelParticipantsList();
        }

        function renderWheelParticipantsList(editingId = null) {
            const list = document.getElementById('wheel-participants-list');
            const countEl = document.getElementById('wheel-count');
            countEl.textContent = wheelParticipants.length;
            list.innerHTML = '';

            if (wheelParticipants.length === 0) {
                list.innerHTML = '<li class="wheel-empty-msg">עדיין לא נוספו משתתפים</li>';
                return;
            }

            wheelParticipants.forEach(p => {
                const li = document.createElement('li');
                if (editingId === p.id) {
                    li.innerHTML = `
                        <div class="wheel-participant-name">
                            <input type="text" value="${p.name.replace(/"/g, '&quot;')}" id="wheel-edit-input-${p.id}">
                        </div>
                        <button type="button" class="wheel-participant-edit" title="שמור">✔️</button>
                        <button type="button" class="wheel-participant-remove" title="בטל">✖️</button>
                    `;
                    const saveBtn = li.querySelector('.wheel-participant-edit');
                    const cancelBtn = li.querySelector('.wheel-participant-remove');
                    const editInput = li.querySelector(`#wheel-edit-input-${p.id}`);
                    saveBtn.addEventListener('click', () => saveEditWheelParticipant(p.id, editInput.value));
                    cancelBtn.addEventListener('click', () => renderWheelParticipantsList());
                    editInput.addEventListener('keydown', (e) => {
                        if (e.key === 'Enter') { e.preventDefault(); saveEditWheelParticipant(p.id, editInput.value); }
                        if (e.key === 'Escape') { renderWheelParticipantsList(); }
                    });
                } else {
                    li.innerHTML = `
                        <div class="wheel-participant-name">${p.name.replace(/</g, '&lt;')}</div>
                        <button type="button" class="wheel-participant-edit" title="ערוך">✏️</button>
                        <button type="button" class="wheel-participant-remove" title="הסר">🗑</button>
                    `;
                    li.querySelector('.wheel-participant-edit').addEventListener('click', () => startEditWheelParticipant(p.id));
                    li.querySelector('.wheel-participant-remove').addEventListener('click', () => removeWheelParticipant(p.id));
                }
                list.appendChild(li);
            });
        }

        function polarToCartesianWheel(cx, cy, r, angleDeg) {
            const angleRad = (angleDeg - 90) * Math.PI / 180;
            return { x: cx + r * Math.cos(angleRad), y: cy + r * Math.sin(angleRad) };
        }

        function describeWheelSlice(cx, cy, r, startAngle, endAngle) {
            const start = polarToCartesianWheel(cx, cy, r, endAngle);
            const end = polarToCartesianWheel(cx, cy, r, startAngle);
            const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';
            return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArcFlag} 0 ${end.x} ${end.y} Z`;
        }

        function renderWheel() {
            const svg = document.getElementById('wheel-svg');
            if (!svg) return;
            svg.innerHTML = '';
            const cx = 150, cy = 150, r = 148;
            const count = wheelParticipants.length;

            if (count === 0) {
                svg.innerHTML = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#eee" stroke="#ddd" stroke-width="2"/>
                    <text x="${cx}" y="${cy}" text-anchor="middle" dominant-baseline="middle" font-size="16" fill="#999" font-family="Heebo, Arial, sans-serif">הוסף שמות כדי להתחיל</text>`;
                return;
            }

            const sliceAngle = 360 / count;
            const ns = 'http://www.w3.org/2000/svg';

            wheelParticipants.forEach((p, i) => {
                const startAngle = i * sliceAngle;
                const endAngle = startAngle + sliceAngle;
                const path = document.createElementNS(ns, 'path');
                path.setAttribute('d', describeWheelSlice(cx, cy, r, startAngle, endAngle));
                path.setAttribute('fill', WHEEL_COLORS[i % WHEEL_COLORS.length]);
                path.setAttribute('stroke', '#fff');
                path.setAttribute('stroke-width', '2');
                svg.appendChild(path);

                const midAngle = startAngle + sliceAngle / 2;
                const textR = r * 0.62;
                const pos = polarToCartesianWheel(cx, cy, textR, midAngle);
                const text = document.createElementNS(ns, 'text');
                text.setAttribute('x', pos.x);
                text.setAttribute('y', pos.y);
                text.setAttribute('text-anchor', 'middle');
                text.setAttribute('dominant-baseline', 'middle');
                text.setAttribute('font-size', count > 10 ? '9' : count > 6 ? '11' : '13');
                text.setAttribute('font-weight', '700');
                text.setAttribute('fill', '#fff');
                text.setAttribute('font-family', 'Heebo, Arial, sans-serif');
                text.setAttribute('transform', `rotate(${midAngle}, ${pos.x}, ${pos.y})`);
                let displayName = p.name;
                if (displayName.length > 12) displayName = displayName.slice(0, 11) + '…';
                text.textContent = displayName;
                svg.appendChild(text);
            });
        }

        function spinWheel() {
            if (wheelIsSpinning) return;
            if (wheelParticipants.length < 2) {
                alert('הוסף לפחות 2 שמות כדי לסובב את הגלגל');
                return;
            }

            wheelIsSpinning = true;
            document.getElementById('wheel-spin-btn').disabled = true;
            document.getElementById('wheel-winner-banner').style.display = 'none';

            const count = wheelParticipants.length;
            const winnerIndex = Math.floor(Math.random() * count);
            const sliceAngle = 360 / count;
            const targetCenterAngle = winnerIndex * sliceAngle + sliceAngle / 2;
            const targetMod = (360 - targetCenterAngle) % 360;

            const currentMod = ((wheelCurrentRotation % 360) + 360) % 360;
            let delta = (targetMod - currentMod + 360) % 360;
            const extraSpins = 6;
            wheelCurrentRotation += extraSpins * 360 + delta;

            const svg = document.getElementById('wheel-svg');
            svg.style.transform = `rotate(${wheelCurrentRotation}deg)`;

            const onTransitionEnd = () => {
                svg.removeEventListener('transitionend', onTransitionEnd);
                wheelIsSpinning = false;
                document.getElementById('wheel-spin-btn').disabled = false;
                const winner = wheelParticipants[winnerIndex];
                if (winner) {
                    wheelPendingWinnerId = winner.id;
                    document.getElementById('wheel-winner-name').textContent = winner.name;
                    document.getElementById('wheel-winner-banner').style.display = 'block';
                }
            };
            svg.addEventListener('transitionend', onTransitionEnd);
        }

        document.getElementById('wheel-spin-btn')?.addEventListener('click', spinWheel);

        document.getElementById('wheel-continue-btn')?.addEventListener('click', () => {
            document.getElementById('wheel-winner-banner').style.display = 'none';
            wheelPendingWinnerId = null;
        });

        document.getElementById('wheel-remove-btn')?.addEventListener('click', () => {
            if (wheelPendingWinnerId) {
                removeWheelParticipant(wheelPendingWinnerId);
                wheelPendingWinnerId = null;
            }
            document.getElementById('wheel-winner-banner').style.display = 'none';
        });

document.addEventListener('DOMContentLoaded', async () => {
    document.getElementById('products-browse-section').style.display = 'none';
    loadCartFromStorage();
    updateCartDisplay();
    try {
        loadSettings();
        fetchProducts();
        await Promise.all([loadAnnouncements(), loadClubMember(), loadCountdown(), loadTestimonials()]);
    } catch(error) {
        console.error('שגיאת אתחול:', error);
    }
});

        function openSizeChartZoom(src) {
            const modal = document.getElementById('size-chart-zoom-modal');
            const img = document.getElementById('size-chart-zoom-img');
            img.src = src;
            modal.classList.add('active');
        }

        document.getElementById('close-zoom-btn').addEventListener('click', () => {
            document.getElementById('size-chart-zoom-modal').classList.remove('active');
        });

        document.getElementById('size-chart-zoom-modal').addEventListener('click', (e) => {
            if (e.target === document.getElementById('size-chart-zoom-modal')) {
                document.getElementById('size-chart-zoom-modal').classList.remove('active');
            }
        });

        function handleDeepLink() {
    const fullUrl = window.location.href;
    const hashIndex = fullUrl.indexOf('#');
    if (hashIndex === -1) return;

    const rawEncoded = fullUrl.substring(hashIndex + 1);
    const raw = decodeURIComponent(rawEncoded.replace(/%252F/gi, '%2F')).trim();
    if (!raw) return;

    if (raw.toLowerCase() === 'mystery') {
        openWheelModal();
        return;
    }

    if (raw.startsWith('category:')) {
        const catName = raw.substring('category:'.length).trim();
        const matched = categories.find(c => c.toLowerCase() === catName.toLowerCase());
        if (matched) enterCategory(matched);
        return;
    }

    if (raw.startsWith('subcategory:')) {
        const parts = raw.substring('subcategory:'.length).split(':');
        if (parts.length >= 2) {
            const catName = parts[0].trim();
            const subCatName = parts[1].trim();
            const matchedCat = categories.find(c => c.toLowerCase() === catName.toLowerCase());
            if (matchedCat) {
                const subCats = subCategoriesMap[matchedCat] || [];
                const matchedSub = subCats.find(s => s.toLowerCase() === subCatName.toLowerCase());
                if (matchedSub) enterSubCategory(matchedCat, matchedSub);
                else enterCategory(matchedCat);
            }
        }
        return;
    }

    if (raw.startsWith('product:')) {
        const withoutPrefix = raw.substring('product:'.length);
        const qIndex = withoutPrefix.indexOf('?');
        const productName = (qIndex !== -1 ? withoutPrefix.substring(0, qIndex) : withoutPrefix).trim();
        const queryString = qIndex !== -1 ? withoutPrefix.substring(qIndex + 1) : '';

        const product = products.find(p =>
            p.name.trim() === productName ||
            p.name.trim().toLowerCase() === productName.toLowerCase()
        );

        if (product) {
            document.getElementById('products-browse-section').style.display = 'block';
            document.getElementById('categories-home-section').style.display = 'none';
            document.getElementById('featured-section').style.display = 'none';

            const preselectedOptions = {};
            if (queryString) {
                queryString.split('&').forEach(pair => {
                    const eqIndex = pair.indexOf('=');
                    if (eqIndex !== -1) {
                        const key = decodeURIComponent(pair.substring(0, eqIndex));
                        const value = decodeURIComponent(pair.substring(eqIndex + 1));
                        preselectedOptions[key] = value;
                    }
                });
            }

            openProductModal(product.id, false, preselectedOptions);
        }
        return;
    }

    // תמיכה לאחור — hash ישן
    const product = products.find(p =>
        p.name.trim() === raw ||
        p.name.trim().toLowerCase() === raw.toLowerCase()
    );
    if (product) {
        document.getElementById('products-browse-section').style.display = 'block';
        document.getElementById('categories-home-section').style.display = 'none';
        document.getElementById('featured-section').style.display = 'none';
        openProductModal(product.id);
    }
}


// ---- Image loading: fade-in when ready, fall back to the logo if a picture fails ----
(function () {
    const FALLBACK = 'logo.png';
    const mark = img => img.classList.add('img-loaded');
    document.addEventListener('load', e => { if (e.target.tagName === 'IMG') mark(e.target); }, true);
    document.addEventListener('error', e => {
        const img = e.target;
        if (img.tagName !== 'IMG' || img.dataset.failed) return;
        if (img.dataset.orig && img.src !== img.dataset.orig) { img.src = img.dataset.orig; return; }
        img.dataset.failed = '1';
        // Product/category pictures fall back to the logo; any other broken picture is simply hidden.
        if (img.closest('.product-card, .featured-card, .category-card, .search-result-item, .modal-image, .testimonial-card, .category-filter')) {
            img.src = FALLBACK;
            mark(img);
        } else {
            img.style.display = 'none';
        }
    }, true);
    // Images served from cache can finish before the listener sees them.
    new MutationObserver(muts => {
        muts.forEach(m => m.addedNodes.forEach(n => {
            if (n.nodeType !== 1) return;
            (n.tagName === 'IMG' ? [n] : n.querySelectorAll('img')).forEach(img => { if (img.complete && img.naturalWidth) mark(img); });
        }));
    }).observe(document.body, { childList: true, subtree: true });
})();
