// ==================== ملف الإعدادات المشترك ====================
// هذا الملف يستخدم في جميع الصفحات

const firebaseConfig = {
    apiKey: "AIzaSyBgXYDRmH1jTz-V9_Crto2xrobYKCOebEA",
    authDomain: "eslamtube-23aa8.firebaseapp.com",
    databaseURL: "https://eslamtube-23aa8-default-rtdb.firebaseio.com",
    projectId: "eslamtube-23aa8",
    storageBucket: "eslamtube-23aa8.firebasestorage.app",
    messagingSenderId: "607938041012",
    appId: "1:607938041012:web:97e472b0c18bb4f637b3e1"
};

// متغيرات عامة
let app, auth, database, storage;
let useLocalStorage = false;

// تهيئة Firebase
function initializeFirebase() {
    try {
        if (!firebase.apps || !firebase.apps.length) {
            app = firebase.initializeApp(firebaseConfig);
        } else {
            app = firebase.app();
        }
        
        auth = firebase.auth();
        database = firebase.database();
        storage = firebase.storage();
        
        console.log('✅ تم تهيئة Firebase بنجاح');
        
        database.ref('.info/connected').on('value', (snapshot) => {
            if (snapshot.val() === true) {
                console.log('🔗 متصل بقاعدة البيانات');
                useLocalStorage = false;
            } else {
                console.log('⚠️ استخدام التخزين المحلي');
                useLocalStorage = true;
            }
        });
        
        return true;
    } catch (error) {
        console.error('❌ خطأ في Firebase:', error);
        useLocalStorage = true;
        return false;
    }
}

// الحصول على المستخدم الحالي
function getCurrentUser() {
    try {
        const userStr = localStorage.getItem('currentUser') || sessionStorage.getItem('currentUser');
        if (userStr) {
            return JSON.parse(userStr);
        }
        
        if (auth && auth.currentUser) {
            return {
                uid: auth.currentUser.uid,
                email: auth.currentUser.email,
                displayName: auth.currentUser.displayName,
                photoURL: auth.currentUser.photoURL
            };
        }
        
        return null;
    } catch (error) {
        console.error('خطأ:', error);
        return null;
    }
}

// حفظ بيانات المستخدم
function saveCurrentUser(user, remember = false) {
    const userData = {
        uid: user.uid,
        email: user.email,
        displayName: user.displayName || user.name || 'مستخدم',
        photoURL: user.photoURL || null,
        timestamp: new Date().toISOString()
    };
    
    const storageType = remember ? localStorage : sessionStorage;
    storageType.setItem('currentUser', JSON.stringify(userData));
}

// مسح بيانات المستخدم
function clearCurrentUser() {
    localStorage.removeItem('currentUser');
    sessionStorage.removeItem('currentUser');
}

// التحقق من تسجيل الدخول
function isUserLoggedIn() {
    return getCurrentUser() !== null;
}

// إعادة التوجيه حسب حالة تسجيل الدخول
function checkAuthAndRedirect() {
    const currentPage = window.location.pathname.split('/').pop() || 'index.html';
    const isLoggedIn = isUserLoggedIn();
    
    if (currentPage === 'index.html' || currentPage === '') {
        if (isLoggedIn) {
            window.location.href = 'chat.html';
        }
    } else if (currentPage === 'chat.html' || currentPage === 'profile.html') {
        if (!isLoggedIn) {
            window.location.href = 'index.html';
        }
    }
}

// تسجيل الخروج
async function logout() {
    try {
        if (auth && auth.currentUser) {
            await auth.signOut();
        }
        clearCurrentUser();
        window.location.href = 'index.html';
    } catch (error) {
        console.error('خطأ في تسجيل الخروج:', error);
        clearCurrentUser();
        window.location.href = 'index.html';
    }
}

// إظهار إشعار
function showNotification(message, type = 'info') {
    let container = document.getElementById('notificationContainer');
    if (!container) {
        container = document.createElement('div');
        container.id = 'notificationContainer';
        container.className = 'notification-container';
        document.body.appendChild(container);
    }
    
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    
    const icons = {
        success: 'check-circle',
        error: 'exclamation-circle',
        warning: 'exclamation-triangle',
        info: 'info-circle'
    };
    
    const titles = {
        success: 'نجاح',
        error: 'خطأ',
        warning: 'تحذير',
        info: 'معلومة'
    };
    
    notification.innerHTML = `
        <i class="fas fa-${icons[type]}"></i>
        <div class="notification-content">
            <div class="notification-title">${titles[type]}</div>
            <div class="notification-message">${message}</div>
        </div>
        <button class="notification-close" onclick="this.parentElement.remove()">
            <i class="fas fa-times"></i>
        </button>
    `;
    
    container.appendChild(notification);
    
    setTimeout(() => {
        if (notification.parentNode) {
            notification.style.opacity = '0';
            notification.style.transform = 'translateX(100%)';
            setTimeout(() => notification.remove(), 300);
        }
    }, 5000);
}

// حفظ رسالة في قاعدة البيانات
async function saveMessage(message, isSupport = false) {
    const user = getCurrentUser();
    if (!user) return;
    
    const messageData = {
        userId: user.uid,
        userName: user.displayName,
        message: message,
        isSupport: isSupport,
        timestamp: new Date().toISOString(),
        read: false
    };
    
    try {
        if (!useLocalStorage && database) {
            await database.ref('messages').push(messageData);
        } else {
            const messages = JSON.parse(localStorage.getItem('messages') || '[]');
            messages.push({ ...messageData, id: Date.now().toString() });
            localStorage.setItem('messages', JSON.stringify(messages));
        }
    } catch (error) {
        console.error('خطأ في حفظ الرسالة:', error);
        const messages = JSON.parse(localStorage.getItem('messages') || '[]');
        messages.push({ ...messageData, id: Date.now().toString() });
        localStorage.setItem('messages', JSON.stringify(messages));
    }
}

// جلب الرسائل
async function getMessages(callback) {
    const user = getCurrentUser();
    if (!user) return;
    
    try {
        if (!useLocalStorage && database) {
            database.ref('messages')
                .orderByChild('userId')
                .equalTo(user.uid)
                .on('value', (snapshot) => {
                    const messages = [];
                    snapshot.forEach((child) => {
                        messages.push({
                            id: child.key,
                            ...child.val()
                        });
                    });
                    callback(messages);
                });
        } else {
            const messages = JSON.parse(localStorage.getItem('messages') || '[]')
                .filter(m => m.userId === user.uid);
            callback(messages);
        }
    } catch (error) {
        console.error('خطأ في جلب الرسائل:', error);
        const messages = JSON.parse(localStorage.getItem('messages') || '[]')
            .filter(m => m.userId === user.uid);
        callback(messages);
    }
}

// تحديث الملف الشخصي
async function updateProfile(updates) {
    const user = getCurrentUser();
    if (!user) return false;
    
    try {
        if (auth && auth.currentUser) {
            await auth.currentUser.updateProfile(updates);
        }
        
        if (!useLocalStorage && database) {
            await database.ref('users/' + user.uid).update(updates);
        }
        
        const updatedUser = { ...user, ...updates };
        const storageType = localStorage.getItem('currentUser') ? localStorage : sessionStorage;
        storageType.setItem('currentUser', JSON.stringify(updatedUser));
        
        return true;
    } catch (error) {
        console.error('خطأ في تحديث الملف الشخصي:', error);
        return false;
    }
}

// تحميل صورة
async function uploadImage(file) {
    try {
        if (!useLocalStorage && storage) {
            const user = getCurrentUser();
            const storageRef = storage.ref('profile_images/' + user.uid + '/' + Date.now());
            const snapshot = await storageRef.put(file);
            const downloadURL = await snapshot.ref.getDownloadURL();
            return downloadURL;
        } else {
            return new Promise((resolve) => {
                const reader = new FileReader();
                reader.onloadend = () => resolve(reader.result);
                reader.readAsDataURL(file);
            });
        }
    } catch (error) {
        console.error('خطأ في رفع الصورة:', error);
        return null;
    }
}
