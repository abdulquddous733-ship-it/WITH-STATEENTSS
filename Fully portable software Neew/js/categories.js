// ===== Category Management Module =====

const CategoryManager = {
    // Current state
    STORAGE_KEY: 'dairy_custom_categories',
    IGNORE_KEY: 'dairy_ignored_categories',
    categories: [],
    ignoredSuggestions: [],
    selectedCategoryId: null,
    editingProductId: null,

    // Initialize
    initialize() {
        this.loadCategories();
        this.loadIgnoredSuggestions();
        this.setupEventListeners();
        this.renderCategories();
        this.setupIndividualProductListeners();
    },

    saveCategories() {
        StorageManager.saveData(this.STORAGE_KEY, this.categories);
    },

    loadIgnoredSuggestions() {
        const saved = localStorage.getItem(this.IGNORE_KEY);
        this.ignoredSuggestions = saved ? JSON.parse(saved) : [];
    },

    saveIgnoredSuggestions() {
        localStorage.setItem(this.IGNORE_KEY, JSON.stringify(this.ignoredSuggestions));
    },

    // Default Suggestions
    defaultSuggestions: [
        { name: 'Juices', icon: '🧃' },
        { name: 'Cold Drinks', icon: '🥤' },
        { name: 'Water', icon: '💧' },
        { name: 'Butter', icon: '🧈' },
        { name: 'Cream', icon: '🍶' },
        { name: 'Biscuits', icon: '🍪' },
        { name: 'Snacks', icon: '🍟' },
        { name: 'Ice Cream', icon: '🍦' },
        { name: 'Chocolates', icon: '🍫' }
    ],

    // Load categories from storage
    loadCategories() {
        const saved = StorageManager.getData(this.STORAGE_KEY);
        if (saved) {
            this.categories = saved;
        } else {
            // Initialize Defaults with fixed IDs for icon mapping
            this.categories = [
                { id: 'cat-breakfast', name: 'Breakfast', icon: '🍞', itemCount: 0 }
            ];
            this.saveCategories();
        }
    },

    // Render category list + Suggestions
    renderCategories() {
        const listContainer = document.getElementById('categoriesList');
        if (!listContainer) return;

        let html = '';

        // 1. Existing Categories
        if (this.categories.length > 0) {
            this.categories.forEach(cat => {
                const icon = cat.image
                    ? `<img src="${cat.image}" class="cat-img-icon" style="width:40px; height:40px; object-fit:contain; border-radius:4px;">`
                    : (cat.icon || '📁');

                html += `
                    <div class="category-card" onclick="CategoryManager.selectCategory('${cat.id}')">
                        <div class="delete-cat-btn" title="Delete Category" onclick="CategoryManager.deleteCategoryDirect(event, '${cat.id}')">×</div>
                        <div class="cat-icon">${icon}</div>
                        <div class="cat-name">${cat.name}</div>
                        <div class="cat-count">${this.getItemCount(cat.id)} items</div>
                    </div>
                `;
            });
        }

        // 2. Default Suggestions (Ghost Categories)
        const suggestions = this.defaultSuggestions.filter(def =>
            !this.categories.some(cat => cat.name.toLowerCase() === def.name.toLowerCase()) &&
            !this.ignoredSuggestions.includes(def.name.toLowerCase())
        );

        if (suggestions.length > 0) {
            suggestions.forEach(def => {
                html += `
                    <div class="category-card suggestion-card" onclick="CategoryManager.createFromSuggestion('${def.name}', '${def.icon}')" style="opacity: 0.6; border: 2px dashed #cbd5e0;">
                        <div class="cat-icon">${def.icon}</div>
                        <div class="cat-name">${def.name}</div>
                        <div class="cat-count" style="font-size: 0.8em; color: green;">+ Click to Add</div>
                    </div>
                `;
            });
        }

        listContainer.innerHTML = html;
    },

    createFromSuggestion(name, icon) {
        if (!confirm(`Add "${name}" category?`)) return;

        const id = 'cat-' + Date.now();
        const newCat = {
            id: id,
            name: name,
            icon: icon,
            itemCount: 0
        };

        this.categories.push(newCat);
        this.saveCategories();
        this.renderCategories();
        showToast(`${name} category created!`, 'success');

        if (typeof POSManager !== 'undefined') POSManager.renderProducts();
    },

    getItemCount(catId) {
        return 0; // Placeholder
    },

    // Open Create Modal
    createNewCategory() {
        const modal = document.getElementById('newCategoryModal');
        if (modal) {
            modal.style.display = 'flex';
            document.getElementById('newCatName').value = '';
            document.getElementById('newCatIcon').value = '📁';
            document.getElementById('newCatImage').value = ''; // Reset file input
            document.getElementById('newCatName').focus();
        }
    },

    // Save Category from Modal
    async saveNewCategory() {
        const name = document.getElementById('newCatName').value;
        const icon = document.getElementById('newCatIcon').value || '📁';
        const fileInput = document.getElementById('newCatImage');

        if (!name || name.trim() === "") {
            showToast('Category name is required', 'error');
            return;
        }

        // Process Image
        let imageData = null;
        if (fileInput && fileInput.files[0]) {
            imageData = await window.processImageFile(fileInput.files[0]);
        }

        const id = 'cat-' + Date.now();
        const newCat = {
            id: id,
            name: name.trim(),
            icon: icon,
            image: imageData, // Store Base64
            itemCount: 0
        };

        this.categories.push(newCat);
        this.saveCategories();
        this.renderCategories();

        document.getElementById('newCategoryModal').style.display = 'none';
        showToast(`Category "${name}" created!`, 'success');

        document.dispatchEvent(new CustomEvent('data-synced', { detail: { key: 'products' } }));

        if (typeof EnhancedInventoryManager !== 'undefined') EnhancedInventoryManager.initialize();
        if (typeof POSManager !== 'undefined') POSManager.renderProducts();
    },

    // Select and open category details
    selectCategory(catId) {
        this.selectedCategoryId = catId;
        const cat = this.categories.find(c => c.id === catId);
        if (!cat) return;

        // Update UI
        document.getElementById('selectedCategoryTitle').textContent = cat.name;
        document.getElementById('categoryDetailView').style.display = 'block';
        document.getElementById('categoriesList').style.display = 'none';

        // Clear input fields
        this.clearInputRow();

        // Render recent items
        this.renderRecentItems();
    },

    // Check for unsaved inputs
    hasUnsavedInput() {
        const name = document.getElementById('catItemName').value;
        const qty = document.getElementById('catItemQty').value;
        const bill = document.getElementById('catItemBill').value;
        return (name || qty || bill);
    },

    // Close detail view
    closeDetailView() {
        if (this.hasUnsavedInput()) {
            if (!confirm("You have unsaved text in the 'Add Item' fields. Discard changes?")) {
                return;
            }
        }
        this.closeDetailViewForce();
    },

    closeDetailViewForce() {
        document.getElementById('categoryDetailView').style.display = 'none';
        document.getElementById('categoriesList').style.display = 'grid'; // Restore list
        this.selectedCategoryId = null;
        this.clearInputRow();
    },



    setupIndividualProductListeners() {
        const btn = document.getElementById('addIndividualProductBtn');
        const modal = document.getElementById('individualProductModal');
        const close = document.getElementById('closeIndProdModal');
        const form = document.getElementById('indProdForm');

        if (btn) btn.addEventListener('click', () => {
            modal.style.display = 'flex';
            // Reset to "Main" by default on open
            const mainRadio = document.querySelector('input[name="indProdType"][value="main"]');
            if (mainRadio) {
                mainRadio.checked = true;
                this.toggleIndProdType('main');
            }
            document.getElementById('indProdName').focus();
        });

        if (close) close.addEventListener('click', () => modal.style.display = 'none');

        // Toggle Main vs Associated logic
        const typeRadios = document.querySelectorAll('input[name="indProdType"]');
        typeRadios.forEach(radio => {
            radio.addEventListener('change', (e) => this.toggleIndProdType(e.target.value));
        });

        // Auto calc cost for individual product
        const qtyIn = document.getElementById('indProdQty');
        const billIn = document.getElementById('indProdBill');
        const costOut = document.getElementById('indProdCost');

        const calcIndCost = () => {
            const q = parseFloat(qtyIn.value) || 0;
            const b = parseFloat(billIn.value) || 0;
            if (q > 0) costOut.innerText = (b / q).toFixed(2);
            else costOut.innerText = '0.00';
        };

        if (qtyIn && billIn) {
            qtyIn.addEventListener('input', calcIndCost);
            billIn.addEventListener('input', calcIndCost);
        }

        if (form) {
            form.addEventListener('submit', (e) => {
                e.preventDefault();
                this.saveIndividualProduct();
            });
        }
    },

    toggleIndProdType(type) {
        const billGroup = document.getElementById('indProdBillGroup');
        const paidGroup = document.getElementById('indProdPaidGroup');
        const costGroup = document.getElementById('indProdCostGroup');
        const note = document.getElementById('associatedProdNote');
        const billInput = document.getElementById('indProdBill');

        if (type === 'associated') {
            if (billGroup) billGroup.style.display = 'none';
            if (paidGroup) paidGroup.style.display = 'none';
            if (costGroup) costGroup.style.display = 'none';
            if (note) note.style.display = 'block';
            if (billInput) {
                billInput.value = '0';
                billInput.required = false;
            }
        } else {
            if (billGroup) billGroup.style.display = 'block';
            if (paidGroup) paidGroup.style.display = 'block';
            if (costGroup) costGroup.style.display = 'block';
            if (note) note.style.display = 'none';
            if (billInput) billInput.required = true;
        }
    },

    async saveIndividualProduct() {
        const name = document.getElementById('indProdName').value;
        const qty = parseFloat(document.getElementById('indProdQty').value);
        const type = document.querySelector('input[name="indProdType"]:checked').value;
        const unitVal = document.getElementById('indProdUnit').value;
        const bill = type === 'associated' ? 0 : parseFloat(document.getElementById('indProdBill').value);
        const paid = type === 'associated' ? 0 : (document.getElementById('indProdPaid')?.value === "" ? bill : parseFloat(document.getElementById('indProdPaid')?.value) || 0);
        const selling = parseFloat(document.getElementById('indProdPrice').value);
        const fileInput = document.getElementById('indProdImage');

        if (!name || isNaN(qty) || isNaN(bill) || isNaN(selling)) {
            showToast("Please fill all required fields", "error");
            return;
        }

        // Map internal values to Display Labels
        const unitMap = { 'piece': 'Piece', 'kg': 'KG', 'ltr': 'Ltrs' };
        const unit = unitMap[unitVal] || 'Unit';

        const isPacked = unitVal === 'piece'; // Piece/Packet = Packed product logic

        // Process Image
        let imageData = null;
        if (fileInput && fileInput.files[0]) {
            imageData = await window.processImageFile(fileInput.files[0]);
        }

        const cost = parseFloat(document.getElementById('indProdCost').innerText) || 0;
        const productId = 'prod-' + name.toLowerCase().replace(/\s+/g, '-');

        // 1. Config
        let productConfig = {
            id: productId,
            name: name,
            unit: unit,
            sellingPrice: selling,
            costPrice: cost,
            isPacked: isPacked,
            productType: type, // 'main' or 'associated'
            image: imageData
        };

        this.registerNewProduct(productConfig);

        // Register in Main List
        let allProducts = StorageManager.getProducts();
        if (!allProducts.find(p => p.id === productId)) {
            allProducts.push(productConfig);
            StorageManager.saveData('dairy_products', allProducts);
        } else {
            // Update existing
            const idx = allProducts.findIndex(p => p.id === productId);
            allProducts[idx] = { ...allProducts[idx], ...productConfig };
            StorageManager.saveData('dairy_products', allProducts);
        }

        // 2. Inventory Purchase
        this.addPurchaseValid(productId, name, 'Individual', qty, bill, cost, paid);

        document.getElementById('individualProductModal').style.display = 'none';
        document.getElementById('indProdForm').reset();
        document.dispatchEvent(new CustomEvent('data-synced', { detail: { key: 'products' } }));
        document.dispatchEvent(new CustomEvent('data-synced', { detail: { key: 'inventory' } }));
    },

    // Helper to add purchase to inventory (shared logic)
    addPurchaseValid(productId, name, catName, qty, bill, cost, paid) {
        try {
            const currentDate = CalendarManager.currentDate;
            const purchase = {
                id: StorageManager.generateId('PURCH'),
                product: productId,
                productName: name,
                category: catName,
                vendor: 'General',
                quantity: qty,
                totalCost: bill,
                paidAmt: paid !== undefined ? paid : 0, // Default to 0 for manual control
                cost: cost,
                date: currentDate,
                time: StorageManager.formatTime()
            };

            const inventory = StorageManager.getInventoryByDate(currentDate);
            if (inventory) {
                if (!inventory.purchases) inventory.purchases = [];
                inventory.purchases.push(purchase);
                StorageManager.saveInventoryForDate(currentDate, inventory);
                InventoryManager.loadInventory();

                if (document.getElementById('currentStockList')) {
                    InventoryManager.renderCurrentStock();
                }
                showToast(`${name} added to stock!`, 'success');
                // Refresh POS
                if (typeof POSManager !== 'undefined') POSManager.renderProducts();
            }
        } catch (e) { console.error(e); showToast(e.message, 'error'); }
    },

    // Add Item Logic (Excel Style)
    addItem() {
        if (!this.selectedCategoryId) return;

        const cat = this.categories.find(c => c.id === this.selectedCategoryId);

        // Get values
        const name = document.getElementById('catItemName').value;
        const qty = parseFloat(document.getElementById('catItemQty').value);
        const bill = parseFloat(document.getElementById('catItemBill').value);
        const paid = document.getElementById('catItemPaid').value === "" ? 0 : parseFloat(document.getElementById('catItemPaid').value) || 0;
        const sellingPrice = parseFloat(document.getElementById('catItemPrice').value);
        const isPacked = document.getElementById('catItemPacked').checked; // Get Packed Flag

        // Validation
        if (!name || !qty || !bill) {
            showToast("Please enter Name, Quantity, and Total Bill", "error");
            return;
        }

        const costPerPiece = bill / qty;

        // Product ID logic: If editing, use existing, else create new
        let productId = this.editingProductId;
        if (!productId) {
            productId = `${this.selectedCategoryId}-${name.toLowerCase().replace(/\s+/g, '-')}`;
        }

        // 1. Update/Save Product Config & Register in Main Product List
        let productConfig = SettingsManager.getProductConfig(productId);

        if (!productConfig) {
            productConfig = {
                id: productId,
                name: name,
                category: cat.id,
                categoryName: cat.name,
                unit: 'piece',
                sellingPrice: sellingPrice || 0,
                costPrice: costPerPiece,
                isPacked: isPacked // Store packed flag
            };

            // Register in Settings
            this.registerNewProduct(productConfig);

            // CRITICAL FIX: Register in Main Storage Products List (for POS/Inventory visibility)
            let allProducts = StorageManager.getProducts();
            if (!allProducts.find(p => p.id === productId)) {
                allProducts.push(productConfig);
                StorageManager.saveData('dairy_products', allProducts);
                console.log(`✅ Registered new product ${name} in main database`);
            }

        } else {
            // Update prices if changed
            productConfig.name = name; // Allow renaming?
            productConfig.costPrice = costPerPiece;
            if (sellingPrice) productConfig.sellingPrice = sellingPrice;
            productConfig.isPacked = isPacked; // Update packed Status

            SettingsManager.updateProductConfig(productId, productConfig);

            // Also update in Main Product List
            let allProducts = StorageManager.getProducts();
            const idx = allProducts.findIndex(p => p.id === productId);
            if (idx >= 0) {
                allProducts[idx] = { ...allProducts[idx], ...productConfig };
                StorageManager.saveData('dairy_products', allProducts);
            }
        }

        // 2. Add as Purchase Record to Inventory
        this.addPurchaseValid(productId, name, cat.name, qty, bill, costPerPiece, paid);

        if (this.editingProductId) {
            showToast(`"${name}" updated!`, 'success');
        }

        this.clearInputRow();
        this.renderRecentItems();
        document.dispatchEvent(new CustomEvent('data-synced', { detail: { key: 'products' } }));
        document.dispatchEvent(new CustomEvent('data-synced', { detail: { key: 'inventory' } }));
    },

    // Helper to register new dynamic product
    registerNewProduct(config) {
        const settings = SettingsManager.getSettings();
        if (!settings.products[config.id]) {
            settings.products[config.id] = config;
            SettingsManager.saveSettings(settings);
        }
    },

    // Calc helpers
    calculateRow() {
        const qty = parseFloat(document.getElementById('catItemQty').value) || 0;
        const bill = parseFloat(document.getElementById('catItemBill').value) || 0;
        const selling = parseFloat(document.getElementById('catItemPrice').value) || 0;

        const costEl = document.getElementById('catItemCost');
        const marginEl = document.getElementById('catItemMargin');

        if (qty > 0 && bill > 0) {
            const cost = bill / qty;
            costEl.value = cost.toFixed(2);

            if (selling > 0) {
                const margin = ((selling - cost) / cost) * 100;
                marginEl.value = margin.toFixed(1) + '%';
                marginEl.style.color = margin > 0 ? 'green' : 'red';
            } else {
                marginEl.value = '0%';
            }
        } else {
            costEl.value = '0.00';
            marginEl.value = '0%';
        }
    },

    clearInputRow() {
        this.editingProductId = null;
        const addBtn = document.getElementById('catAddItemBtn');
        if (addBtn) addBtn.innerHTML = '📥 Add to Stock';

        document.getElementById('catItemName').value = '';
        document.getElementById('catItemQty').value = '';
        document.getElementById('catItemBill').value = '';
        document.getElementById('catItemPrice').value = '';
        document.getElementById('catItemCost').value = '0.00';
        document.getElementById('catItemMargin').value = '0%';
        if (document.getElementById('catItemPacked')) document.getElementById('catItemPacked').checked = false;
        document.getElementById('catItemName').focus();
    },

    renderRecentItems() {
        if (!this.selectedCategoryId) return;

        const container = document.getElementById('categoryRecentItems');
        if (!container) return;

        const currentDate = StorageManager.formatDate(); // Or use CalendarManager.currentDate if available globally
        const inventory = StorageManager.getInventoryByDate(currentDate);

        if (!inventory || !inventory.purchases) {
            container.innerHTML = '<p class="text-muted">No items added today.</p>';
            return;
        }

        // Filter purchases for items belonging to this category
        // We look for purchases where product ID starts with the category ID
        const categoryItems = inventory.purchases.filter(p =>
            p.product.startsWith(this.selectedCategoryId)
        ).reverse(); // Show newest first

        if (categoryItems.length === 0) {
            container.innerHTML = '<p class="text-muted">No items added today.</p>';
            return;
        }

        let html = `
            <table class="excel-table">
                <thead>
                    <tr>
                        <th>Time</th>
                        <th>Item</th>
                        <th>Qty</th>
                        <th>Cost</th>
                        <th>Action</th>
                    </tr>
                </thead>
                <tbody>
        `;

        categoryItems.forEach(item => {
            html += `
                <tr>
                    <td>${item.time}</td>
                    <td>${item.productName}</td>
                    <td>${item.quantity}</td>
                    <td>Rs. ${item.totalCost}</td>
                    <td>
                        <button class="btn-sm btn-secondary" onclick="CategoryManager.editItem('${item.product}')">Edit</button>
                        <button class="btn-sm btn-danger" onclick="CategoryManager.removeItemFully('${item.product}', '${item.id}')" title="Delete product permanentley from system">Delete</button>
                    </td>
                </tr>
            `;
        });

        html += '</tbody></table>';
        container.innerHTML = html;
    },

    // Edit existing item configuration
    editItem(productId) {
        const config = SettingsManager.getProductConfig(productId);
        if (!config) return;

        this.editingProductId = productId;

        document.getElementById('catItemName').value = config.name;
        document.getElementById('catItemPrice').value = config.sellingPrice || '';
        document.getElementById('catItemPacked').checked = !!config.isPacked;

        // Populate inputs for easy editing
        document.getElementById('catItemQty').value = ''; // They can add new stock or update price
        document.getElementById('catItemBill').value = '';

        const addBtn = document.getElementById('catAddItemBtn');
        if (addBtn) addBtn.innerHTML = '🔄 Update Details & Add';

        document.getElementById('catItemName').focus();
        showToast(`Editing ${config.name}...`, 'info');
    },

    setupEventListeners() {
        // Main Inventory Button to Open Modal
        const manageBtn = document.getElementById('manageCategoriesBtn');
        const modal = document.getElementById('categoryModal');
        const closeModal = document.getElementById('closeCategoryModal');

        if (manageBtn) {
            manageBtn.addEventListener('click', () => {
                this.loadCategories();
                this.renderCategories();
                modal.style.display = 'flex';
            });
        }

        if (closeModal) {
            closeModal.addEventListener('click', () => {
                if (this.hasUnsavedInput()) {
                    if (!confirm("You have unsaved text. Are you sure you want to close?")) return;
                }
                this.closeDetailViewForce();
                modal.style.display = 'none';
            });
        }

        // Close on outside click
        window.addEventListener('click', (e) => {
            if (e.target == modal) {
                if (this.hasUnsavedInput()) {
                    if (!confirm("You have unsaved text. Are you sure you want to close?")) return;
                }
                this.closeDetailViewForce();
                modal.style.display = 'none';
            }
        });

        // New Category Btn
        const newBtn = document.getElementById('addNewCategoryBtn');
        if (newBtn) newBtn.addEventListener('click', () => this.createNewCategory());

        // Close Detail
        const closeBtn = document.getElementById('closeCategoryDetailBtn');
        if (closeBtn) closeBtn.addEventListener('click', () => this.closeDetailView());

        const closeDetailCross = document.getElementById('closeCategoryDetailCross');
        if (closeDetailCross) closeDetailCross.addEventListener('click', () => this.closeDetailView());

        // Delete Category
        const deleteBtn = document.getElementById('deleteCategoryBtn');
        if (deleteBtn) deleteBtn.addEventListener('click', () => this.deleteCategory());

        // Add Item Btn
        const addBtn = document.getElementById('catAddItemBtn');
        if (addBtn) addBtn.addEventListener('click', () => this.addItem());

        // New Category Modal Listeners
        const newCatModal = document.getElementById('newCategoryModal');
        const closeNewCat = document.getElementById('closeNewCatModal');
        const newCatForm = document.getElementById('newCategoryForm');

        if (closeNewCat) closeNewCat.addEventListener('click', () => {
            if (newCatModal) newCatModal.style.display = 'none';
        });

        if (newCatForm) {
            newCatForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.saveNewCategory();
            });
        }

        // Inputs for auto-calc
        ['catItemQty', 'catItemBill', 'catItemPrice'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.addEventListener('input', () => this.calculateRow());
        });
    },

    // Quick Delete from the grid view
    deleteCategoryDirect(event, catId) {
        // Prevent opening the category when clicking delete
        if (event) event.stopPropagation();

        const cat = this.categories.find(c => c.id === catId);
        if (!cat) return;

        if (confirm(`Are you sure you want to delete the entire "${cat.name}" category?`)) {
            // Use existing deletion logic but for the specific ID
            const originalId = this.selectedCategoryId;
            this.selectedCategoryId = catId;
            this.deleteCategory(true); // Call internal delete

            // Restore previous selection if it wasn't the deleted one
            if (originalId !== catId) this.selectedCategoryId = originalId;
            else this.selectedCategoryId = null;
        }
    },

    // Delete current category
    deleteCategory(skipConfirm = false) {
        if (!this.selectedCategoryId) return;

        if (skipConfirm || confirm('Are you sure you want to delete this ENTIRE category? This will remove it from the list.')) {
            const catToDelete = this.categories.find(c => c.id === this.selectedCategoryId);

            // 1. Remove from categories array
            this.categories = this.categories.filter(c => c.id !== this.selectedCategoryId);
            this.saveCategories();

            // Store in ignored suggestions if it was a default suggestion
            if (catToDelete) {
                const nameLower = catToDelete.name.toLowerCase();
                const isDefault = this.defaultSuggestions.some(d => d.name.toLowerCase() === nameLower);
                if (isDefault && !this.ignoredSuggestions.includes(nameLower)) {
                    this.ignoredSuggestions.push(nameLower);
                    this.saveIgnoredSuggestions();
                }
            }

            // 2. Remove associated Products from database & Current Stock
            const products = StorageManager.getProducts();
            const filteredProducts = products.filter(p => !p.id.startsWith(this.selectedCategoryId) && p.category !== this.selectedCategoryId);

            if (products.length !== filteredProducts.length) {
                StorageManager.saveData('dairy_products', filteredProducts);
                console.log(`✅ Removed ${products.length - filteredProducts.length} ghost products from database.`);
            }

            const currentDate = StorageManager.formatDate();
            const inventory = StorageManager.getInventoryByDate(currentDate);
            if (inventory && inventory.purchases) {
                const originalLength = inventory.purchases.length;
                // Filter out items matching this category ID or category name
                inventory.purchases = inventory.purchases.filter(p => !p.product.startsWith(this.selectedCategoryId));

                if (inventory.purchases.length !== originalLength) {
                    StorageManager.saveInventoryForDate(currentDate, inventory);
                    InventoryManager.loadInventory(); // Refresh Inventory State
                }
            }

            showToast('Category deleted successfully.', 'success');

            // 3. UI Cleanup
            this.closeDetailViewForce();
            this.renderCategories();

            // 4. Force System-Wide Refresh
            if (typeof EnhancedInventoryManager !== 'undefined') {
                EnhancedInventoryManager.populateEnhancedDropdown();
            }
            if (typeof POSManager !== 'undefined') {
                POSManager.renderProducts();
            }
            if (typeof InventoryManager !== 'undefined') {
                InventoryManager.renderCurrentStock();
            }
        }
    }
};
