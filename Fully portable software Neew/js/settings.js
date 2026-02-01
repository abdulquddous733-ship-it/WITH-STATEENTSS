// ===== Settings Management Module =====

const SettingsManager = {
    // Default settings
    defaults: {
        shopName: "Faisal Milk Shop",
        currency: "Rs.",
        products: {
            milk: {
                id: "milk",
                name: "Fresh Milk",
                category: "dairy",
                primaryUnit: "mann",
                primaryUnitDisplay: "Mann",
                secondaryUnit: "kg",
                secondaryUnitDisplay: "KG",
                conversionRate: 40, // 1 Mann = 40 KG
                sellingPrice: 120, // per KG
                costPrice: 80, // base cost per KG
                purchaseTypes: ["contractor", "market"],
                trackBySource: true
            },
            yogurt: {
                id: "yogurt",
                name: "Yogurt",
                category: "dairy",
                primaryUnit: "kundayy",
                primaryUnitDisplay: "Kundayy",
                secondaryUnit: "kg",
                secondaryUnitDisplay: "KG",
                conversionRate: 5, // 1 Kundayy = 5 KG
                sellingPrice: 150, // per KG
                isProduced: true,
                rawMaterial: "milk",
                deriveCostFrom: "milk"
            },
            eggs: {
                id: "eggs",
                name: "Eggs",
                category: "poultry",
                primaryUnit: "bucket",
                primaryUnitDisplay: "Bucket",
                secondaryUnit: "piece",
                secondaryUnitDisplay: "Piece",
                conversionRate: 30, // 1 Bucket = 30 Eggs
                sellingPrice: 15, // per piece
                costPrice: 10, // base cost per piece
                dualDisplay: true
            }
        }
    },

    // Initialize settings
    initialize() {
        const settings = StorageManager.getData('dairy_settings');
        if (!settings || Object.keys(settings).length === 0 || !settings.products) {
            console.log("⚙️ Settings empty or invalid, initializing defaults...");
            this.saveSettings(this.defaults);
        }
    },

    // Get all settings (Safe Mode)
    getSettings() {
        const s = StorageManager.getData('dairy_settings');
        // Check if null, empty object, or missing critical 'products' key
        if (!s || Object.keys(s).length === 0 || !s.products) {
            return this.defaults;
        }
        return s;
    },

    // Save settings
    saveSettings(settings) {
        return StorageManager.saveData('dairy_settings', settings);
    },

    // Get shop name
    getShopName() {
        const settings = this.getSettings();
        return settings.shopName || this.defaults.shopName;
    },

    // Update shop name
    updateShopName(name) {
        const settings = this.getSettings();
        settings.shopName = name;
        this.saveSettings(settings);
        return true;
    },

    // Get currency symbol
    getCurrency() {
        const settings = this.getSettings();
        return settings.currency || this.defaults.currency;
    },

    // Get product configuration
    getProductConfig(productId) {
        const settings = this.getSettings();
        return settings.products[productId] || this.defaults.products[productId];
    },

    // Update product configuration
    updateProductConfig(productId, config) {
        const settings = this.getSettings();
        settings.products[productId] = { ...settings.products[productId], ...config };
        this.saveSettings(settings);
        return true;
    },

    // Get all products configs
    getAllProductConfigs() {
        const settings = this.getSettings();
        return settings.products || this.defaults.products;
    },

    // Update conversion rate for a product
    updateConversionRate(productId, rate) {
        const settings = this.getSettings();
        if (settings.products[productId]) {
            settings.products[productId].conversionRate = parseFloat(rate);
            this.saveSettings(settings);
            return true;
        }
        return false;
    },

    // Convert primary to secondary unit
    convertToSecondary(productId, primaryQty) {
        const config = this.getProductConfig(productId);
        return primaryQty * config.conversionRate;
    },

    // Convert secondary to primary unit
    convertToPrimary(productId, secondaryQty) {
        const config = this.getProductConfig(productId);
        return secondaryQty / config.conversionRate;
    },

    // Format currency
    formatCurrency(amount) {
        const currency = this.getCurrency();
        return `${currency} ${parseFloat(amount).toFixed(2)}`;
    },

    // Format quantity with unit
    formatQuantity(productId, quantity, usePrimary = false) {
        const config = this.getProductConfig(productId);
        const unit = usePrimary ? config.primaryUnitDisplay : config.secondaryUnitDisplay;
        return `${parseFloat(quantity).toFixed(2)} ${unit}`;
    },

    saveShopName() {
        const input = document.getElementById('settingShopName');
        if (input && input.value) {
            this.updateShopName(input.value);
            showToast("Shop name updated successfully!", "success");
            // Update all headers
            this.updateShopNameInUI();
        }
    },

    updateShopNameInUI() {
        const name = this.getShopName();
        // Update any header elements if they exist
        const headerName = document.querySelector('.shop-name-display');
        if (headerName) headerName.textContent = name;

        const settingInput = document.getElementById('settingShopName');
        if (settingInput) settingInput.value = name;
    }
};

// Initialize on load
SettingsManager.initialize();

// Add global init listener
document.addEventListener('DOMContentLoaded', () => {
    SettingsManager.updateShopNameInUI();
});
