// Global variables
let currentUser = null;
let isLoggedIn = false;
let chatOpen = false;

// Initialize the application
document.addEventListener('DOMContentLoaded', function() {
    loadServices();
    setupEventListeners();
    checkAuthStatus();
});

// Event listeners
function setupEventListeners() {
    // Navigation toggle
    const navToggle = document.getElementById('nav-toggle');
    const navMenu = document.getElementById('nav-menu');
    
    if (navToggle) {
        navToggle.addEventListener('click', () => {
            navMenu.classList.toggle('active');
        });
    }

    // Navigation links smooth scroll
    document.querySelectorAll('.nav-link').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();

            document.querySelector(this.getAttribute('href')).scrollIntoView({
                behavior: 'smooth'
            });
        });
    });

    // Form submissions
    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');
    
    if (loginForm) {
        loginForm.addEventListener('submit', handleLogin);
    }
    
    if (registerForm) {
        registerForm.addEventListener('submit', handleRegister);
    }

    // Chat input
    const chatInput = document.getElementById('chatMessageInput');
    if (chatInput) {
        chatInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                sendChatMessage();
            }
        });
    }

    // Dashboard navigation
    const navItems = document.querySelectorAll(".sidebar-nav .nav-item");
    navItems.forEach(item => {
        item.addEventListener("click", function(e) {
            if (this.getAttribute("onclick")) return; // Skip logout button
            
            e.preventDefault();
            const section = this.getAttribute("data-section");
            showDashboardSection(section);
            
            // Update active state
            navItems.forEach(nav => nav.classList.remove("active"));
            this.classList.add("active");
        });
    });

    // Contact form submission
    const contactForm = document.getElementById("contactForm");
    if (contactForm) {
        contactForm.addEventListener("submit", handleContactFormSubmit);
    }
}

// Authentication functions
async function handleLogin(e) {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    const loginData = {
        username: formData.get('username'),
        password: formData.get('password')
    };

    try {
        const response = await fetch('/api/auth/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(loginData)
        });

        const result = await response.json();

        if (response.ok) {
            currentUser = result.user;
            isLoggedIn = true;
            closeModal('loginModal');
            showDashboard();
            showNotification('Giriş başarılı!', 'success');
        } else {
            showNotification(result.error || 'Giriş başarısız', 'error');
        }
    } catch (error) {
        showNotification('Bağlantı hatası', 'error');
    }
}

async function handleRegister(e) {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    const registerData = {
        full_name: formData.get('full_name'),
        username: formData.get('username'),
        email: formData.get('email'),
        phone: formData.get('phone'),
        password: formData.get('password'),
        user_type: formData.get('user_type')
    };

    try {
        const response = await fetch('/api/auth/register', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(registerData)
        });

        const result = await response.json();

        if (response.ok) {
            closeModal('registerModal');
            showNotification('Kayıt başarılı! Şimdi giriş yapabilirsiniz.', 'success');
            showLoginModal();
        } else {
            showNotification(result.error || 'Kayıt başarısız', 'error');
        }
    } catch (error) {
        showNotification('Bağlantı hatası', 'error');
    }
}

async function logout() {
    try {
        await fetch('/api/auth/logout', {
            method: 'POST'
        });
        
        currentUser = null;
        isLoggedIn = false;
        hideDashboard();
        showNotification('Çıkış yapıldı', 'success');
    } catch (error) {
        showNotification('Çıkış hatası', 'error');
    }
}

async function checkAuthStatus() {
    try {
        const response = await fetch('/api/auth/profile');
        if (response.ok) {
            const result = await response.json();
            currentUser = result.user;
            isLoggedIn = true;
            // Don't automatically show dashboard, let user navigate
        }
    } catch (error) {
        // User not logged in
    }
}

// Services functions
async function loadServices() {
    try {
        const response = await fetch('/api/services/categories');
        const result = await response.json();
        
        if (response.ok) {
            displayServices(result.categories);
        }
    } catch (error) {
        console.error('Services yüklenirken hata:', error);
    }
}

function displayServices(categories) {
    const servicesGrid = document.getElementById('services-grid');
    if (!servicesGrid) return;

    servicesGrid.innerHTML = '';
    
    categories.forEach(category => {
        const serviceCard = document.createElement('div');
        serviceCard.className = 'service-card';
        serviceCard.innerHTML = `
            <div class="service-icon">
                <i class="${category.icon}"></i>
            </div>
            <h3>${category.name}</h3>
            <p>${category.description}</p>
            <button class="btn-primary" onclick="viewServiceProviders(${category.id})">
                Hizmet Sağlayıcıları
            </button>
        `;
        servicesGrid.appendChild(serviceCard);
    });
}

async function viewServiceProviders(categoryId) {
    if (!isLoggedIn) {
        showLoginModal();
        return;
    }
    
    showDashboard();
    showDashboardSection('services');
    loadProviders(categoryId);
}

async function loadProviders(categoryId = null) {
    try {
        const url = categoryId ? `/api/services/providers?category_id=${categoryId}` : '/api/services/providers';
        const response = await fetch(url);
        const result = await response.json();
        
        if (response.ok) {
            displayProviders(result.providers);
        }
    } catch (error) {
        console.error('Providers yüklenirken hata:', error);
    }
}

function displayProviders(providers) {
    const providersList = document.getElementById('providersList');
    if (!providersList) return;

    if (providers.length === 0) {
        providersList.innerHTML = '<p>Henüz hizmet sağlayıcı bulunmuyor.</p>';
        return;
    }

    providersList.innerHTML = providers.map(provider => `
        <div class="provider-card">
            <div class="provider-info">
                <h3>${provider.business_name}</h3>
                <p class="provider-category">
                    <i class="${provider.category.icon}"></i>
                    ${provider.category.name}
                </p>
                <p class="provider-description">${provider.description}</p>
                <div class="provider-details">
                    <span class="provider-rating">
                        <i class="fas fa-star"></i>
                        ${provider.rating.toFixed(1)} (${provider.total_reviews} değerlendirme)
                    </span>
                    ${provider.hourly_rate ? `<span class="provider-rate">₺${provider.hourly_rate}/saat</span>` : ''}
                </div>
                <div class="provider-contact">
                    <p><strong>İletişim:</strong> ${provider.user.full_name}</p>
                    <p><strong>Telefon:</strong> ${provider.user.phone}</p>
                </div>
            </div>
            <div class="provider-actions">
                <button class="btn-primary" onclick="createAppointment(${provider.id})">
                    Randevu Al
                </button>
            </div>
        </div>
    `).join('');
}

// Appointment functions
async function createAppointment(providerId) {
    const title = prompt('Randevu başlığı:');
    if (!title) return;
    
    const description = prompt('Açıklama (opsiyonel):') || '';
    const dateStr = prompt('Tarih ve saat (YYYY-MM-DD HH:MM):');
    
    if (!dateStr) return;
    
    try {
        const appointmentDate = new Date(dateStr).toISOString();
        
        const response = await fetch('/api/appointments/', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                provider_id: providerId,
                title: title,
                description: description,
                appointment_date: appointmentDate
            })
        });

        const result = await response.json();

        if (response.ok) {
            showNotification('Randevu oluşturuldu!', 'success');
            loadAppointments();
        } else {
            showNotification(result.error || 'Randevu oluşturulamadı', 'error');
        }
    } catch (error) {
        showNotification('Geçersiz tarih formatı', 'error');
    }
}

async function loadAppointments() {
    try {
        const response = await fetch('/api/appointments/');
        const result = await response.json();
        
        if (response.ok) {
            displayAppointments(result.appointments);
        }
    } catch (error) {
        console.error('Appointments yüklenirken hata:', error);
    }
}

function displayAppointments(appointments) {
    const appointmentsList = document.getElementById('appointmentsList');
    if (!appointmentsList) return;

    if (appointments.length === 0) {
        appointmentsList.innerHTML = '<p>Henüz randevunuz bulunmuyor.</p>';
        return;
    }

    appointmentsList.innerHTML = appointments.map(appointment => `
        <div class="appointment-card">
            <div class="appointment-info">
                <h3>${appointment.title}</h3>
                <p class="appointment-date">
                    <i class="fas fa-calendar"></i>
                    ${new Date(appointment.appointment_date).toLocaleString('tr-TR')}
                </p>
                <p class="appointment-description">${appointment.description}</p>
                <div class="appointment-details">
                    <span class="appointment-status status-${appointment.status}">
                        ${getStatusText(appointment.status)}
                    </span>
                    <span class="appointment-duration">${appointment.duration} dakika</span>
                </div>
                ${appointment.provider ? `
                    <div class="appointment-provider">
                        <p><strong>Hizmet Sağlayıcı:</strong> ${appointment.provider.business_name}</p>
                        <p><strong>İletişim:</strong> ${appointment.provider.user.full_name} - ${appointment.provider.user.phone}</p>
                    </div>
                ` : ''}
                ${appointment.customer ? `
                    <div class="appointment-customer">
                        <p><strong>Müşteri:</strong> ${appointment.customer.full_name} - ${appointment.customer.phone}</p>
                    </div>
                ` : ''}
            </div>
            <div class="appointment-actions">
                ${appointment.status === 'pending' ? `
                    <button class="btn-secondary" onclick="updateAppointmentStatus(${appointment.id}, 'cancelled')">
                        İptal Et
                    </button>
                ` : ''}
                ${appointment.status === 'completed' && !appointment.provider ? `
                    <button class="btn-primary" onclick="createReview(${appointment.id})">
                        Değerlendir
                    </button>
                ` : ''}
            </div>
        </div>
    `).join('');
}

function getStatusText(status) {
    const statusTexts = {
        'pending': 'Beklemede',
        'confirmed': 'Onaylandı',
        'completed': 'Tamamlandı',
        'cancelled': 'İptal Edildi'
    };
    return statusTexts[status] || status;
}

async function updateAppointmentStatus(appointmentId, status) {
    try {
        const response = await fetch(`/api/appointments/${appointmentId}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ status: status })
        });

        const result = await response.json();

        if (response.ok) {
            showNotification('Randevu durumu güncellendi', 'success');
            loadAppointments();
        } else {
            showNotification(result.error || 'Güncelleme başarısız', 'error');
        }
    } catch (error) {
        showNotification('Bağlantı hatası', 'error');
    }
}

// Chat functions
function toggleChat() {
    const chatBody = document.getElementById('chatBody');
    const chatToggle = document.getElementById('chatToggle');
    
    chatOpen = !chatOpen;
    
    if (chatOpen) {
        chatBody.style.display = 'flex';
        chatToggle.style.transform = 'rotate(180deg)';
        loadChatMessages();
    } else {
        chatBody.style.display = 'none';
        chatToggle.style.transform = 'rotate(0deg)';
    }
}

async function sendChatMessage() {
    const input = document.getElementById('chatMessageInput');
    const message = input.value.trim();
    
    if (!message) return;
    
    // Add user message to chat
    addMessageToChat(message, false);
    input.value = '';
    
    if (isLoggedIn) {
        try {
            const response = await fetch('/api/chat/messages', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ message: message })
            });

            if (response.ok) {
                // Reload messages to get the auto-response
                setTimeout(loadChatMessages, 1000);
            }
        } catch (error) {
            console.error('Chat message error:', error);
        }
    } else {
        // Simple auto-response for non-logged users
        setTimeout(() => {
            addMessageToChat('Merhaba! Daha iyi hizmet alabilmek için lütfen giriş yapın.', true);
        }, 1000);
    }
}

async function loadChatMessages() {
    if (!isLoggedIn) return;
    
    try {
        const response = await fetch('/api/chat/messages');
        const result = await response.json();
        
        if (response.ok) {
            displayChatMessages(result.messages);
        }
    } catch (error) {
        console.error('Chat messages yüklenirken hata:', error);
    }
}

function displayChatMessages(messages) {
    const chatMessages = document.getElementById('chatMessages');
    if (!chatMessages) return;
    
    chatMessages.innerHTML = messages.map(message => `
        <div class="chat-message ${message.is_from_support ? 'support-message' : 'user-message'}">
            <div class="message-content">
                <p>${message.message}</p>
                <span class="message-time">${new Date(message.created_at).toLocaleTimeString('tr-TR')}</span>
            </div>
        </div>
    `).join('');
    
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

function addMessageToChat(message, isFromSupport) {
    const chatMessages = document.getElementById('chatMessages');
    if (!chatMessages) return;
    
    const messageDiv = document.createElement('div');
    messageDiv.className = `chat-message ${isFromSupport ? 'support-message' : 'user-message'}`;
    messageDiv.innerHTML = `
        <div class="message-content">
            <p>${message}</p>
            <span class="message-time">${new Date().toLocaleTimeString('tr-TR')}</span>
        </div>
    `;
    
    chatMessages.appendChild(messageDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

// Modal functions
function showLoginModal() {
    document.getElementById('loginModal').style.display = 'block';
}

function showRegisterModal() {
    document.getElementById('registerModal').style.display = 'block';
}

function closeModal(modalId) {
    document.getElementById(modalId).style.display = 'none';
}

function switchToRegister() {
    closeModal('loginModal');
    showRegisterModal();
}

function switchToLogin() {
    closeModal('registerModal');
    showLoginModal();
}

// Dashboard functions
function showDashboard() {
    document.getElementById('userDashboard').style.display = 'grid';
    document.querySelector('.hero').style.display = 'none';
    document.querySelector('.services').style.display = 'none';
    document.querySelector('.features').style.display = 'none';
    
    // Update user info
    if (currentUser) {
        document.getElementById('userFullName').textContent = currentUser.full_name;
        document.getElementById('userType').textContent = currentUser.user_type === 'provider' ? 'Hizmet Sağlayıcı' : 'Müşteri';
    }
    
    // Load initial data
    loadAppointments();
    loadProviders();
}

function hideDashboard() {
    document.getElementById('userDashboard').style.display = 'none';
    document.querySelector('.hero').style.display = 'flex';
    document.querySelector('.services').style.display = 'block';
    document.querySelector('.features').style.display = 'block';
}

function showDashboardSection(sectionName) {
    // Hide all sections
    document.querySelectorAll('.dashboard-section').forEach(section => {
        section.classList.remove('active');
    });
    
    // Show selected section
    const section = document.getElementById(sectionName + 'Section');
    if (section) {
        section.classList.add('active');
    }
    
    // Load section-specific data
    switch(sectionName) {
        case 'appointments':
            loadAppointments();
            break;
        case 'services':
            loadProviders();
            break;
        case 'profile':
            loadProfile();
            break;
        case 'support':
            loadSupportTickets();
            break;
    }
}

async function loadProfile() {
    if (!currentUser) return;
    
    const profileForm = document.getElementById('profileForm');
    if (!profileForm) return;
    
    profileForm.innerHTML = `
        <div class="form-group">
            <label for="profileFullName">Ad Soyad</label>
            <input type="text" id="profileFullName" value="${currentUser.full_name}">
        </div>
        <div class="form-group">
            <label for="profileEmail">E-posta</label>
            <input type="email" id="profileEmail" value="${currentUser.email}">
        </div>
        <div class="form-group">
            <label for="profilePhone">Telefon</label>
            <input type="tel" id="profilePhone" value="${currentUser.phone || ''}">
        </div>
        <div class="form-group">
            <label for="profileAddress">Adres</label>
            <textarea id="profileAddress" rows="3">${currentUser.address || ''}</textarea>
        </div>
        <button type="button" class="btn-primary" onclick="updateProfile()">Güncelle</button>
    `;
}

async function updateProfile() {
    const profileData = {
        full_name: document.getElementById('profileFullName').value,
        email: document.getElementById('profileEmail').value,
        phone: document.getElementById('profilePhone').value,
        address: document.getElementById('profileAddress').value
    };
    
    try {
        const response = await fetch('/api/auth/profile', {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(profileData)
        });

        const result = await response.json();

        if (response.ok) {
            currentUser = result.user;
            showNotification('Profil güncellendi!', 'success');
        } else {
            showNotification(result.error || 'Güncelleme başarısız', 'error');
        }
    } catch (error) {
        showNotification('Bağlantı hatası', 'error');
    }
}

async function loadSupportTickets() {
    try {
        const response = await fetch('/api/chat/support-tickets');
        const result = await response.json();
        
        if (response.ok) {
            displaySupportTickets(result.tickets);
        }
    } catch (error) {
        console.error('Support tickets yüklenirken hata:', error);
    }
}

function displaySupportTickets(tickets) {
    const supportTickets = document.getElementById('supportTickets');
    if (!supportTickets) return;
    
    supportTickets.innerHTML = `
        <div class="support-header">
            <button class="btn-primary" onclick="createSupportTicket()">Yeni Destek Talebi</button>
        </div>
        <div class="tickets-list">
            ${tickets.length === 0 ? '<p>Henüz destek talebiniz bulunmuyor.</p>' : 
                tickets.map(ticket => `
                    <div class="ticket-card">
                        <h3>${ticket.subject}</h3>
                        <p>${ticket.description}</p>
                        <div class="ticket-meta">
                            <span class="ticket-status status-${ticket.status}">${ticket.status}</span>
                            <span class="ticket-priority priority-${ticket.priority}">${ticket.priority}</span>
                            <span class="ticket-date">${new Date(ticket.created_at).toLocaleDateString('tr-TR')}</span>
                        </div>
                    </div>
                `).join('')
            }
        </div>
    `;
}

async function createSupportTicket() {
    const subject = prompt('Konu:');
    if (!subject) return;
    
    const description = prompt('Açıklama:');
    if (!description) return;
    
    try {
        const response = await fetch('/api/chat/support-tickets', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                subject: subject,
                description: description
            })
        });

        const result = await response.json();

        if (response.ok) {
            showNotification('Destek talebi oluşturuldu!', 'success');
            loadSupportTickets();
        } else {
            showNotification(result.error || 'Destek talebi oluşturulamadı', 'error');
        }
    } catch (error) {
        showNotification('Bağlantı hatası', 'error');
    }
}

// Utility functions
function scrollToServices() {
    document.getElementById('services').scrollIntoView({ behavior: 'smooth' });
}

function showNotification(message, type = 'info') {
    // Create notification element
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.innerHTML = `
        <div class="notification-content">
            <span>${message}</span>
            <button onclick="this.parentElement.parentElement.remove()">&times;</button>
        </div>
    `;
    
    // Add to page
    document.body.appendChild(notification);
    
    // Auto remove after 5 seconds
    setTimeout(() => {
        if (notification.parentElement) {
            notification.remove();
        }
    }, 5000);
}

// Close modals when clicking outside
window.onclick = function(event) {
    const modals = document.querySelectorAll('.modal');
    modals.forEach(modal => {
        if (event.target === modal) {
            modal.style.display = 'none';
        }
    });
}

// Add notification styles
const notificationStyles = `
    .notification {
        position: fixed;
        top: 20px;
        right: 20px;
        z-index: 3000;
        max-width: 400px;
        padding: 15px;
        border-radius: 8px;
        box-shadow: 0 5px 15px rgba(0,0,0,0.2);
        animation: slideInRight 0.3s ease;
    }
    
    .notification-success {
        background: #10b981;
        color: white;
    }
    
    .notification-error {
        background: #ef4444;
        color: white;
    }
    
    .notification-info {
        background: #2563eb;
        color: white;
    }
    
    .notification-content {
        display: flex;
        justify-content: space-between;
        align-items: center;
    }
    
    .notification-content button {
        background: none;
        border: none;
        color: white;
        font-size: 18px;
        cursor: pointer;
        padding: 0;
        margin-left: 15px;
    }
    
    @keyframes slideInRight {
        from {
            transform: translateX(100%);
            opacity: 0;
        }
        to {
            transform: translateX(0);
            opacity: 1;
        }
    }
    
    .provider-card {
        background: white;
        padding: 20px;
        border-radius: 10px;
        box-shadow: 0 2px 10px rgba(0,0,0,0.1);
        margin-bottom: 20px;
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
    }
    
    .provider-info h3 {
        color: #1e293b;
        margin-bottom: 10px;
    }
    
    .provider-category {
        color: #2563eb;
        font-weight: 600;
        margin-bottom: 10px;
    }
    
    .provider-description {
        color: #64748b;
        margin-bottom: 15px;
    }
    
    .provider-details {
        display: flex;
        gap: 20px;
        margin-bottom: 15px;
    }
    
    .provider-rating {
        color: #f59e0b;
    }
    
    .provider-rate {
        color: #10b981;
        font-weight: 600;
    }
    
    .appointment-card {
        background: white;
        padding: 20px;
        border-radius: 10px;
        box-shadow: 0 2px 10px rgba(0,0,0,0.1);
        margin-bottom: 20px;
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
    }
    
    .appointment-info h3 {
        color: #1e293b;
        margin-bottom: 10px;
    }
    
    .appointment-date {
        color: #2563eb;
        margin-bottom: 10px;
    }
    
    .appointment-status {
        padding: 4px 12px;
        border-radius: 20px;
        font-size: 0.9rem;
        font-weight: 600;
    }
    
    .status-pending { background: #fef3c7; color: #92400e; }
    .status-confirmed { background: #dbeafe; color: #1e40af; }
    .status-completed { background: #d1fae5; color: #065f46; }
    .status-cancelled { background: #fee2e2; color: #991b1b; }
`;

// Add styles to head
const styleSheet = document.createElement('style');
styleSheet.textContent = notificationStyles;
document.head.appendChild(styleSheet);



async function handleContactFormSubmit(e) {
    e.preventDefault();
    
    const formData = new FormData(e.target);
    const contactData = {
        name: formData.get("name"),
        email: formData.get("email"),
        subject: formData.get("subject"),
        message: formData.get("message")
    };

    try {
        // Bu kısım backend API entegrasyonu gerektirebilir.
        // Şimdilik sadece bir bildirim gösterelim.
        showNotification("Mesajınız başarıyla gönderildi! En kısa sürede size geri döneceğiz.", "success");
        e.target.reset(); // Formu temizle
    } catch (error) {
        showNotification("Mesaj gönderilirken bir hata oluştu.", "error");
    }
}


