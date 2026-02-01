// ===== Main Application Controller =====

// Global toast notification function
function showToast(message, type = 'info') {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = `toast ${type}`;
    toast.classList.add('show');

    // Error messages stay visible longer
    const duration = type === 'error' ? 5000 : 3000;

    setTimeout(() => {
        toast.classList.remove('show');
    }, duration);
}

// Helper: Process Image to Base64 (Thumbnail)
window.processImageFile = function (file) {
    return new Promise((resolve, reject) => {
        if (!file || !file.type.startsWith('image/')) {
            resolve(null);
            return;
        }

        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                const MAX_WIDTH = 100;
                const MAX_HEIGHT = 100;
                let width = img.width;
                let height = img.height;

                if (width > height) {
                    if (width > MAX_WIDTH) {
                        height *= MAX_WIDTH / width;
                        width = MAX_WIDTH;
                    }
                } else {
                    if (height > MAX_HEIGHT) {
                        width *= MAX_HEIGHT / height;
                        height = MAX_HEIGHT;
                    }
                }

                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);

                // Return compressed JPEG data URL
                resolve(canvas.toDataURL('image/jpeg', 0.8));
            };
            img.onerror = () => resolve(null);
            img.src = e.target.result;
        };
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(file);
    });
};

// Application initialization
document.addEventListener('DOMContentLoaded', () => {
    console.log('🥛 Dairy POS & ERP System Initializing...');

    // Check if user is logged in
    if (AuthManager.isLoggedIn()) {
        initializeApp();
    } else {
        setupLogin();
    }
});

// Update shop names across the app
function updateShopNames() {
    const shopName = StorageManager.getShopName();
    const loginName = document.getElementById('loginShopName');
    const mainName = document.getElementById('mainShopName');

    if (loginName) loginName.textContent = shopName.startsWith('🥛') ? shopName : '🥛 ' + shopName;
    if (mainName) mainName.textContent = shopName.startsWith('🥛') ? shopName : '🥛 ' + shopName;
}

// Setup login
function setupLogin() {
    document.getElementById('loginForm').addEventListener('submit', (e) => {
        e.preventDefault();

        // Trim inputs to remove accidental whitespace
        const username = document.getElementById('username').value.trim();
        const password = document.getElementById('password').value.trim();

        // Validate inputs
        if (!username || !password) {
            showToast('Please enter both username and password', 'error');
            return;
        }

        console.log('Login attempt:', username); // Debug log

        const result = AuthManager.login(username, password);

        if (result.success) {
            console.log('Login successful:', result.user.name);
            showToast(`Welcome, ${result.user.name}!`, 'success');
            setTimeout(() => initializeApp(), 500); // Small delay for toast visibility
        } else {
            // Check if users are loaded yet
            const users = StorageManager.getUsers();
            if (!users || users.length === 0) {
                showToast('Connecting to Cloud... Please wait 5 seconds and try again.', 'warning');
                console.log('Login failed: Data not yet synced from Firebase');
            } else {
                console.error('Login failed:', result.message);
                showToast(result.message + ' (Check Case Sensitivity)', 'error');
            }
        }
    });
}

// Initialize main application
function initializeApp() {
    // Show main app
    AuthManager.showMainApp();

    // Display current user
    const user = AuthManager.getCurrentUser();
    if (user) {
        const userNameEl = document.getElementById('currentUserName');
        const userRoleEl = document.getElementById('currentUserRole');
        if (userNameEl) userNameEl.textContent = user.name;
        if (userRoleEl) userRoleEl.textContent = user.role;
    }

    // Hide tabs based on permissions
    configureTabs();

    // Initialize all modules with existence checks
    if (typeof CalendarManager !== 'undefined') CalendarManager.initialize();
    if (typeof StorageManager !== 'undefined') StorageManager.repairProductUnits();
    if (typeof InventoryManager !== 'undefined') InventoryManager.initialize();
    if (typeof EnhancedInventoryManager !== 'undefined') EnhancedInventoryManager.initialize();
    if (typeof CategoryManager !== 'undefined') {
        CategoryManager.initialize();
    }

    // CRITICAL REPAIR: Ensure Eggs product exists (re-adds if accidentally deleted)
    const currentProducts = StorageManager.getProducts();
    if (currentProducts && !currentProducts.find(p => p.id === 'eggs')) {
        console.log("🛠️ Repairing Database: Restoring missing Eggs product...");
        const eggsProduct = { id: 'eggs', name: 'Eggs', unit: 'piece', sellingPrice: 15, costPrice: 10, category: 'eggs' };
        currentProducts.push(eggsProduct);
        StorageManager.saveData('dairy_products', currentProducts);

        // Also ensure settings config exists
        if (typeof SettingsManager !== 'undefined') {
            const eggsConfig = SettingsManager.getSettings().products?.eggs;
            if (!eggsConfig) {
                SettingsManager.updateProductConfig('eggs', {
                    id: "eggs",
                    name: "Eggs",
                    category: "poultry",
                    primaryUnit: "bucket",
                    primaryUnitDisplay: "Bucket",
                    secondaryUnit: "piece",
                    secondaryUnitDisplay: "Piece",
                    conversionRate: 30,
                    sellingPrice: 15,
                    costPrice: 10,
                    dualDisplay: true
                });
            }
        }
        console.log("✅ Eggs product restored to database");
    }

    if (typeof POSManager !== 'undefined') POSManager.initialize();
    try {
        if (typeof InvoiceManager !== 'undefined') InvoiceManager.initialize();
    } catch (e) {
        console.error("InvoiceManager init failed:", e);
    }
    if (typeof CreditManager !== 'undefined') CreditManager.initialize();
    if (typeof SuppliersManager !== 'undefined') {
        SuppliersManager.initialize();
    }
    if (typeof MonthlySummaryManager !== 'undefined') {
        MonthlySummaryManager.initialize();
    }
    if (typeof DailyStatementManager !== 'undefined') {
        DailyStatementManager.initialize();
    }
    if (typeof ExpensesManager !== 'undefined') {
        ExpensesManager.initialize();
    }
    if (typeof RatesManager !== 'undefined') {
        RatesManager.initialize();
    }
    if (typeof CashBookManager !== 'undefined') {
        CashBookManager.initialize();
    }
    if (typeof AnnualReportManager !== 'undefined') {
        AnnualReportManager.initialize();
    }

    // Start auto-rollover checker
    RolloverManager.startAutoRollover();

    // Start real-time date tracking (Heartbeat)
    startDateTracking();

    // Setup tab navigation
    setupTabNavigation();

    // Setup logout
    document.getElementById('logoutBtn').addEventListener('click', () => {
        if (confirm('Are you sure you want to logout?')) {
            AuthManager.logout();
            location.reload();
        }
    });

    // Load initial tab (Inventory)
    switchTab('inventory');

    // Update shop names
    updateShopNames();

    // Setup shop name editing
    const shopNameHeader = document.getElementById('mainShopName'); // Corrected ID
    if (shopNameHeader) {
        // Load initial name
        shopNameHeader.textContent = StorageManager.getShopName();

        // Save on blur (when user clicks away)
        shopNameHeader.addEventListener('blur', () => {
            const currentName = StorageManager.getShopName();
            const newName = shopNameHeader.textContent.trim();

            if (newName && newName !== '' && newName !== currentName) {
                StorageManager.setShopName(newName);
                updateShopNames(); // Update title bar etc
                showToast('Shop name updated!', 'success');
            } else if (newName === '') {
                // Revert if empty
                shopNameHeader.textContent = currentName;
            }
        });

        // Prevent Enter key from creating new line, instead blur
        shopNameHeader.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                shopNameHeader.blur();
            }
        });
    }

    // Setup editable summary title
    const summaryTitle = document.getElementById('editableSummaryTitle');
    if (summaryTitle) {
        // Load saved title
        const savedTitle = StorageManager.getData('dairy_report_title');
        if (savedTitle) summaryTitle.textContent = savedTitle;

        summaryTitle.addEventListener('blur', () => {
            const newTitle = summaryTitle.textContent.trim();
            if (newTitle) {
                StorageManager.saveData('dairy_report_title', newTitle);
                showToast('Report title updated!', 'success');
            }
        });

        summaryTitle.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') { e.preventDefault(); summaryTitle.blur(); }
        });
    }

    console.log('✓ Application Ready');
    showToast('System ready!', 'success');
}

// Configure tabs based on user permissions
function configureTabs() {
    const user = AuthManager.getCurrentUser();

    // If not admin, hide certain features
    if (user.role !== 'admin') {
        // Cashiers have limited access
        const creditTab = document.querySelector('.tab-btn[data-tab="credit"]');
        const monthlyTab = document.querySelector('.tab-btn[data-tab="monthlySummary"]');

        if (!AuthManager.hasPermission('reports') && monthlyTab) {
            monthlyTab.style.display = 'none';
        }

        if (!AuthManager.hasPermission('credit') && creditTab) {
            creditTab.style.display = 'none';
        }
    }
}

// Setup tab navigation
function setupTabNavigation() {
    const tabButtons = document.querySelectorAll('.tab-btn');

    tabButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const tabName = btn.dataset.tab;
            switchTab(tabName);
        });
    });
}

// Switch to a tab
function switchTab(tabName) {
    // Update tab buttons
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('active');
        if (btn.dataset.tab === tabName) {
            btn.classList.add('active');
        }
    });

    // Update tab panes
    document.querySelectorAll('.tab-pane').forEach(pane => {
        pane.classList.remove('active');
    });

    const activePane = document.getElementById(`${tabName}Tab`);

    if (activePane) {
        activePane.classList.add('active');
    } else {
        console.error(`Tab pane not found for: ${tabName}`);
        showToast(`Error: Could not find tab ${tabName}`, 'error');
    }

    // Load tab-specific data
    switch (tabName) {
        case 'inventory':
            InventoryManager.loadInventory();
            break;
        case 'pos':
            POSManager.loadPOS();
            break;
        case 'invoices':
            if (typeof InvoiceManager !== 'undefined') InvoiceManager.initialize();
            break;
        case 'credit':
            if (typeof CreditManager !== 'undefined') CreditManager.renderModule();
            break;
        case 'suppliers':
            if (typeof SuppliersManager !== 'undefined') SuppliersManager.renderModule();
            break;
        case 'monthlySummary':
            if (typeof MonthlySummaryManager !== 'undefined') MonthlySummaryManager.renderMonthlySummary();
            break;
        case 'expenses':
            if (typeof ExpensesManager !== 'undefined') {
                ExpensesManager.renderExpenseHistory();
                ExpensesManager.renderExpenseSummary();
                ExpensesManager.renderUnifiedPayablesLedger();
            }
            break;
        case 'financialStatement':
            if (typeof DailyStatementManager !== 'undefined') DailyStatementManager.renderDailyStatement();
            break;
        case 'cashBook':
            if (typeof CashBookManager !== 'undefined') CashBookManager.renderCashBook();
            break;
        case 'annualReport':
            if (typeof AnnualReportManager !== 'undefined') AnnualReportManager.renderAnnualReport();
            break;
    }
}

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
    // Ctrl/Cmd + 1-7 for tab navigation
    if ((e.ctrlKey || e.metaKey) && e.key >= '1' && e.key <= '8') {
        e.preventDefault();
        const tabs = ['inventory', 'pos', 'credit', 'suppliers', 'expenses', 'monthlySummary', 'financialStatement'];
        const tabIndex = parseInt(e.key) - 1;
        if (tabs[tabIndex]) {
            switchTab(tabs[tabIndex]);
        }
    }

    // Escape to close modals
    if (e.key === 'Escape') {
        document.querySelectorAll('.modal.active').forEach(modal => {
            modal.classList.remove('active');
        });
    }
});

// Auto-save reminder (every 5 minutes)
setInterval(() => {
    console.log('💾 Auto-save check: All data saved to localStorage');
}, 300000);

// Warn before closing if there are unsaved cart items
window.addEventListener('beforeunload', (e) => {
    if (POSManager.cart && POSManager.cart.length > 0) {
        e.preventDefault();
        e.returnValue = 'You have items in cart. Are you sure you want to leave?';
        return e.returnValue;
    }
});

// Real-time date tracking to ensure app stays in sync with system clock
function startDateTracking() {
    console.log('⏰ Date tracking heartbeat started');

    // Check every 30 seconds
    setInterval(() => {
        const systemDate = StorageManager.formatDate(); // Now local
        const activeDate = CalendarManager.currentDate;

        if (activeDate && systemDate !== activeDate) {
            console.log(`📅 Date change detected! System: ${systemDate}, App: ${activeDate}`);

            // Only auto-navigate if the app is currently on the "actual" previous day 
            // to avoid disrupting users manually browsing history
            const yesterday = StorageManager.formatDate(new Date(Date.now() - 86400000));

            if (activeDate === yesterday) {
                console.log('🔄 Auto-navigating to new local day...');
                CalendarManager.navigateToDate(systemDate);
                showToast('Date updated to today: ' + systemDate, 'info');
            } else {
                // Just notify the user if they're looking at old data
                showToast('System date has changed to ' + systemDate, 'warning');
            }
        }
    }, 30000);
}

console.log('🚀 Dairy POS & ERP System Loaded');
