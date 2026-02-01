// ===== Point of Sale Module =====

const POSManager = {
    cart: [],
    currentDate: null,
    currentCategoryView: null, // null = root, or categoryId
    selectedProduct: null, // For modal

    // Initialize POS tab
    initialize() {
        this.setupEventListeners();
        this.setupImageUploadListener(); // Add this
    },

    // Load POS for current date
    loadPOS() {
        try {
            this.currentDate = CalendarManager.currentDate;
            this.cart = [];
            this.currentCategoryView = null; // Reset to root

            // Display current cashier
            const user = AuthManager.getCurrentUser();
            if (user && document.getElementById('posCashierName')) {
                document.getElementById('posCashierName').textContent = user.name;
            }

            // Render categories
            this.renderCategoryFilters();

            // Render products
            this.renderProducts();

            // Render cart
            this.renderCart();

            // Load today's transactions
            this.loadTransactions();

            // Re-bind payment switch logic
            this.setupPaymentTypeListeners();
        } catch (error) {
            console.error('Error loading POS:', error);
            showToast('Error loading POS system: ' + error.message, 'error');
        }
    },

    renderCategoryFilters() {
        const container = document.getElementById('posCategoryFilters');
        if (!container) return;

        const categories = StorageManager.getData('dairy_custom_categories') || [];
        const allProducts = StorageManager.getProducts();
        const hasQuickItems = allProducts.some(p => p.category === 'pos-only');

        let html = `
            <div class="category-pill ${!this.currentCategoryView ? 'active' : ''}" 
                 onclick="POSManager.selectCategory(null)">All Items</div>
            <div class="category-pill ${this.currentCategoryView === 'core' ? 'active' : ''}" 
                 onclick="POSManager.selectCategory('core')">🥛 Fresh Dairy</div>
        `;

        if (hasQuickItems) {
            html += `
                <div class="category-pill ${this.currentCategoryView === 'pos-only' ? 'active' : ''}" 
                     onclick="POSManager.selectCategory('pos-only')">✨ Quick Items</div>
            `;
        }

        categories.forEach(cat => {
            html += `
                <div class="category-pill ${this.currentCategoryView === cat.id ? 'active' : ''}" 
                     onclick="POSManager.selectCategory('${cat.id}')">
                    ${cat.icon || '📦'} ${cat.name}
                </div>
            `;
        });

        container.innerHTML = html;
    },

    selectCategory(catId) {
        this.currentCategoryView = catId;
        this.renderCategoryFilters();
        this.renderProducts();
    },

    filterProducts() {
        this.renderProducts();
    },

    // Render product grid
    renderProducts() {
        const grid = document.getElementById('productGrid');
        if (!grid) return;
        grid.innerHTML = '';

        const search = document.getElementById('posProductSearch')?.value.toLowerCase() || '';
        const allProducts = StorageManager.getProducts();
        const currentStock = InventoryManager.calculateCurrentStock(this.currentDate);

        let filtered = allProducts.filter(p => {
            // Search Filter
            const matchesSearch = p.name.toLowerCase().includes(search) || p.id.toLowerCase().includes(search);
            if (!matchesSearch) return false;

            // Category Filter
            if (this.currentCategoryView === 'core') {
                return !p.id.startsWith('cat-') && (!p.category || p.category === 'core' || p.category === 'dairy');
            } else if (this.currentCategoryView) {
                const prefix = this.currentCategoryView + '-';
                return p.id.startsWith(prefix) || p.category === this.currentCategoryView;
            }

            return true; // "All Items"
        });

        if (filtered.length === 0) {
            grid.innerHTML = `<div style="grid-column:1/-1; text-align:center; padding:50px; color:#64748b;">
                <div style="font-size:3rem; margin-bottom:10px;">🔍</div>
                <h3>No products found</h3>
                <p>Try a different search or category</p>
            </div>`;
            return;
        }

        let html = filtered.map(p => {
            const stock = currentStock[p.id] || 0;
            return this.createProductCardHtml(p, stock);
        }).join('');

        grid.innerHTML = html;
    },

    createProductCardHtml(product, stock) {
        let displayUnit = product.unit || 'Unit';
        if (product.id === 'milk') displayUnit = 'KG';
        if (product.id === 'eggs') displayUnit = 'Pcs';

        // Quick POS Items (pos-only category) are ALWAYS available - no stock needed
        const isQuickItem = product.category === 'pos-only' || product.id.startsWith('pos-');
        let isOutOfStock = isQuickItem ? false : (stock <= 0.05);

        // Image Handling
        let iconContent;
        let prodConfig = null;
        if (typeof SettingsManager !== 'undefined') prodConfig = SettingsManager.getProductConfig(product.id);
        const img = (prodConfig && prodConfig.image) ? prodConfig.image : product.image;

        if (img) {
            iconContent = `<img src="${img}" style="width:100%; height:100%; object-fit:contain; border-radius:12px;">`;
        } else {
            iconContent = `<div class="icon">${this.getProductIcon(product.id)}</div>`;
        }

        return `
            <div class="product-card-modern ${isOutOfStock ? 'out-of-stock' : ''}" 
                 data-product="${product.id}"
                 ${isOutOfStock ? '' : `onclick="POSManager.openProductModal('${product.id}')"`}>
                <div class="card-image-area" style="width:80px; height:80px; margin-bottom:10px;">
                    ${iconContent}
                </div>
                <div class="name">${product.name}</div>
                <div class="price">Rs. ${product.sellingPrice}</div>
                <div class="stock-tag">${isQuickItem ? '✨ Always Available' : `Stock: ${stock.toFixed(1)} ${displayUnit}`}</div>
                ${isOutOfStock ? '<div class="out-of-stock-badge">Out of Stock</div>' : ''}
            </div>
        `;
    },

    setupPaymentTypeListeners() {
        const radios = document.querySelectorAll('input[name="paymentType"]');
        const custSec = document.getElementById('customerSelectSection');
        const cashSec = document.getElementById('cashHandlingSection');

        radios.forEach(r => {
            r.addEventListener('change', () => {
                const isCredit = r.value === 'credit';
                const isBank = r.value === 'bank';
                const isCash = r.value === 'cash';

                if (custSec) custSec.style.display = isCredit ? 'block' : 'none';
                if (cashSec) cashSec.style.display = isCash ? 'block' : 'none';

                if (isCredit) {
                    this.loadCustomersDropdown();
                } else {
                    const debtInfo = document.getElementById('customerReceivableInfo');
                    if (debtInfo) debtInfo.style.display = 'none';
                }

                if (isBank || isCredit) {
                    document.getElementById('posCashReceived').value = '';
                    this.updateChangeCalculation();
                }
            });
        });

        // Customer change listener
        const custSelect = document.getElementById('customerSelect');
        if (custSelect) {
            custSelect.addEventListener('change', () => {
                const custId = custSelect.value;
                this.updateCustomerDebtDisplay(custId);
            });
        }
    },

    updateCustomerDebtDisplay(custId) {
        const info = document.getElementById('customerReceivableInfo');
        const debtVal = document.getElementById('currentCustomerDebt');
        if (!info || !debtVal) return;

        if (!custId) {
            info.style.display = 'none';
            return;
        }

        const customer = StorageManager.getCustomerById(custId);
        if (customer) {
            const balance = customer.balance || 0;
            debtVal.textContent = `Rs. ${balance.toLocaleString()}`;
            info.style.display = 'block';

            // Highlight if high debt
            info.style.background = balance > 5000 ? '#fef2f2' : '#eff6ff';
            info.style.color = balance > 5000 ? '#991b1b' : '#1e40af';
        } else {
            info.style.display = 'none';
        }
    },

    navigateCategory(catId) {
        this.currentCategoryView = catId;
        this.renderProducts();
    },

    // Get product icon emoji
    getProductIcon(productId) {
        const icons = {
            'milk': '🥛',
            'yogurt': '🥣',
            'eggs': '🥚'
        };
        // Specific checks for known types
        if (productId.includes('rusk')) return '🍞';
        if (productId.includes('cake')) return '🍰';
        if (productId.includes('biscuit')) return '🍪';
        if (productId.includes('juice')) return '🧃';
        if (productId.includes('butter')) return '🧈';
        if (productId.includes('cream')) return '🍶';

        return icons[productId] || '📦';
    },

    // New Helper for Category Icons (Folders)
    getCategoryIcon(catId) {
        if (catId.includes('breakfast')) return '🍞';
        if (catId.includes('juice')) return '🧃'; // Juice box
        if (catId.includes('butter')) return '🧈';
        if (catId.includes('cream')) return '🍶'; // Sake bottle looks like cream jar? Or 🥛
        if (catId.includes('biscuit')) return '🍪';
        return '📁'; // Default folder
    },

    // --- NEW MODAL LOGIC ---

    openProductModal(productId) {
        const product = StorageManager.getProductById(productId);
        if (!product) return;
        this.selectedProduct = product;

        // Populate Basic Info
        const title = document.getElementById('posModalTitle');
        const rateInput = document.getElementById('posRate');
        if (title) title.textContent = product.name;
        if (rateInput) rateInput.value = product.sellingPrice || 0;

        // Show Current Stock
        const stockDisplay = document.getElementById('posStockDisplay');
        if (stockDisplay) {
            const currentStock = InventoryManager.calculateCurrentStock(this.currentDate);
            const stock = currentStock[productId] || 0;
            let displayUnit = product.unit || 'Unit';
            if (product.id === 'milk') displayUnit = 'KG';
            if (product.id === 'eggs') displayUnit = 'Pcs';
            stockDisplay.textContent = `Stock: ${stock.toFixed(1)} ${displayUnit}`;
        }

        // Setup Units
        this.setupModalUnits(product);

        // Reset inputs
        this.resetModalInputs();

        // Image Review
        this.updateModalImagePreview();

        // Show Modal
        const modal = document.getElementById('posProductModal');
        if (modal) {
            modal.style.display = 'flex';
            modal.classList.add('active');
        }

        // Show/Hide Delete Button based on item type
        const deleteBtn = document.getElementById('posItemDeleteBtn');
        if (deleteBtn) {
            // Allow deleting any item except core dairy products (milk, yogurt, eggs)
            const coreIds = ['milk', 'yogurt', 'eggs'];
            const isDeletable = !coreIds.includes(product.id.toLowerCase());
            deleteBtn.style.display = isDeletable ? 'block' : 'none';
        }

        // Apply default rate based on initial unit (usually KG/Piece)
        this.updateRateForUnit();

        // Default to Qty mode
        this.switchInputMode('qty');
    },

    deleteProductFromPOS() {
        if (!this.selectedProduct) return;

        const productId = this.selectedProduct.id;
        const productName = this.selectedProduct.name;

        if (!confirm(`Are you sure you want to delete "${productName}" PERMANENTLY from the system?`)) return;

        // 1. Remove from database
        let products = StorageManager.getProducts();
        const originalLength = products.length;
        products = products.filter(p => p.id !== productId);

        if (products.length !== originalLength) {
            StorageManager.saveData('dairy_products', products);
            showToast(`"${productName}" removed permanently.`, 'success');
        }

        // 2. Sync and Refresh
        document.dispatchEvent(new CustomEvent('data-synced', { detail: { key: 'products' } }));

        // Close modal
        this.closeProductModal();

        // Refresh UI
        this.renderCategoryFilters();
        this.renderProducts();
    },

    closeProductModal() {
        const modal = document.getElementById('posProductModal');
        if (modal) {
            modal.style.display = 'none';
            modal.classList.remove('active');
        }
        this.selectedProduct = null;
    },

    updateModalImagePreview() {
        const preview = document.getElementById('posProductImagePreview');
        if (!preview) return;

        let prodConfig = null;
        if (typeof SettingsManager !== 'undefined') prodConfig = SettingsManager.getProductConfig(this.selectedProduct.id);
        const img = (prodConfig && prodConfig.image) ? prodConfig.image : this.selectedProduct.image;

        if (img) {
            preview.innerHTML = `<img src="${img}" style="width:100%; height:100%; object-fit:contain; border-radius:12px; border:none;">`;
        } else {
            preview.innerHTML = `<div style="font-size:3em; line-height:1; width:100%; height:100%; display:flex; align-items:center; justify-content:center; color:#3b82f6;">${this.getProductIcon(this.selectedProduct.id)}</div>`;
        }
    },

    setupImageUploadListener() {
        const input = document.getElementById('posProductImageInput');
        if (input) {
            input.addEventListener('change', (e) => this.handleProductImageUpload(e));
        }
    },

    async handleProductImageUpload(event) {
        if (!this.selectedProduct) return;
        const file = event.target.files[0];
        if (!file) return;

        showToast("Processing image...", "info");
        const imageData = await window.processImageFile(file);

        if (imageData) {
            // Update Settings
            const config = SettingsManager.getProductConfig(this.selectedProduct.id) || { id: this.selectedProduct.id };
            config.image = imageData;
            SettingsManager.updateProductConfig(this.selectedProduct.id, config);

            // Update Main List for fresh render
            let allProducts = StorageManager.getProducts();
            const idx = allProducts.findIndex(p => p.id === this.selectedProduct.id);
            if (idx >= 0) {
                allProducts[idx].image = imageData;
                StorageManager.saveData('dairy_products', allProducts);
            }

            this.updateModalImagePreview();
            this.renderProducts();
            showToast("Product photo updated!", "success");
        } else {
            showToast("Failed to process image", "error");
        }
    },

    setupModalUnits(product) {
        const container = document.getElementById('posUnitToggle');
        if (!container) return;
        container.innerHTML = '';

        let units = [];
        if (product.id === 'milk') {
            units = [
                { name: 'kg', label: 'KG', rate: 1 },
                { name: 'mann', label: 'Mann (40kg)', rate: 40 }
            ];
        } else if (product.id === 'yogurt') {
            units = [
                { name: 'kg', label: 'KG', rate: 1 },
                { name: 'kundayy', label: 'Kundayy (5kg)', rate: 5 }
            ];
        } else if (product.id === 'eggs') {
            units = [
                { name: 'piece', label: 'Piece', rate: 1 },
                { name: 'crate', label: 'Crate (30)', rate: 30 }
            ];
        } else {
            units = [{ name: 'unit', label: product.unit || 'Unit', rate: 1 }];
        }

        units.forEach((u, index) => {
            const isChecked = index === 0 ? 'checked' : '';
            const html = `
                <div class="unit-toggle" style="display:inline-block;">
                    <input type="radio" id="unit_${u.name}" name="posUnit" value="${u.rate}" data-label="${u.label}" ${isChecked}>
                    <label for="unit_${u.name}" class="unit-toggle-btn">${u.label}</label>
                </div>
            `;
            container.insertAdjacentHTML('beforeend', html);
        });

        // Re-bind change events for calculations and rate updates
        container.querySelectorAll('input').forEach(radio => {
            radio.addEventListener('change', () => {
                const ratioInput = document.getElementById('posUnitRatio');
                const ratioContainer = document.getElementById('posRatioContainer');
                const ratioLabel = document.getElementById('posRatioLabel');
                const unitRatio = parseFloat(radio.value);
                const unitName = radio.id.replace('unit_', '');

                if (unitName !== 'kg' && unitName !== 'piece' && unitName !== 'unit') {
                    if (ratioContainer) ratioContainer.style.display = 'flex';
                    if (ratioInput) ratioInput.value = unitRatio;
                    if (ratioLabel) {
                        const baseUnit = product.id === 'eggs' ? 'pcs' : 'kg';
                        ratioLabel.textContent = `${baseUnit} per ${unitName}`;
                    }
                } else {
                    if (ratioContainer) ratioContainer.style.display = 'none';
                    if (ratioInput) ratioInput.value = '1';
                }

                this.updateRateForUnit();
                this.updateModalCalculations('unit');
            });
        });

        const ratioInput = document.getElementById('posUnitRatio');
        if (ratioInput) {
            ratioInput.addEventListener('input', () => this.updateModalCalculations('unit'));
        }
    },

    // Helper to set default rate when unit changes
    updateRateForUnit() {
        const product = this.selectedProduct;
        if (!product) return;

        const unitRadio = document.querySelector('input[name="posUnit"]:checked');
        if (!unitRadio) return;

        const unitName = unitRadio.id.replace('unit_', '');
        const rateInput = document.getElementById('posRate');
        if (!rateInput) return;

        // Default logic for rates
        let baseRate = product.sellingPrice || 0;

        if (product.id === 'milk') {
            if (unitName === 'mann') {
                // If user has a specific Mann price in data, use it; else KG * 40
                rateInput.value = (product.mannPrice || baseRate * 40);
            } else {
                rateInput.value = baseRate;
            }
        } else if (product.id === 'yogurt') {
            if (unitName === 'kundayy') {
                rateInput.value = (product.kundayyPrice || baseRate * 5);
            } else {
                rateInput.value = baseRate;
            }
        } else if (product.id === 'eggs') {
            if (unitName === 'crate') {
                rateInput.value = (product.cratePrice || baseRate * 30);
            } else {
                rateInput.value = baseRate;
            }
        } else {
            rateInput.value = baseRate;
        }
    },

    resetModalInputs() {
        document.getElementById('posModalQty').value = '1';
        document.getElementById('posModalAmount').value = '';
        document.getElementById('posModalTotal').textContent = '0';

        // Reset Tabs
        document.getElementById('modeQty').click();
    },

    switchInputMode(mode) {
        const qtyGroup = document.getElementById('groupQty');
        const amtGroup = document.getElementById('groupAmount');
        const qtyBtn = document.getElementById('modeQty');
        const amtBtn = document.getElementById('modeAmount');

        if (mode === 'qty') {
            qtyGroup.style.display = 'block';
            amtGroup.style.display = 'none';
            qtyBtn.classList.add('active');
            amtBtn.classList.remove('active');
            document.getElementById('posModalQty').focus();
        } else {
            qtyGroup.style.display = 'none';
            amtGroup.style.display = 'block';
            qtyBtn.classList.remove('active');
            amtBtn.classList.add('active');
            document.getElementById('posModalAmount').focus();
        }
    },

    updateModalCalculations(source = 'qty') {
        const product = this.selectedProduct;
        if (!product) return;

        const rateInput = document.getElementById('posRate');
        const unitRadio = document.querySelector('input[name="posUnit"]:checked');
        const ratioInput = document.getElementById('posUnitRatio');
        if (!rateInput || !unitRadio) return;

        const rateUsed = parseFloat(rateInput.value) || 0;
        const unitRatio = ratioInput ? (parseFloat(ratioInput.value) || 1) : (parseFloat(unitRadio.value) || 1);

        const qtyInput = document.getElementById('posModalQty');
        const amtInput = document.getElementById('posModalAmount');
        const totalDisplay = document.getElementById('posModalTotal');

        if (source === 'qty' || source === 'unit' || source === 'rate') {
            const qty = parseFloat(qtyInput.value) || 0;
            const total = qty * rateUsed; // Rate is PER SELECTED UNIT
            totalDisplay.textContent = Math.round(total).toLocaleString();

            if (source !== 'amount') {
                amtInput.value = Math.round(total);
            }
        } else if (source === 'amount') {
            const total = parseFloat(amtInput.value) || 0;
            if (rateUsed > 0) {
                const qty = total / rateUsed;
                qtyInput.value = qty.toFixed(2);
                totalDisplay.textContent = Math.round(total).toLocaleString();
            }
        }
    },

    addProductFromModal() {
        const product = this.selectedProduct;
        if (!product) return;

        const rateUsed = parseFloat(document.getElementById('posRate')?.value) || 0;
        const unitRadio = document.querySelector('input[name="posUnit"]:checked');
        const ratioInput = document.getElementById('posUnitRatio');
        const unitRatio = ratioInput ? (parseFloat(ratioInput.value) || 1) : (unitRadio ? parseFloat(unitRadio.value) : 1);
        const unitLabel = unitRadio ? unitRadio.getAttribute('data-label') : (product.unit || 'Unit');

        const qtyEntered = parseFloat(document.getElementById('posModalQty')?.value) || 0;

        if (qtyEntered <= 0) {
            showToast('Please enter a valid quantity', 'warning');
            return;
        }

        // Convert to Base Unit (for stock dedication)
        const totalBaseQty = qtyEntered * unitRatio;

        // Calculate Total Price
        const totalAmount = qtyEntered * rateUsed; // Rate is per the selected unit labels (KG, Mann, etc.)

        this.cart.push({
            product: product.id,
            productName: product.name,
            quantity: totalBaseQty, // Raw stock deduction (unitRatio * qtyEntered)
            displayQty: qtyEntered,
            displayUnit: unitLabel,
            rate: rateUsed,
            total: totalAmount
        });

        this.closeProductModal();
        this.renderCart();
        showToast(`Added ${product.name} to order`, 'success');
    },

    // --- POS-ONLY PRODUCT CREATION ---
    openPosOnlyModal() {
        document.getElementById('posOnlyName').value = '';
        document.getElementById('posOnlyPrice').value = '';
        const preview = document.getElementById('posOnlyImagePreview');
        if (preview) {
            preview.style.display = 'none';
            preview.src = '';
        }
        const fileInput = document.getElementById('posOnlyImage');
        if (fileInput) fileInput.value = '';

        document.getElementById('posOnlyProductModal').style.display = 'block';
    },

    setupImageUploadListener() {
        const fileInput = document.getElementById('posOnlyImage');
        const preview = document.getElementById('posOnlyImagePreview');
        if (fileInput && preview) {
            fileInput.addEventListener('change', async (e) => {
                const file = e.target.files[0];
                if (file) {
                    const imageData = await window.processImageFile(file);
                    preview.src = imageData;
                    preview.style.display = 'block';
                }
            });
        }
    },

    async savePosOnlyProduct() {
        const name = document.getElementById('posOnlyName').value.trim();
        const price = parseFloat(document.getElementById('posOnlyPrice').value) || 0;
        const fileInput = document.getElementById('posOnlyImage');

        if (!name) {
            showToast('Please enter an item name', 'warning');
            return;
        }

        let imageData = null;
        if (fileInput && fileInput.files[0]) {
            imageData = await window.processImageFile(fileInput.files[0]);
        }

        const products = StorageManager.getProducts();
        const newId = 'pos-' + Date.now();

        const newItem = {
            id: newId,
            name: name,
            unit: 'pc',
            category: 'pos-only',
            costPrice: 0, // EXPLICITLY 0 COST
            sellingPrice: price,
            image: imageData,
            icon: '📦'
        };

        products.push(newItem);
        StorageManager.saveData('dairy_products', products);

        // Sync and Close
        document.dispatchEvent(new CustomEvent('data-synced', { detail: { key: 'products' } }));
        document.getElementById('posOnlyProductModal').style.display = 'none';

        showToast(`Created ${name} for POS sale.`, 'success');

        // Refresh grid and filters
        this.renderCategoryFilters();
        this.renderProducts();
    },

    // --- CARTS & TRANSACTIONS ---

    // Remove from cart
    removeFromCart(index) {
        this.cart.splice(index, 1);
        this.renderCart();
    },

    // Update cart quantity (Simple +/- for base items, might disable for complex derived items)
    updateCartQuantity(index, change) {
        const item = this.cart[index];
        // If it's a derived unit item (e.g. Mann), simple +/- 1 might be weird.
        // Let's stick to simple logic: +/- 1 of the DISPLAY Unit

        let newDisplayQty = item.displayQty + change;
        if (newDisplayQty <= 0) {
            this.removeFromCart(index);
            return;
        }

        item.displayQty = newDisplayQty;

        // Recalculate base qty
        // We need to know the rate... we didn't store the rate explicitly, but we can infer or store it.
        // Let's assume standard logic or just re-open modal? 
        // For simplicity: Update total purely based on ratio
        const singleUnitCost = item.total / (item.displayQty - change); // reverse eng old
        item.total = singleUnitCost * newDisplayQty;
        item.quantity = (item.quantity / (item.displayQty - change)) * newDisplayQty;

        this.renderCart();
    },

    // Render cart
    renderCart() {
        const container = document.getElementById('saleCart');
        if (!container) return;
        container.innerHTML = '';

        if (this.cart.length === 0) {
            container.innerHTML = `
                <div class="empty-cart-message" style="text-align:center; padding:40px 20px; color:#94a3b8;">
                    <div style="font-size:3rem; margin-bottom:10px;">🛒</div>
                    <p>Your cart is empty</p>
                    <p style="font-size:0.8rem;">Select products to start selling</p>
                </div>`;
            const cartTotal = document.getElementById('cartTotal');
            if (cartTotal) cartTotal.textContent = '0';
            return;
        }

        this.cart.forEach((item, index) => {
            const div = document.createElement('div');
            div.className = 'cart-item-modern';
            div.innerHTML = `
                <div class="cart-item-info">
                    <div>${item.productName}</div>
                    <div>
                        ${item.displayQty} ${item.displayUnit} @ Rs. ${item.rate}
                    </div>
                </div>
                <div class="cart-item-actions">
                    <div>Rs. ${item.total.toFixed(0)}</div>
                    <button class="remove-btn" onclick="POSManager.removeFromCart(${index})">&times;</button>
                </div>
            `;
            container.appendChild(div);
        });

        // Update total
        const total = this.cart.reduce((sum, item) => sum + item.total, 0);
        const cartTotalDisplay = document.getElementById('cartTotal');
        if (cartTotalDisplay) cartTotalDisplay.textContent = Math.round(total).toLocaleString();

        this.updateChangeCalculation();
    },

    updateChangeCalculation() {
        const cashInput = document.getElementById('posCashReceived');
        const changeDisplay = document.getElementById('posChangeDue');
        const statusMsg = document.getElementById('posCashStatusMsg');
        const total = this.cart.reduce((sum, item) => sum + item.total, 0);

        if (!cashInput || !changeDisplay) return;

        const cashRec = parseFloat(cashInput.value) || 0;
        const change = cashRec - total;

        if (cashRec > 0) {
            if (change >= 0) {
                changeDisplay.textContent = `Rs. ${change.toFixed(0)}`;
                changeDisplay.style.color = '#48bb78'; // Green

                if (statusMsg) {
                    if (change > 0) {
                        statusMsg.textContent = "Customer is paying EXCESS CASH (Tip)";
                        statusMsg.style.color = "#2563eb";
                    } else {
                        statusMsg.textContent = "";
                    }
                }
            } else {
                changeDisplay.textContent = `Short: Rs. ${Math.abs(change).toFixed(0)}`;
                changeDisplay.style.color = '#f56565'; // Red

                if (statusMsg) {
                    statusMsg.textContent = "Customer is paying LESS CASH (Discount)";
                    statusMsg.style.color = "#e53e3e";
                }
            }
        } else {
            changeDisplay.textContent = `Rs. 0`;
            changeDisplay.style.color = '#718096';
            if (statusMsg) statusMsg.textContent = "";
        }
    },

    // Complete sale
    completeSale() {
        // Defensive check: Ensure we are selling on the correct local date
        const systemToday = StorageManager.formatDate();
        if (this.currentDate !== systemToday) {
            const confirmDate = confirm(`System date (${systemToday}) differs from POS date (${this.currentDate}). \n\nDo you want to refresh to today's date before selling?`);
            if (confirmDate) {
                CalendarManager.navigateToDate(systemToday);
                return;
            }
        }

        if (this.cart.length === 0) {
            showToast('Cart is empty', 'warning');
            return;
        }

        const paymentType = document.querySelector('input[name="paymentType"]:checked').value;
        const total = this.cart.reduce((sum, item) => sum + item.total, 0);

        let customerId = document.getElementById('customerSelect').value;
        let cashReceived = parseFloat(document.getElementById('posCashReceived').value) || 0;

        // Logic for "Daily Receivable" / Partial Payments / Discounts / Tips
        let unpaidAmount = 0;
        let discountAmount = 0;
        let tipAmount = 0;

        if (paymentType === 'cash') {
            if (cashReceived <= 0) {
                showToast('Please ENTER THE AMOUNT received', 'error');
                document.getElementById('posCashReceived').focus();
                return;
            }

            if (cashReceived < total) {
                if (customerId) {
                    // PARTIAL PAYMENT -> Becomes a receivable for customer
                    unpaidAmount = total - cashReceived;
                } else {
                    // WALK-IN -> Ask for Sales Discount
                    const diff = total - cashReceived;
                    const confirmDiscount = confirm(`Customer is paying Rs. ${cashReceived} instead of Rs. ${total}.\n\nApply Rs. ${diff} as "SALES DISCOUNT"?`);
                    if (!confirmDiscount) return;

                    discountAmount = diff;
                }
            } else if (cashReceived > total) {
                // OVER-PAYMENT -> Tip
                tipAmount = cashReceived - total;
                showToast(`Rs. ${tipAmount} recorded as Sales Tip ✨`, 'info');
            }
        } else if (paymentType === 'bank') {
            cashReceived = total;
            unpaidAmount = 0;
        } else {
            // FULL CREDIT
            unpaidAmount = total;
            cashReceived = 0;
            if (!customerId) {
                showToast('Please select a customer for credit sale', 'error');
                return;
            }
        }

        // Validate stock
        const currentStock = InventoryManager.calculateCurrentStock(this.currentDate);
        const stockNeeded = {};
        this.cart.forEach(item => {
            stockNeeded[item.product] = (stockNeeded[item.product] || 0) + item.quantity;
        });

        for (const [prodId, qty] of Object.entries(stockNeeded)) {
            // SKIP stock check for quick items (pos-only)
            if (prodId.startsWith('pos-') || prodId === 'cat-') continue;

            const product = StorageManager.getProducts().find(p => p.id === prodId);
            const isPosOnly = product && (product.category === 'pos-only' || product.id.startsWith('pos-'));

            if (isPosOnly) continue;

            if ((currentStock[prodId] || 0) < qty) {
                showToast(`Insufficient stock for ${prodId}`, 'error');
                return;
            }
        }

        // Create transaction
        const user = AuthManager.getCurrentUser();
        const sale = {
            id: StorageManager.generateId('TXN'),
            receiptNumber: this.generateReceiptNumber(),
            date: this.currentDate,
            time: StorageManager.formatTime(),
            items: [...this.cart],
            totalAmount: total,
            paidAmount: cashReceived,
            unpaidAmount: unpaidAmount,
            discountAmount: discountAmount,
            tipAmount: tipAmount,
            paymentType: paymentType,
            customerId: customerId,
            cashier: user.name,
            cashierId: user.id
        };

        StorageManager.saveSale(sale);

        // Update Customer Ledger / Balance
        if (unpaidAmount > 0 && customerId) {
            StorageManager.updateCustomerBalance(customerId, unpaidAmount);
        }

        this.showReceipt(sale);
        this.cart = [];

        // Reset Inputs
        const cashInput = document.getElementById('posCashReceived');
        if (cashInput) cashInput.value = '';
        this.updateChangeCalculation();

        this.renderCart();
        this.renderProducts(); // Refresh stock
        this.loadTransactions();

        if (unpaidAmount > 0) {
            showToast(`Sale recorded. Rs. ${unpaidAmount} added to customer receivable.`, 'info');
        } else {
            showToast('Sale completed successfully!', 'success');
        }
    },

    generateReceiptNumber() {
        const date = new Date();
        const dateStr = date.getFullYear().toString() +
            (date.getMonth() + 1).toString().padStart(2, '0') +
            date.getDate().toString().padStart(2, '0');
        const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
        return `REC-${dateStr}-${random}`;
    },

    showReceipt(sale) {
        const customer = sale.customerId ? StorageManager.getCustomerById(sale.customerId) : null;
        const shopName = SettingsManager.getShopName();

        let html = `
            <div class="receipt-modern">
                <div class="receipt-header">
                    <h2>${shopName}</h2>
                    <p style="margin:5px 0; font-size:0.8rem;">Fresh Products Daily</p>
                    <p style="margin:0; font-size:0.75rem;">Receipt: ${sale.receiptNumber}</p>
                </div>

                <div class="receipt-info">
                    <span>Date: ${sale.date}</span>
                    <span>Time: ${sale.time}</span>
                </div>

                <div style="font-size:0.8rem; margin-bottom:10px;">
                    <div>Cashier: ${sale.cashier}</div>
                    ${customer ? `<div style="font-weight:700;">Customer: ${customer.name}</div>` : ''}
                </div>

                <table class="receipt-table">
                    <thead>
                        <tr>
                            <th>Item</th>
                            <th style="text-align:center;">Qty</th>
                            <th style="text-align:right;">Total</th>
                        </tr>
                    </thead>
                    <tbody>
        `;

        sale.items.forEach(item => {
            html += `
                <tr>
                    <td>${item.productName}</td>
                    <td style="text-align:center;">${item.displayQty} ${item.displayUnit}</td>
                    <td style="text-align:right;">Rs. ${item.total.toFixed(0)}</td>
                </tr>
            `;
        });

        html += `
                    </tbody>
                </table>

                <div class="receipt-totals">
                    <div class="total-row grand-total">
                        <span>GRAND TOTAL:</span>
                        <span>Rs. ${sale.totalAmount.toFixed(0)}</span>
                    </div>
                    <div class="total-row">
                        <span>Paid Amount:</span>
                        <span>Rs. ${sale.paidAmount?.toFixed(0) || 0}</span>
                    </div>
                    ${sale.discountAmount > 0 ? `
                    <div class="total-row" style="color:#dc2626; font-weight:700;">
                        <span>Discount:</span>
                        <span>- Rs. ${sale.discountAmount.toFixed(0)}</span>
                    </div>` : ''}
                    ${sale.tipAmount > 0 ? `
                    <div class="total-row" style="color:#2563eb; font-weight:700;">
                        <span>Tip:</span>
                        <span>+ Rs. ${sale.tipAmount.toFixed(0)}</span>
                    </div>` : ''}
                    <div class="total-row" style="color:${sale.unpaidAmount > 0 ? '#000' : '#888'}; font-weight:${sale.unpaidAmount > 0 ? '700' : '400'};">
                        <span>Due Amount:</span>
                        <span>Rs. ${sale.unpaidAmount?.toFixed(0) || 0}</span>
                    </div>
                </div>

                <div class="receipt-footer" style="padding-bottom:15px;">
                    <p>Method: ${sale.paymentType.toUpperCase()}</p>
                    <p style="font-weight:800; font-size:1rem; margin-top:10px;">THANK YOU FOR YOUR VISIT!</p>
                </div>
            </div>
        `;

        const container = document.getElementById('receiptContent');
        if (container) {
            container.innerHTML = html;
            const modal = document.getElementById('receiptModal');
            if (modal) {
                modal.style.display = 'flex';
                modal.classList.add('active');
            }
        }
    },

    // Load today's transactions
    loadTransactions() {
        const container = document.getElementById('todayTransactions');
        if (!container) return;

        const sales = StorageManager.getSalesByDate(this.currentDate);
        if (sales.length === 0) {
            container.innerHTML = `
                <div style="text-align:center; padding:30px; color:#64748b; background:#f8fafc; border-radius:12px;">
                    <p>No transactions recorded for today.</p>
                </div>`;
            return;
        }

        let html = `
            <table class="modern-table" style="width:100%; border-collapse:collapse; font-size:0.85rem;">
                <thead style="background:#f8fafc; border-bottom:2px solid #e2e8f0;">
                    <tr>
                        <th style="padding:12px; text-align:left;">ID / Time</th>
                        <th style="padding:12px; text-align:left;">Total</th>
                        <th style="padding:12px; text-align:left;">Paid</th>
                        <th style="padding:12px; text-align:left;">Unpaid</th>
                        <th style="padding:12px; text-align:left;">Status</th>
                        <th style="padding:12px; text-align:center;">Actions</th>
                    </tr>
                </thead>
                <tbody>
        `;

        sales.reverse().forEach(s => {
            const statusClass = s.unpaidAmount > 0 ? 'badge-warning' : 'badge-success';
            const statusText = s.unpaidAmount > 0 ? 'Partial' : 'Paid';

            html += `
                <tr style="border-bottom:1px solid #f1f5f9;">
                    <td style="padding:12px;">
                        <div style="font-weight:700; color:#1e293b;">${s.receiptNumber}</div>
                        <div style="font-size:0.75rem; color:#64748b;">${s.time}</div>
                    </td>
                    <td style="padding:12px; font-weight:700;">Rs. ${s.totalAmount?.toFixed(0)}</td>
                    <td style="padding:12px; color:#10b981;">Rs. ${s.paidAmount?.toFixed(0) || 0}</td>
                    <td style="padding:12px; color:${s.unpaidAmount > 0 ? '#ef4444' : '#64748b'}; font-weight:${s.unpaidAmount > 0 ? '700' : '400'};">
                        Rs. ${s.unpaidAmount?.toFixed(0) || 0}
                    </td>
                    <td style="padding:12px;"><span class="badge ${statusClass}">${statusText}</span></td>
                    <td style="padding:12px; text-align:center;">
                        <div style="display:flex; justify-content:center; gap:8px;">
                            <button class="btn-icon" onclick="POSManager.showReceiptById('${s.id}')" title="View Receipt">📄</button>
                            <button class="btn-icon" onclick="POSManager.deleteSale('${s.id}')" title="Delete Sale" style="color:#ef4444;">🗑️</button>
                        </div>
                    </td>
                </tr>
            `;
        });

        html += '</tbody></table>';

        const totals = sales.reduce((acc, sale) => {
            acc.total += (sale.totalAmount || 0);
            acc.paid += (sale.paidAmount || 0);
            acc.unpaid += (sale.unpaidAmount || 0);
            return acc;
        }, { total: 0, paid: 0, unpaid: 0 });

        html += `
            <div style="margin-top:20px; padding:15px; background:#f1f5f9; border-radius:8px; display:flex; justify-content:space-between; font-weight:700;">
                <span style="color:#64748b;">TOTAL TODAY:</span>
                <div style="display:flex; gap:25px;">
                    <span title="Total Sales" style="color:#1e293b;">Sales: Rs. ${totals.total.toFixed(0)}</span>
                    <span title="Cash Collected" style="color:#10b981;">Rec: Rs. ${totals.paid.toFixed(0)}</span>
                    <span title="Pending" style="color:#ef4444;">Due: Rs. ${totals.unpaid.toFixed(0)}</span>
                </div>
            </div>
        `;

        container.innerHTML = html;
    },

    deleteSale(saleId) {
        const sale = StorageManager.getSaleById(saleId);
        if (!sale) {
            console.error("Sale not found for deletion:", saleId);
            return;
        }

        if (sale.locked) {
            showToast("This sale is from a LOCKED month and cannot be deleted.", "error");
            return;
        }

        if (!confirm('Are you sure you want to delete this sale? Stock will be restored and customer balance will be adjusted.')) return;

        // 1. Adjust Customer Balance if it was a credit/partial sale
        if (sale.unpaidAmount > 0 && sale.customerId) {
            StorageManager.updateCustomerBalance(sale.customerId, -sale.unpaidAmount);
        }

        // 2. Delete the record
        StorageManager.deleteSale(saleId);

        // 3. Refresh with defensive check
        setTimeout(() => {
            this.loadTransactions();
            this.renderProducts();

            // Also notify InvoiceManager if it exists
            if (typeof InvoiceManager !== 'undefined' && InvoiceManager.renderModule) {
                InvoiceManager.renderModule();
            }
        }, 50);

        showToast('Sale deleted and stock restored.', 'success');
        return true;
    },

    // --- SETUP ---

    setupEventListeners() {
        // Complete sale
        document.getElementById('completeSaleBtn').addEventListener('click', () => this.completeSale());
        document.getElementById('clearCartBtn').addEventListener('click', () => {
            this.cart = [];
            this.renderCart();
        });

        // Payment Type
        document.querySelectorAll('input[name="paymentType"]').forEach(radio => {
            radio.addEventListener('change', () => {
                const section = document.getElementById('customerSelectSection');
                const cashSection = document.getElementById('cashHandlingSection');

                section.style.display = radio.value === 'credit' ? 'block' : 'none';
                if (cashSection) cashSection.style.display = radio.value === 'cash' ? 'block' : 'none';

                if (radio.value === 'credit') this.loadCustomersDropdown();
            });
        });

        // Cash Input Calculation
        const cashIn = document.getElementById('posCashReceived');
        if (cashIn) {
            cashIn.addEventListener('input', () => this.updateChangeCalculation());
        }

        // Receipt
        document.getElementById('printReceiptBtn').addEventListener('click', () => window.print());
        const downloadReceiptBtn = document.getElementById('downloadReceiptBtn');
        if (downloadReceiptBtn) {
            downloadReceiptBtn.addEventListener('click', () => {
                const receiptId = document.querySelector('.receipt-info strong')?.innerText;
                if (receiptId) {
                    const sales = StorageManager.getData('dairy_sales') || [];
                    const sale = sales.find(s => s.id === receiptId || s.receiptNumber === receiptId);
                    if (sale && typeof PDFGenerator !== 'undefined') {
                        PDFGenerator.generateReceiptPDF(sale);
                    }
                }
            });
        }

        // Modal Events
        document.getElementById('closePosModal').addEventListener('click', () => {
            document.getElementById('posProductModal').style.display = 'none';
        });

        // Modal Mode Tabs
        const modeQty = document.getElementById('modeQty');
        const modeAmount = document.getElementById('modeAmount');
        const grpQty = document.getElementById('groupQty');
        const grpAmt = document.getElementById('groupAmount');
        const lblQty = document.getElementById('lblPosQty');

        modeQty.addEventListener('click', () => {
            modeQty.classList.add('active');
            modeAmount.classList.remove('active');
            modeQty.style.borderBottom = '2px solid #667eea';
            modeQty.style.color = 'black';
            modeAmount.style.borderBottom = 'none';
            modeAmount.style.color = '#888';

            grpQty.style.display = 'block';
            grpAmt.style.display = 'none';
            // Clear inputs to avoid confusion? No, keep them but re-focus
            document.getElementById('posModalQty').focus();
        });

        modeAmount.addEventListener('click', () => {
            modeAmount.classList.add('active');
            modeQty.classList.remove('active');
            modeAmount.style.borderBottom = '2px solid #667eea';
            modeAmount.style.color = 'black';
            modeQty.style.borderBottom = 'none';
            modeQty.style.color = '#888';

            grpQty.style.display = 'none';
            grpAmt.style.display = 'block';
            document.getElementById('posModalAmount').focus();
        });

        // Input Listeners
        // Input Listeners
        document.getElementById('posModalQty').addEventListener('input', () => this.updateModalCalculations('qty'));
        document.getElementById('posModalAmount').addEventListener('input', () => this.updateModalCalculations('amount'));

        document.getElementById('posAddToOrderBtn').addEventListener('click', () => this.addProductFromModal());

        // Receipt Close Button Logic
        const closeReceiptBtn = document.getElementById('closeReceiptBtn');
        const closeReceiptCross = document.getElementById('closeReceiptCross');
        const receiptModal = document.getElementById('receiptModal');

        if (closeReceiptBtn) {
            closeReceiptBtn.addEventListener('click', () => {
                receiptModal.style.display = 'none';
                receiptModal.classList.remove('active');
            });
        }
        if (closeReceiptCross) {
            closeReceiptCross.addEventListener('click', () => {
                receiptModal.style.display = 'none';
                receiptModal.classList.remove('active');
            });
        }
    },

    loadCustomersDropdown() {
        const customers = StorageManager.getCustomers();
        let html = '<option value="">Select Customer</option>';
        customers.forEach(c => {
            html += `<option value="${c.id}">${c.name} (${c.phone})</option>`;
        });
        document.getElementById('customerSelect').innerHTML = html;
    },

    showReceiptById(id) {
        const sales = StorageManager.getData('dairy_sales') || [];
        const sale = sales.find(s => s.id === id);
        if (sale) {
            this.showReceipt(sale);
        }
    }
};
