// ===== Firebase Data Layer =====
// Replaces LocalStorage with Firebase Realtime Database
// Uses local cache for immediate UI feedback (synchronous read) and async sync

// Init Firebase
const firebaseConfig = {
    apiKey: "AIzaSyBQrRspf17LE8EW2hExc0l0pTI8tNe5RyA",
    authDomain: "faisal-milk-shop.firebaseapp.com",
    databaseURL: "https://faisal-milk-shop-default-rtdb.firebaseio.com",
    projectId: "faisal-milk-shop",
    storageBucket: "faisal-milk-shop.firebasestorage.app",
    messagingSenderId: "689821065674",
    appId: "1:689821065674:web:dccedb58f5c5903d57af33"
};

// Default units mapping based on product category/name
const DEFAULT_UNITS = {
    'milk': 'Liter',
    'yogurt': 'Kg',
    'dahi': 'Kg',
    'eggs': 'Piece',
    'bread': 'Piece',
    'rusk': 'Piece',
    'bun': 'Piece'
};

// Initialize if not already initialized
if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
}

const db = firebase.database();

const StorageManager = {
    // Keys (Paths in Firebase)
    KEYS: {
        PRODUCTS: 'products',
        INVENTORY: 'inventory',
        SALES: 'sales',
        CUSTOMERS: 'customers',
        USERS: 'users',
        CURRENT_USER: 'meta/current_user', // This remains local storage usually, but keeping struct
        SETTINGS: 'settings',
        SHOP_NAME: 'meta/shop_name',
        SUPPLIERS: 'suppliers'
    },

    // Memory Cache (for sync access)
    cache: {
        products: [],
        inventory: [],
        sales: [],
        customers: [],
        users: [],
        categories: [],
        expenses: [],
        settings: {},
        shopName: 'Dairy POS & ERP',
        suppliers: []
    },

    isInitialized: false,

    initialize() {
        console.log("🔥 Initializing Firebase Storage...");

        // 0. Load LocalStorage Backup (Offline First)
        this.loadLocalBackups();

        // 1. Setup Listeners for Realtime Updates
        this.setupListener(this.KEYS.PRODUCTS, 'products', []);
        this.setupListener(this.KEYS.INVENTORY, 'inventory', []);
        this.setupListener(this.KEYS.SALES, 'sales', []);
        this.setupListener(this.KEYS.CUSTOMERS, 'customers', []);
        this.setupListener(this.KEYS.USERS, 'users', []);
        this.setupListener('categories', 'categories', []);
        this.setupListener('expenses', 'expenses', []);
        this.setupListener(this.KEYS.SETTINGS, 'settings', {});
        this.setupListener(this.KEYS.SHOP_NAME, 'shopName', 'Dairy POS');
        this.setupListener(this.KEYS.SUPPLIERS, 'suppliers', []);

        // Note: Current User is always session-based (Local)
        // We do NOT sync current logged-in user state across devices usually.
    },

    loadLocalBackups() {
        const mappings = [
            { key: 'dairy_products', cache: 'products' },
            { key: 'dairy_inventory', cache: 'inventory' },
            { key: 'dairy_sales', cache: 'sales' },
            { key: 'dairy_customers', cache: 'customers' },
            { key: 'dairy_users', cache: 'users' },
            { key: 'dairy_custom_categories', cache: 'categories' },
            { key: 'dairy_expenses', cache: 'expenses' },
            { key: 'dairy_settings', cache: 'settings' },
            { key: 'dairy_shop_name', cache: 'shopName' },
            { key: 'dairy_suppliers', cache: 'suppliers' }
        ];

        mappings.forEach(map => {
            try {
                const local = localStorage.getItem(map.key);
                if (local) {
                    this.cache[map.cache] = JSON.parse(local);
                    // console.log(`📂 Loaded ${map.key} from LocalStorage backup`);
                }
            } catch (e) {
                console.warn(`Failed to load backup for ${map.key}`);
            }
        });
    },

    setupListener(path, cacheKey, defaultValue) {
        const ref = db.ref(path);
        ref.on('value', (snapshot) => {
            const val = snapshot.val();
            // Firebase returns objects for lists if keys are IDs. Convert to array if cache expects array.
            if (Array.isArray(defaultValue) && val && !Array.isArray(val)) {
                this.cache[cacheKey] = Object.values(val); // Convert object map to array
            } else {
                this.cache[cacheKey] = val || defaultValue;
            }

            // console.log(`🔄 Synced ${cacheKey}:`, this.cache[cacheKey]);

            // Dispatch event to update UI
            document.dispatchEvent(new CustomEvent('data-synced', { detail: { key: cacheKey } }));

            // Special Hook: If products update, refresh POS if active
            if (cacheKey === 'products' && window.POSManager) {
                // POSManager.renderProducts(); // Let app.js handle events
            }
        });
    },

    // --- GENERIC WRAPPERS ---

    // READ (Synchronous from Cache)
    // Fix missing units based on defaults
    repairProductUnits() {
        let products = this.getProducts();
        let changed = false;

        products.forEach(p => {
            if (!p.unit || p.unit === 'undefined' || p.unit === '') {
                const name = p.name.toLowerCase();
                let foundUnit = 'Piece'; // Default fallback

                for (const [key, unit] of Object.entries(DEFAULT_UNITS)) {
                    if (name.includes(key)) {
                        foundUnit = unit;
                        break;
                    }
                }
                p.unit = foundUnit;
                changed = true;
            }
        });

        if (changed) {
            this.saveData(this.KEYS.PRODUCTS, products);
            console.log("🛠️ StorageManager: Repaired missing product units.");
        }
    },

    getData(key) {
        // Map local storage keys to cache keys
        if (key === 'dairy_products') return this.cache.products;
        if (key === 'dairy_inventory') return this.cache.inventory;
        if (key === 'dairy_sales') return this.cache.sales;
        if (key === 'dairy_customers') return this.cache.customers;
        if (key === 'dairy_users') return this.cache.users;
        if (key === 'dairy_custom_categories') return this.cache.categories;
        if (key === 'dairy_expenses') return this.cache.expenses;
        if (key === 'dairy_settings') return this.cache.settings;
        if (key === 'dairy_shop_name') return this.cache.shopName;
        if (key === 'dairy_suppliers') return this.cache.suppliers;

        // Fallback for non-synced keys (like current user session)
        try {
            return JSON.parse(localStorage.getItem(key));
        } catch (e) { return null; }
    },

    getShopName() {
        return this.cache.shopName || 'Dairy POS & ERP';
    },

    // WRITE (Async to Firebase)
    saveData(key, data) {
        let path = null;
        let cacheKey = null;

        if (key === 'dairy_products') { path = this.KEYS.PRODUCTS; cacheKey = 'products'; }
        else if (key === 'dairy_inventory') { path = this.KEYS.INVENTORY; cacheKey = 'inventory'; }
        else if (key === 'dairy_sales') { path = this.KEYS.SALES; cacheKey = 'sales'; }
        else if (key === 'dairy_customers') { path = this.KEYS.CUSTOMERS; cacheKey = 'customers'; }
        else if (key === 'dairy_users') { path = this.KEYS.USERS; cacheKey = 'users'; }
        else if (key === 'dairy_custom_categories') { path = 'categories'; cacheKey = 'categories'; }
        else if (key === 'dairy_expenses') { path = 'expenses'; cacheKey = 'expenses'; }
        else if (key === 'dairy_settings') { path = this.KEYS.SETTINGS; cacheKey = 'settings'; }
        else if (key === 'dairy_shop_name') { path = this.KEYS.SHOP_NAME; cacheKey = 'shopName'; }
        else if (key === 'dairy_suppliers') { path = this.KEYS.SUPPLIERS; cacheKey = 'suppliers'; }

        if (path && cacheKey) {
            // CRITICAL: Optimistic Update - update cache IMMEDIATELY for instant UI feedback
            this.cache[cacheKey] = data;

            // Dispatch event so UI can update immediately
            document.dispatchEvent(new CustomEvent('data-synced', { detail: { key: cacheKey } }));

            // Firebase Set (async - will confirm shortly)
            db.ref(path).set(data).catch(err => {
                console.error("Firebase Write Error:", err);
                if (typeof showToast === 'function') {
                    showToast("⚠️ Sync Error: " + err.message, "error");
                }
            });

            // CRITICAL: LocalStorage Backup (Offline Support)
            try {
                localStorage.setItem(key, JSON.stringify(data));
                console.log(`💾 Backed up ${key} to LocalStorage`);
            } catch (e) {
                console.warn("LocalStorage Backup Failed:", e);
            }

            return true;
        } else {
            // Local Storage (e.g. Current User session)
            try {
                localStorage.setItem(key, JSON.stringify(data));
            } catch (e) {
                console.error("LocalStorage Error:", e);
            }
            return true;
        }
    },

    // --- Specific Methods (Proxies to getData/saveData) ---
    // (We keep checking cache directly for speed)

    getProducts() {
        return this.getData('dairy_products') || [];
    },

    getProductById(id) {
        return this.getProducts().find(p => p.id === id);
    },

    // Inventory
    getInventoryByDate(date) {
        const inventory = this.getData('dairy_inventory') || [];
        return inventory.find(i => i.date === date);
    },

    saveInventoryForDate(date, data) {
        let inventory = this.getData('dairy_inventory') || [];
        const index = inventory.findIndex(i => i.date === date);
        if (index >= 0) inventory[index] = { ...data, date };
        else inventory.push({ ...data, date });

        return this.saveData('dairy_inventory', inventory);
    },

    createInventoryForDate(date) {
        const products = this.getProducts();
        const emptyStock = {};
        products.forEach(p => emptyStock[p.id] = 0);

        const data = {
            date,
            openingStock: emptyStock,
            purchases: [],
            production: [], // We might want to remove this if unused
            closingStock: emptyStock,
            isRolledOver: false
        };
        this.saveInventoryForDate(date, data);
        return data;
    },

    // Sales
    saveSale(sale) {
        // We can just push to /sales list in Firebase for efficiency?
        // But our architecture expects reading FULL array. 
        // For 'sales', the array might get huge. 
        // RECOMMENDATION: Switch 'sales' to proper list push in future.
        // For now, keep array logic to avoid breaking app.js
        const sales = this.getData('dairy_sales') || [];
        sales.push(sale);
        return this.saveData('dairy_sales', sales);
    },

    getSalesByDate(date) {
        return (this.getData('dairy_sales') || []).filter(s => s.date === date);
    },

    getSalesByDateRange(startDate, endDate) {
        const sales = this.getData('dairy_sales') || [];
        return sales.filter(s => s.date >= startDate && s.date <= endDate);
    },

    getSaleById(id) {
        const sales = this.getData('dairy_sales') || [];
        return sales.find(s => s.id === id);
    },

    deleteSale(id) {
        let sales = this.getData('dairy_sales') || [];
        sales = sales.filter(s => s.id !== id);
        return this.saveData('dairy_sales', sales);
    },

    // Customers
    getCustomers() { return this.getData('dairy_customers') || []; },

    getCustomerById(id) { return this.getCustomers().find(c => c.id === id); },

    saveCustomer(customer) {
        const customers = this.getCustomers();
        const idx = customers.findIndex(c => c.id === customer.id);
        if (idx >= 0) customers[idx] = customer;
        else customers.push(customer);
        return this.saveData('dairy_customers', customers);
    },

    updateCustomerBalance(id, amount) {
        const c = this.getCustomerById(id);
        if (c) {
            c.balance = (c.balance || 0) + amount;
            this.saveCustomer(c);
        }
    },

    // Suppliers
    getSuppliers() { return this.getData('dairy_suppliers') || []; },

    getSupplierById(id) { return this.getSuppliers().find(s => s.id === id); },

    saveSupplier(supplier) {
        const suppliers = this.getSuppliers();
        const idx = suppliers.findIndex(s => s.id === supplier.id);
        if (idx >= 0) suppliers[idx] = supplier;
        else suppliers.push(supplier);
        return this.saveData('dairy_suppliers', suppliers);
    },

    // Users
    getUsers() { return this.getData('dairy_users') || []; },

    getUserByUsername(username) {
        return this.getUsers().find(u => u.username === username);
    },

    clearCurrentUser() {
        this.saveData('dairy_current_user', null);
    },

    getCurrentUser() { return this.getData('dairy_current_user'); },

    setCurrentUser(user) { return this.saveData('dairy_current_user', user); },

    // Utils
    generateId(prefix) {
        return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    },

    formatTime(d = new Date()) {
        return d.toTimeString().split(' ')[0];
    },

    formatDate(d = new Date()) {
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    },

    // NEW: Display format (e.g., January 1, 2026)
    formatDisplayDate(dateStr) {
        if (!dateStr) return '';
        // Add time to avoid timezone shifts in date constructor
        const d = new Date(dateStr + 'T00:00:00');
        return d.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
    },

    triggerDataSync(key) {
        document.dispatchEvent(new CustomEvent('data-synced', { detail: { key } }));
    },

    // 🧨 FACTORY RESET (Clear Transaction Data ONLY - Keeps Products, Categories, Settings)
    async factoryReset() {
        if (!confirm("⚠️ This will RESET all transaction data:\n\n• Sales History\n• Inventory Entries\n• Expenses\n• Customer Balances\n\n✅ Products, Categories, and Settings will be KEPT.\n\nContinue?")) return;

        const code = prompt("Type 'RESET' to confirm:");
        if (code !== 'RESET') {
            alert("Reset Cancelled.");
            return;
        }

        console.log("🧨 Starting Selective Reset (Transactions Only)...");

        try {
            // 1. Clear ONLY transaction data in Firebase
            await db.ref(this.KEYS.SALES).remove();      // Sales transactions
            await db.ref(this.KEYS.INVENTORY).remove();  // Daily inventory entries
            await db.ref('expenses').remove();            // Routine expenses

            // 2. Reset customer balances and ledger (keep customers, clear history)
            const customers = this.getCustomers();
            customers.forEach(c => {
                c.balance = 0;
                c.ledger = []; // Clear Transaction History
            });
            await db.ref(this.KEYS.CUSTOMERS).set(customers);
            this.saveData('dairy_customers', customers); // Update Local Storage immediately

            // 3. Reset supplier payment histories (keep suppliers, clear history)
            const inventory = []; // Empty inventory
            await db.ref(this.KEYS.INVENTORY).set(inventory);

            console.log("✅ Transaction data cleared.");
            console.log("✅ Products, Categories, and Settings preserved.");

            // 4. Clear local storage cache for transactions only
            localStorage.removeItem('dairy_sales');
            localStorage.removeItem('dairy_inventory');
            localStorage.removeItem('dairy_expenses');

            alert("Transaction data has been reset!\n\nProducts and Categories are preserved.\n\nReloading...");
            window.location.reload();
        } catch (err) {
            console.error("Reset Failed:", err);
            alert("Error Resetting Data: " + err.message);
        }
    }
};

// Start
StorageManager.initialize();

// Helper to seed data manually or automatically
window.seedDatabase = function (manual = false) {
    if (manual) alert("Checking Database Connection...");
    console.log("🌱 Starting Seeding Process...");

    // Check Users
    db.ref('users').once('value', snap => {
        // Force overwrite if manual repair is requested, or if no users exist
        if (manual || !snap.exists()) {
            console.log("🌱 Seeding Users...");
            const defaultUsers = [
                { id: 'admin', username: 'admin', password: 'admin123', name: 'Owner', role: 'admin', isActive: true },
                { id: 'cashier', username: 'cashier', password: 'cash123', name: 'Cashier', role: 'cashier', isActive: true }
            ];
            // Use direct set to ensure it happens
            db.ref('users').set(defaultUsers).then(() => {
                console.log("✅ Users Created");
                if (manual) alert("SUCCESS! User Account Repaired.\nYou can now login with admin/admin123");
                else if (typeof showToast === 'function') showToast("System Initialized! Admin user created.", "success");
            }).catch(err => {
                alert("Error Creating User: " + err.message);
            });
        } else {
            if (manual) alert("Database is Connected & Users Exist.\nYou should be able to login.");
        }
    }).catch(err => {
        // This catches Permission denied or network error
        alert("Database Error: " + err.message);
    });

    // Check Products
    db.ref('products').once('value', snap => {
        const defaultProducts = [
            { id: 'milk', name: 'Fresh Milk', unit: 'kg', sellingPrice: 120, costPrice: 80, category: 'dairy' },
            { id: 'yogurt', name: 'Yogurt', unit: 'kg', sellingPrice: 150, costPrice: 100, category: 'dairy' },
            { id: 'eggs', name: 'Eggs', unit: 'piece', sellingPrice: 15, costPrice: 10, category: 'eggs' }
        ];

        if (!snap.exists()) {
            console.log("🌱 Seeding Products (New Database)...");
            db.ref('products').set(defaultProducts);
        } else {
            // Smart Repair: Check if core products are missing from existing list
            // This fixes the issue where Bread/Rusk overwrite the list
            /*
            const currentProducts = Object.values(snap.val() || {}); // Handle object or array

            const missing = defaultProducts.filter(def => !currentProducts.find(p => p.id === def.id));

            if (missing.length > 0) {
                console.log("🛠️ Repairing Database: Restoring missing core products...", missing);
                // We need to append. If it's array, push. If object, add keys.
                // Our system mainly uses Arrays for products.
                let newProductsList = [...currentProducts, ...missing];
                db.ref('products').set(newProductsList);
            }
            */
        }
    });
};

// Auto-run once on load (delayed)
setTimeout(window.seedDatabase, 3000);
