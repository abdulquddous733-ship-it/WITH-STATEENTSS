// ===== Inventory Management Module (Rebuilt) =====

const InventoryManager = {
    currentDate: null,
    selectedCategory: null,

    // Initialize module
    initialize() {
        this.setupSidebar();
        this.setupEventListeners();
        this.ensureDefaultProducts(); // Ensure core products exist

        // Listen for global date changes
        document.addEventListener('date-changed', () => {
            this.loadInventory();
        });

        // Listen for general data syncs
        document.addEventListener('data-synced', (e) => {
            if (e.detail.key === 'inventory' || e.detail.key === 'products' || e.detail.key === 'sales') {
                const activeModule = document.querySelector('#inventoryTab .sidebar-item.active')?.dataset.module || 'dashboard';
                this.renderModule(activeModule);
            }
        });
    },

    ensureDefaultProducts() {
        const products = StorageManager.getProducts();
        const defaults = [
            { id: 'milk', name: 'Fresh Milk', unit: 'KG', category: 'core', costPrice: 0, sellingPrice: 0 },
            { id: 'yogurt', name: 'Yogurt', unit: 'KG', category: 'core', costPrice: 0, sellingPrice: 0 },
            { id: 'eggs', name: 'Eggs', unit: 'Piece', category: 'core', costPrice: 0, sellingPrice: 0 }
        ];

        let changed = false;
        defaults.forEach(def => {
            if (!products.some(p => p.id === def.id)) {
                products.push(def);
                changed = true;
            }
        });

        if (changed) {
            StorageManager.saveData('dairy_products', products);
            console.log('Default products ensured');
        }
    },

    deleteProduct(id) {
        if (!confirm('Are you sure you want to PERMANENTLY remove this product from the system?')) return;

        let products = StorageManager.getProducts();
        products = products.filter(p => p.id !== id);
        StorageManager.saveData('dairy_products', products);

        showToast('Product removed permanently', 'success');

        // Refresh Rate Sheet
        this.renderRateSheetModule();

        // Sync POS if open
        if (typeof POSManager !== 'undefined') {
            POSManager.renderProducts();
            POSManager.renderCategoryFilters();
        }
    },

    setupSidebar() {
        const sidebarItems = document.querySelectorAll('#inventoryTab .sidebar-item');
        sidebarItems.forEach(item => {
            item.addEventListener('click', () => {
                sidebarItems.forEach(i => i.classList.remove('active'));
                item.classList.add('active');
                this.renderModule(item.dataset.module);
            });
        });
    },

    setupEventListeners() {
        // Modal toggles and form submissions for Inventory
        const prodForm = document.getElementById('invProdForm');
        if (prodForm) {
            prodForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.saveProduct();
            });
        }

        const stockForm = document.getElementById('stockEntryForm');
        if (stockForm) {
            stockForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.saveStockEntry();
            });

            // Auto-calc total bill in stock entry
            const qtyIn = document.getElementById('stockEntryQty');
            const rateIn = document.getElementById('stockEntryRate');
            const totalOut = document.getElementById('stockEntryTotal');

            const calcTotal = () => {
                const total = (parseFloat(qtyIn.value) || 0) * (parseFloat(rateIn.value) || 0);
                totalOut.value = total.toFixed(2);
            };

            qtyIn?.addEventListener('input', calcTotal);
            rateIn?.addEventListener('input', calcTotal);
        }

        // Close modals on X click
        document.querySelectorAll('#inventoryTab .modal-close, #inventoryTab .close-modal').forEach(btn => {
            btn.addEventListener('click', (e) => {
                e.target.closest('.modal').style.display = 'none';
            });
        });
    },

    loadInventory() {
        this.currentDate = CalendarManager.currentDate;
        // Update Title Date
        const dateSpan = document.getElementById('openingStockDate');
        if (dateSpan) dateSpan.textContent = this.currentDate;

        // Default to Dashboard
        this.renderModule('dashboard');
    },

    renderModule(moduleName) {
        const contentArea = document.getElementById('inventoryModuleContent');
        const titleArea = document.getElementById('inventoryModuleTitle');
        if (!contentArea || !titleArea) return;

        this.currentDate = CalendarManager.currentDate;
        const inventory = StorageManager.getInventoryByDate(this.currentDate) ||
            StorageManager.createInventoryForDate(this.currentDate);

        switch (moduleName) {
            case 'dashboard':
                titleArea.textContent = '📊 Total Stock Available';
                this.renderDashboard();
                break;
            case 'opening-inventory':
                titleArea.textContent = '📦 Opening Inventory';
                this.renderOpeningInventory(inventory);
                break;
            case 'purchases':
                titleArea.textContent = '🚚 Purchases (Stock IN)';
                this.renderPurchasesModule(inventory);
                break;
            case 'closing-stock':
                titleArea.textContent = '📋 Closing Stock';
                this.renderClosingStockModule(inventory);
                break;
            case 'rate-sheet':
                titleArea.textContent = '📈 Product Rate Sheet';
                this.renderRateSheetModule();
                break;
            case 'analytics':
                titleArea.textContent = '📉 Inventory Analytics';
                this.renderAnalytics();
                break;
        }
    },

    switchToPurchasesAndForm(type) {
        // Find purchases sidebar item and click it
        const purchaseBtn = document.querySelector('#inventoryTab .sidebar-item[data-module="purchases"]');
        if (purchaseBtn) {
            purchaseBtn.click();
            // Wait for render then show form
            setTimeout(() => {
                const select = document.getElementById('purchaseProductSelection');
                if (select) {
                    select.value = type;
                    this.showPurchaseForm(type);
                }
            }, 50);
        }
    },

    // 1. DASHBOARD MODULE - High-Fidelity Overview
    renderDashboard() {
        const content = document.getElementById('inventoryModuleContent');
        this.currentDate = CalendarManager.currentDate;

        const products = StorageManager.getProducts();
        const customCategories = StorageManager.getData('dairy_custom_categories') || [];
        const stock = this.calculateFullStockState(this.currentDate);

        const isWithOpening = (this.valuationMode !== 'period');

        // 1. Build Category Filter Chips & Valuation Toggle
        let filterHtml = `
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:25px; flex-wrap:wrap; gap:15px;">
                <div class="category-filter-bar" style="margin-bottom:0; flex:1;">
                    <div class="filter-chip ${!this.selectedCategory ? 'active' : ''}" onclick="InventoryManager.filterDashboard(null)">All Products</div>
                    <div class="filter-chip ${this.selectedCategory === 'core' ? 'active' : ''}" onclick="InventoryManager.filterDashboard('core')">Core Items</div>
                    ${customCategories.map(cat => `<div class="filter-chip ${this.selectedCategory === cat.id ? 'active' : ''}" onclick="InventoryManager.filterDashboard('${cat.id}')">${cat.name}</div>`).join('')}
                </div>
                
                <div class="valuation-toggle" style="margin-left:auto;">
                    <label class="toggle-btn ${this.valuationMode === 'with-opening' ? 'active' : ''}">
                        <input type="radio" name="valMode" value="with-opening" ${this.valuationMode === 'with-opening' ? 'checked' : ''} onchange="InventoryManager.updateValuationMode(this.value)"> 
                        With Opening
                    </label>
                    <label class="toggle-btn ${this.valuationMode === 'period' ? 'active' : ''}">
                        <input type="radio" name="valMode" value="period" ${this.valuationMode === 'period' ? 'checked' : ''} onchange="InventoryManager.updateValuationMode(this.value)"> 
                        Without Opening
                    </label>
                </div>
            </div>
        `;

        // 2. Metrics (EXCLUDE ZERO-COST ITEMS FROM VALUATION)
        let totalCostWorth = 0;
        let totalSaleWorth = 0;
        let totalProfitWorth = 0;

        products.forEach(p => {
            // EXCLUSION: If product has 0 cost, it shouldn't come in inventory totals
            if (!p.costPrice || p.costPrice <= 0) return;

            const s = stock[p.id] || {};
            if (this.valuationMode === 'period') {
                totalCostWorth += s.purchaseCostWorth || 0;
                totalSaleWorth += s.purchaseSaleWorth || 0;
                totalProfitWorth += s.purchaseProfit || 0;
            } else {
                totalCostWorth += s.costWorth || 0;
                totalSaleWorth += s.saleWorth || 0;
                totalProfitWorth += s.saleWorth - s.costWorth;
            }
        });

        const profitMargin = totalSaleWorth > 0 ? (totalProfitWorth / totalSaleWorth * 100) : 0;

        // 3. Metric Cards
        let metricsHtml = `
            <div class="metric-cards-grid">
                <div class="metric-card-modern" style="border-left: 4px solid #10b981;">
                    <div class="label">${isWithOpening ? 'Total Portfolio (Sale)' : 'Today\'s Sales Value'}</div>
                    <div class="value">Rs. ${Math.round(totalSaleWorth).toLocaleString()}</div>
                    <div class="trend" style="color:#10b981;">Potential revenue ${isWithOpening ? 'inventory' : 'activity'}</div>
                </div>
                <div class="metric-card-modern">
                    <div class="label">${isWithOpening ? 'Total Stock (Cost)' : 'Today\'s Investment'}</div>
                    <div class="value">Rs. ${Math.round(totalCostWorth).toLocaleString()}</div>
                    <div class="trend">Money invested in stock</div>
                </div>
                <div class="metric-card-modern" style="border-left: 4px solid #8b5cf6;">
                    <div class="label">Projected Profit</div>
                    <div class="value">Rs. ${Math.round(totalProfitWorth).toLocaleString()}</div>
                    <div class="trend" style="color:#8b5cf6;">Est. Margin: ${profitMargin.toFixed(1)}%</div>
                </div>
            </div>
        `;

        // 4. Products Table or Consolidated View
        let mainViewHtml = '';
        if (this.selectedCategory) {
            // Show the specific category card at the top when filtered
            const activeCat = this.selectedCategory === 'core' ? { id: 'core', name: 'Core Items', icon: '🥛' } : customCategories.find(c => c.id === this.selectedCategory);

            if (activeCat) {
                const catProds = products.filter(p => (p.category || 'core') === activeCat.id && (p.costPrice > 0)); // Filter zero-cost here too
                let catClosing = 0, catCostWorth = 0, catSaleWorth = 0, catProfitWorth = 0, unit = 'items';

                catProds.forEach(p => {
                    const s = stock[p.id] || { closing: 0, costWorth: 0, saleWorth: 0, profitWorth: 0 };
                    catClosing += s.closing;
                    catCostWorth += s.costWorth;
                    catSaleWorth += s.saleWorth;
                    if (catProds.length === 1) unit = p.unit;
                });

                catProfitWorth = catSaleWorth - catCostWorth;

                mainViewHtml = `
                    <div style="margin-bottom: 25px; max-width: 400px;">
                        <div class="cat-dashboard-card active-filter-card">
                            <div class="card-header">
                                <h4>${activeCat.icon || '📁'} ${activeCat.name} Summary</h4>
                                <span class="status-badge ${catClosing > 0 ? 'status-ok' : 'status-low'}">${catClosing > 0 ? 'In Stock' : 'Low Stock'}</span>
                            </div>
                            <div class="card-body">
                                <div class="cat-stat-row"><span>Total Qty:</span> <strong>${catClosing.toFixed(2)} ${unit}</strong></div>
                                <div class="cat-stat-row"><span>Cost Worth:</span> <strong>Rs. ${Math.round(catCostWorth).toLocaleString()}</strong></div>
                                <div class="cat-stat-row"><span>Profit:</span> <strong style="color:#8b5cf6;">Rs. ${Math.round(catProfitWorth).toLocaleString()}</strong></div>
                            </div>
                        </div>
                    </div>
                    ${this.getDashboardTableView(products, stock)}
                `;
            } else {
                mainViewHtml = this.getDashboardTableView(products, stock);
            }
        } else {
            // Consolidated Grid for all categories
            mainViewHtml = this.getConsolidatedGridView(products, stock);
        }

        content.innerHTML = filterHtml + metricsHtml + mainViewHtml;
    },

    updateValuationMode(mode) {
        this.valuationMode = mode;
        this.renderDashboard();
    },

    filterDashboard(catId) {
        this.selectedCategory = catId;
        this.renderDashboard();
    },

    getDashboardTableView(products, stock) {
        const filtered = products.filter(p => {
            const matchesCat = !this.selectedCategory || p.category === this.selectedCategory || (this.selectedCategory === 'core' && (!p.category || p.category === 'core'));
            const hasCost = (p.costPrice > 0);
            return matchesCat && hasCost;
        });

        return `
            <div class="finance-table-container horizontal-scroll">
                <table class="finance-table master-table expanded-table">
                    <thead>
                        <tr>
                            <th rowspan="2" class="text-left" style="min-width:180px;">Product</th>
                            <th colspan="4" class="text-center" style="background:rgba(100,116,139,0.05);">Opening Balance</th>
                            <th colspan="4" class="text-center" style="background:rgba(37,99,235,0.05);">Purchases (+)</th>
                            <th colspan="4" class="text-center" style="background:rgba(16,185,129,0.05);">Closing Stock (Available)</th>
                        </tr>
                        <tr>
                            <th class="text-right sub-head">Qty</th>
                            <th class="text-right sub-head">Cost</th>
                            <th class="text-right sub-head">Sales</th>
                            <th class="text-right sub-head">Profit</th>
                            
                            <th class="text-right sub-head">Qty</th>
                            <th class="text-right sub-head" style="color:#2563eb;">Cost</th>
                            <th class="text-right sub-head">Sales</th>
                            <th class="text-right sub-head">Profit</th>
                            
                            <th class="text-right sub-head">Available</th>
                            <th class="text-right sub-head" style="color:#10b981;">Sales Value</th>
                            <th class="text-right sub-head">Total Cost</th>
                            <th class="text-right sub-head" style="color:#8b5cf6;">Net Profit</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${filtered.length ? filtered.map(p => {
            const s = stock[p.id] || {
                opening: 0, openingCostWorth: 0, openingSaleWorth: 0, openingProfit: 0,
                purchase: 0, purchaseCostWorth: 0, purchaseSaleWorth: 0, purchaseProfit: 0,
                sale: 0, closing: 0, costWorth: 0, saleWorth: 0, profitWorth: 0
            };

            return `
                                <tr>
                                    <td>
                                        <div class="flex-center gap-8">
                                            <span style="font-size:1.2rem;">${p.icon || this.getProductIcon(p.id)}</span>
                                            <div style="font-weight:700;">${p.name}</div>
                                        </div>
                                    </td>
                                    <!-- Opening -->
                                    <td class="text-right gr-1">${s.opening.toFixed(2)}</td>
                                    <td class="text-right gr-1">Rs. ${Math.round(s.openingCostWorth).toLocaleString()}</td>
                                    <td class="text-right gr-1">Rs. ${Math.round(s.openingSaleWorth).toLocaleString()}</td>
                                    <td class="text-right gr-1">Rs. ${Math.round(s.openingProfit).toLocaleString()}</td>
                                    
                                    <!-- Purchases -->
                                    <td class="text-right gr-2">+ ${s.purchase.toFixed(2)}</td>
                                    <td class="text-right gr-2">Rs. ${Math.round(s.purchaseCostWorth).toLocaleString()}</td>
                                    <td class="text-right gr-2">Rs. ${Math.round(s.purchaseSaleWorth).toLocaleString()}</td>
                                    <td class="text-right gr-2">Rs. ${Math.round(s.purchaseProfit).toLocaleString()}</td>
                                    
                                    <!-- Closing -->
                                    <td class="text-right gr-3" style="font-weight:700;">${s.closing.toFixed(2)}</td>
                                    <td class="text-right gr-3" style="color:#10b981; font-weight:600;">Rs. ${Math.round(s.saleWorth).toLocaleString()}</td>
                                    <td class="text-right gr-3">Rs. ${Math.round(s.costWorth).toLocaleString()}</td>
                                    <td class="text-right gr-3" style="color:#8b5cf6; font-weight:700;">Rs. ${Math.round(s.saleWorth - s.costWorth).toLocaleString()}</td>
                                </tr>
                            `;
        }).join('') : `<tr><td colspan="13" class="text-center" style="padding:40px; color:#64748b;">No products found in this category</td></tr>`}
                    </tbody>
                </table>
            </div>
        `;
    },

    getConsolidatedGridView(products, stock) {
        const customCategories = StorageManager.getData('dairy_custom_categories') || [];
        const categories = [{ id: 'core', name: 'Core Items', icon: '🥛' }, ...customCategories];

        let html = `<div class="cat-summary-grid">`;

        categories.forEach(cat => {
            const catProds = products.filter(p => (p.category || 'core') === cat.id);
            if (catProds.length === 0) return;

            // Aggregate metrics for this category
            let catClosing = 0;
            let catCostWorth = 0;
            let catSaleWorth = 0;
            let catProfitWorth = 0;
            let unit = 'items';

            catProds.forEach(p => {
                const s = stock[p.id] || { closing: 0, costWorth: 0, saleWorth: 0, profitWorth: 0 };
                catClosing += s.closing;
                catCostWorth += s.costWorth;
                catSaleWorth += s.saleWorth;
                catProfitWorth += s.profitWorth;
                if (catProds.length === 1) unit = p.unit; // Use product unit if only one item
            });

            html += `
                <div class="cat-dashboard-card" onclick="InventoryManager.filterDashboard('${cat.id}')" style="cursor:pointer;">
                    <div class="card-header">
                        <h4>${cat.icon || '📁'} ${cat.name}</h4>
                        <span class="status-badge ${catClosing > 0 ? 'status-ok' : 'status-low'}">${catClosing > 0 ? 'In Stock' : 'Low Stock'}</span>
                    </div>
                    <div class="card-body">
                        <div style="text-align:center; margin-bottom:15px;">
                            <div style="font-size:2rem; font-weight:900; color:#0f172a;">${catClosing.toFixed(2)}</div>
                            <div style="font-size:0.85rem; color:#64748b; font-weight:600;">TOTAL ${unit.toUpperCase()}</div>
                        </div>
                        <div class="cat-stat-row">
                            <span class="label">Total Cost:</span>
                            <span class="value">Rs. ${Math.round(catCostWorth).toLocaleString()}</span>
                        </div>
                        <div class="cat-stat-row">
                            <span class="label">Sales Value:</span>
                            <span class="value" style="color:#10b981;">Rs. ${Math.round(catSaleWorth).toLocaleString()}</span>
                        </div>
                        <div class="cat-stat-row">
                            <span class="label">Est. Profit:</span>
                            <span class="value" style="color:#8b5cf6;">Rs. ${Math.round(catProfitWorth).toLocaleString()}</span>
                        </div>
                    </div>
                </div>
            `;
        });

        html += `</div>`;
        return html;
    },

    renderCurrentStockColumn() {
        const container = document.getElementById('colStock');
        if (!container) return;

        const products = StorageManager.getProducts();
        const categories = StorageManager.getData('dairy_custom_categories') || [];
        const stock = this.calculateFullStockState(this.currentDate);

        let totalWorth = 0;
        let totalItems = 0;

        products.forEach(p => {
            const s = stock[p.id] || { closing: 0, costPrice: p.costPrice || 0 };
            totalWorth += s.closing * (p.sellingPrice || 0);
            if (s.closing > 0) totalItems++;
        });

        let html = `
            <div class="inventory-card" style="background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%); color: white;">
                <div class="inventory-card-body" style="text-align: center; padding: 30px 20px;">
                    <div style="font-size: 0.85em; opacity: 0.9; text-transform: uppercase; letter-spacing: 1px;">Total Stock Value</div>
                    <div style="font-size: 2.2em; font-weight: 800; margin: 10px 0;">Rs. ${totalWorth.toLocaleString()}</div>
                    <div style="font-size: 0.8em; opacity: 0.8;">Combined worth of all items</div>
                </div>
            </div>

            <div class="inventory-card">
                <div class="inventory-card-header">Current Stock</div>
                <div class="inventory-card-body" style="padding: 10px;">
                    <table class="stock-table">
                        <tbody>
        `;

        products.forEach(p => {
            const s = stock[p.id] || { closing: 0 };
            const value = s.closing * (p.sellingPrice || 0);

            html += `
                <tr>
                    <td>
                        <div style="display:flex; align-items:center; gap:10px;">
                            <span style="font-size:1.4em;">${p.icon || this.getProductIcon(p.id)}</span>
                            <div>
                                <div style="font-weight:700; font-size:0.9em;">${p.name}</div>
                                <div style="font-size:0.75em; color:#64748b;">${p.category || 'core'}</div>
                            </div>
                        </div>
                    </td>
                    <td class="text-center">
                        <div style="font-weight:800; color:${s.closing > 0 ? '#0f172a' : '#ef4444'};">${s.closing.toFixed(2)}</div>
                        <div style="font-size:0.7em; color:#94a3b8;">${p.unit || 'pc'}</div>
                    </td>
                    <td class="text-right">
                        <div style="font-weight:700; color:#10b981;">Rs. ${value.toLocaleString()}</div>
                        <button class="delete-btn" style="font-size:0.8em; margin-top:5px;" onclick="InventoryManager.deleteProduct('${p.id}')">🗑️</button>
                    </td>
                </tr>
            `;
        });

        html += `
                        </tbody>
                    </table>
                </div>
            </div>
        `;
        container.innerHTML = html;
    },

    getProductIcon(id) {
        if (id === 'milk') return '🥛';
        if (id === 'yogurt') return '🥣';
        if (id === 'eggs') return '🥚';
        return '📦';
    },

    renderOpeningStockColumn() {
        const container = document.getElementById('colOpening');
        if (!container) return;

        const products = StorageManager.getProducts();
        const inventory = StorageManager.getInventoryByDate(this.currentDate) || {};
        const openingData = inventory.openingStock || {};

        let html = `
            <div class="inventory-card">
                <div class="inventory-card-header">Opening Stock <span style="font-size:0.85em; opacity:0.6;">(${this.currentDate})</span></div>
                <div class="inventory-card-body">
                    <div class="high-fidelity-form">
        `;

        products.forEach(p => {
            const qty = openingData[p.id] || 0;
            html += `
                <div class="form-group">
                    <label>${p.name} (${p.unit || 'pc'})</label>
                    <input type="number" step="0.01" value="${qty}" 
                           onchange="InventoryManager.updateOpening('${p.id}', this.value)" 
                           class="form-control" style="font-weight:700; border-color:#cbd5e1;">
                </div>
            `;
        });

        html += `
                    </div>
                </div>
            </div>
        `;
        container.innerHTML = html;
    },

    renderPurchaseColumn() {
        const container = document.getElementById('colPurchase');
        if (!container) return;

        let html = `
            <div class="inventory-card">
                <div class="inventory-card-header">Add Purchase / Production</div>
                <div class="inventory-card-body">
                    <div class="high-fidelity-form">
                        <div class="form-group">
                            <label>Select Product:</label>
                            <select id="purchaseProductSelection" class="form-control" onchange="InventoryManager.showPurchaseForm(this.value)" style="font-weight:700; border:2px solid #3b82f6;">
                                <option value="">Select Product...</option>
                                <option value="milk">Fresh Milk (Mann)</option>
                                <option value="yogurt">Yogurt (Production)</option>
                                <option value="eggs">Eggs (Crate)</option>
                                <option value="general">Generic Item</option>
                            </select>
                        </div>
                        <div class="form-group" id="supplierSelectGroup" style="display:none;">
                            <label>Supplier (Paid/Unpaid):</label>
                            <select id="commonPurchaseSupplier" class="form-control supplier-dropdown">
                                <option value="">Select Supplier</option>
                            </select>
                        </div>

                        <div id="dynamicPurchaseFormContainer" style="margin-top:20px;">
                            <div class="info-box" style="text-align:center; padding:40px 20px;">
                                <div style="font-size:3em; margin-bottom:10px; opacity:0.2;">🚛</div>
                                <div style="color:#64748b;">Select a product above to start entry</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;
        container.innerHTML = html;
        this.populateSupplierDropdowns();
    },

    showPurchaseForm(type) {
        const container = document.getElementById('dynamicPurchaseFormContainer');
        const supplierGroup = document.getElementById('supplierSelectGroup');
        if (!container) return;

        supplierGroup.style.display = type === 'yogurt' || type === '' ? 'none' : 'block';

        if (type === 'milk') {
            container.innerHTML = this.getMilkPurchaseHtml();
        } else if (type === 'yogurt') {
            container.innerHTML = this.getYogurtProductionHtml();
        } else if (type === 'eggs') {
            container.innerHTML = this.getEggsPurchaseHtml();
        } else if (type === 'general') {
            container.innerHTML = this.getGeneralPurchaseHtml();
        } else {
            container.innerHTML = `
                <div class="info-box" style="text-align:center; padding:40px 20px;">
                    <div style="font-size:3em; margin-bottom:10px; opacity:0.2;">🚛</div>
                    <div style="color:#64748b;">Select a product above to start entry</div>
                </div>
            `;
        }

        // Attach listeners for calculations
        if (type === 'milk') this.setupMilkCalc();
        if (type === 'yogurt') this.setupYogurtCalc();
        if (type === 'eggs') this.setupEggsCalc();
    },

    getMilkPurchaseHtml() {
        return `
            <div id="milkHifiForm" class="high-fidelity-form">
                <div class="info-box">🥛 <strong>Milk Purchase (Mann → KG)</strong></div>
                
                <div class="form-row" style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
                    <div class="form-group">
                        <label>Conversion Rate (1 Mann = ?):</label>
                        <input type="number" id="milkConvRate" value="40" class="form-control">
                    </div>
                    <div class="form-group">
                        <label>&nbsp;</label>
                        <div style="font-weight:700; color:#1e293b; padding-top:10px;">KG per Mann</div>
                    </div>
                </div>

                <div class="form-group">
                    <label>Purchase Type:</label>
                    <div class="radio-group">
                        <label><input type="radio" name="milkType" value="contractor" checked> Daily Contractor</label>
                        <label><input type="radio" name="milkType" value="market"> Market Purchase</label>
                    </div>
                </div>

                <div class="form-row" style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
                    <div class="form-group">
                        <label>Quantity (Mann):</label>
                        <input type="number" id="mQtyMann" step="0.01" class="form-control" placeholder="0.00">
                    </div>
                    <div class="form-group">
                        <label>= KG:</label>
                        <input type="text" id="mCalculatedKG" readonly class="form-control calculated-field" value="0.00">
                    </div>
                </div>

                <div class="form-row" style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
                    <div class="form-group">
                        <label>Cost per Mann (Rs.):</label>
                        <input type="number" id="mCostMann" step="0.01" class="form-control" placeholder="0.00">
                    </div>
                    <div class="form-group">
                        <label>= Cost per KG:</label>
                        <input type="text" id="mCalculatedCostKG" readonly class="form-control calculated-field" value="0.00">
                    </div>
                </div>

                <div class="total-display">Total: Rs. <span id="mTotalBill">0</span></div>
                <button class="btn-primary btn-block" style="margin-top:15px;" onclick="InventoryManager.addHifiMilk()">Add Milk Purchase</button>
            </div>
        `;
    },

    getYogurtProductionHtml() {
        const stock = this.calculateFullStockState(this.currentDate);
        const milkAvailable = stock['milk']?.closing || 0;
        return `
            <div id="yogurtHifiForm" class="high-fidelity-form">
                <div class="info-box">🥣 <strong>Yogurt Production (Milk → Kundayy)</strong></div>
                <div style="background:#fef3c7; border:1px solid #fcd34d; padding:8px; border-radius:6px; font-size:0.85em; margin-bottom:12px; color:#92400e;">
                    Available Milk: <strong>${milkAvailable.toFixed(2)} KG</strong>
                </div>

                <div class="form-group">
                    <label>Enter Milk Used In:</label>
                    <div class="radio-group">
                        <label><input type="radio" name="yMilkUnit" value="kg" checked> KG</label>
                        <label><input type="radio" name="yMilkUnit" value="mann"> Mann</label>
                    </div>
                </div>

                <div class="form-row" style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
                    <div class="form-group">
                        <label id="yMilkLabel">Milk Used (KG):</label>
                        <input type="number" id="yMilkUsed" step="0.01" class="form-control" placeholder="0.00">
                    </div>
                    <div class="form-group">
                        <label id="yConvLabel">= Mann:</label>
                        <input type="text" id="yCalculatedMann" readonly class="form-control calculated-field" value="0.00">
                    </div>
                </div>

                <div class="form-row" style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
                    <div class="form-group">
                        <label>Kundayy Produced:</label>
                        <input type="number" id="yProduced" step="0.01" class="form-control" placeholder="0.00">
                    </div>
                    <div class="form-group">
                        <label>= Yogurt KG:</label>
                        <input type="text" id="yCalculatedKG" readonly class="form-control calculated-field" value="0.00">
                    </div>
                </div>

                <div style="text-align:center; font-weight:700; color:#6366f1; margin-top:10px;">Yield Factor: <span id="yYieldFactor">0.00</span></div>
                <button class="btn-primary btn-block" style="margin-top:15px; background:#8b5cf6;" onclick="InventoryManager.addHifiYogurt()">Record Production</button>
            </div>
        `;
    },

    getEggsPurchaseHtml() {
        return `
            <div id="eggsHifiForm" class="high-fidelity-form">
                <div class="info-box">🥚 <strong>Eggs Purchase (Crate → Pieces)</strong></div>
                
                <div class="form-row" style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
                    <div class="form-group">
                        <label>Pieces per Crate:</label>
                        <input type="number" id="eConvRate" value="30" class="form-control">
                    </div>
                    <div class="form-group">
                        <label>No. of Crates:</label>
                        <input type="number" id="eQtyCrates" step="1" class="form-control" placeholder="0">
                    </div>
                </div>

                <div class="form-group">
                    <label>Total Invoice (Rs.):</label>
                    <input type="number" id="eTotalBill" step="0.01" class="form-control" placeholder="0.00">
                </div>

                <div class="info-box" style="background:#f0fdf4; border-color:#bbf7d0; color:#166534;">
                    <strong>Auto-Calculated:</strong>
                    <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-top:5px;">
                        <div>Total Eggs: <span id="eTotalPieces" style="font-weight:700;">0</span></div>
                        <div>Cost/pc: Rs. <span id="eCostPc" style="font-weight:700;">0.00</span></div>
                    </div>
                </div>

                <button class="btn-primary btn-block" style="margin-top:15px; background:#f59e0b;" onclick="InventoryManager.addHifiEggs()">Add Eggs Purchase</button>
            </div>
        `;
    },

    getGeneralPurchaseHtml() {
        return `
            <div id="generalHifiForm" class="high-fidelity-form">
                <div class="info-box">📦 <strong>General Stock Entry</strong></div>
                <div class="form-group">
                    <label>Item Name:</label>
                    <input type="text" id="gName" class="form-control" placeholder="e.g. Bread, Butter">
                </div>
                <div class="form-row" style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
                    <div class="form-group">
                        <label>Quantity:</label>
                        <input type="number" id="gQty" step="0.01" class="form-control" placeholder="0.00">
                    </div>
                    <div class="form-group">
                        <label>Unit:</label>
                        <input type="text" id="gUnit" class="form-control" placeholder="pc/kg">
                    </div>
                </div>
                <div class="form-row" style="display:grid; grid-template-columns:1fr 1fr; gap:10px;">
                    <div class="form-group">
                        <label>Cost Rate (Rs.):</label>
                        <input type="number" id="gCost" step="0.01" class="form-control" placeholder="0.00">
                    </div>
                    <div class="form-group">
                        <label>Sale Price (Rs.):</label>
                        <input type="number" id="gSale" step="0.01" class="form-control" placeholder="0.00">
                    </div>
                </div>
                <div class="total-display">Total Bill: Rs. <span id="gTotalBill">0</span></div>
                <button class="btn-primary btn-block" style="margin-top:15px;" onclick="InventoryManager.addHifiGeneral()">Record Purchase</button>
            </div>
        `;
    },

    drillDownCategory(catId) {
        this.selectedCategory = catId;
        const products = StorageManager.getProducts();
        const categories = StorageManager.getData('dairy_custom_categories') || [];
        const stock = this.calculateFullStockState(this.currentDate);

        const catName = catId === 'core' ? 'Core Products' : (categories.find(c => c.id === catId)?.name || 'Items');
        const container = document.getElementById('categoryDrillDown');

        const filtered = products.filter(p => {
            const pCat = p.category || (p.id.startsWith('cat-') ? p.id.split('-').slice(0, 2).join('-') : 'core');
            return pCat === catId;
        });

        let html = `
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:15px; background:#f1f5f9; padding:10px 15px; border-radius:8px;">
                <h3 style="margin:0; font-size:1.1rem; color:#1e293b;">Details: ${catName}</h3>
                <button class="btn-sm btn-secondary" onclick="document.getElementById('categoryDrillDown').innerHTML = ''; InventoryManager.selectedCategory = null;">✖ Close Detail</button>
            </div>
            <div class="finance-table-container">
                <table class="finance-table">
                    <thead>
                        <tr>
                            <th class="text-left">Product Name</th>
                            <th class="text-center">Unit</th>
                            <th class="text-right">Stock Qty</th>
                            <th class="text-right">Cost Rate</th>
                            <th class="text-right">Sale Rate</th>
                            <th class="text-right">Total (Cost)</th>
                            <th class="text-right">Total (Sale)</th>
                        </tr>
                    </thead>
                    <tbody>
        `;

        let totalC = 0;
        let totalS = 0;

        filtered.forEach(p => {
            const s = stock[p.id] || { closing: 0, costPrice: p.costPrice || 0, sellingPrice: p.sellingPrice || 0 };
            const costWorth = s.closing * (s.costPrice || p.costPrice || 0);
            const saleWorth = s.closing * (s.sellingPrice || p.sellingPrice || 0);
            totalC += costWorth;
            totalS += saleWorth;

            html += `
                <tr>
                    <td class="text-left">${p.name}</td>
                    <td class="text-center" style="color:#64748b; font-size:0.9em;">${p.unit || 'pc'}</td>
                    <td class="text-right" style="font-weight:700;">${s.closing.toFixed(2)}</td>
                    <td class="text-right" style="color:#64748b;">${(s.costPrice || p.costPrice || 0).toFixed(2)}</td>
                    <td class="text-right" style="color:#64748b;">${(s.sellingPrice || p.sellingPrice || 0).toFixed(2)}</td>
                    <td class="text-right">Rs. ${costWorth.toLocaleString()}</td>
                    <td class="text-right" style="color:#10b981; font-weight:600;">Rs. ${saleWorth.toLocaleString()}</td>
                </tr>
            `;
        });

        html += `
                    </tbody>
                    <tfoot>
                        <tr class="total-row">
                            <td colspan="5" class="text-left">TOTAL FOR ${catName.toUpperCase()}</td>
                            <td class="text-right">Rs. ${totalC.toLocaleString()}</td>
                            <td class="text-right">Rs. ${totalS.toLocaleString()}</td>
                        </tr>
                    </tfoot>
                </table>
            </div>
        `;
        container.innerHTML = html;
    },

    // 2. OPENING INVENTORY MODULE
    renderOpeningInventory(inventory) {
        const content = document.getElementById('inventoryModuleContent');
        const customCategories = StorageManager.getData('dairy_custom_categories') || [];
        const openingData = inventory.openingStock || {};

        content.innerHTML = `
            <div class="opening-split-layout">
                <div class="opening-control-panel">
                    <h3 style="margin:0 0 15px 0; color:#1e293b;">Set Opening Stock</h3>
                    
                    <div style="background:#f0f9ff; padding:15px; border-radius:12px; border:1px solid #e0f2fe; margin-bottom:20px;">
                        <button class="btn-primary" style="width:100%; font-weight:700;" onclick="InventoryManager.applyPreviousClosing()">🔄 Auto Roll Over</button>
                    </div>

                    <div id="openingCatSidebar" style="display:flex; flex-direction:column; gap:8px; margin-bottom:20px;">
                        <div style="font-size:0.75rem; font-weight:800; color:#64748b; margin-bottom:5px; text-transform:uppercase;">View by Category</div>
                        <button class="filter-chip ${!this.selectedOpeningCat ? 'active' : ''}" style="width:100%; text-align:left;" onclick="InventoryManager.filterOpening(null)">All Categories</button>
                        <button class="filter-chip ${this.selectedOpeningCat === 'core' ? 'active' : ''}" style="width:100%; text-align:left;" onclick="InventoryManager.filterOpening('core')">Core Products</button>
                        ${customCategories.map(cat => `
                            <button class="filter-chip ${this.selectedOpeningCat === cat.id ? 'active' : ''}" style="width:100%; text-align:left;" onclick="InventoryManager.filterOpening('${cat.id}')">
                                ${cat.icon || '📁'} ${cat.name}
                            </button>
                        `).join('')}
                    </div>
                </div>

                <div class="opening-data-area">
                    <div class="finance-table-container">
                        <table class="finance-table">
                            <thead>
                                <tr>
                                    <th class="text-left">Product</th>
                                    <th class="text-center">Unit</th>
                                    <th class="text-right" style="width:200px;">Opening Stock</th>
                                    <th class="text-center">Action</th>
                                </tr>
                            </thead>
                            <tbody id="openingStockTableBody">
                                ${this.getOpeningStockRows(openingData)}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        `;
    },

    filterOpening(catId) {
        this.selectedOpeningCat = catId;
        const inventory = StorageManager.getInventoryByDate(this.currentDate);
        this.renderOpeningInventory(inventory);
    },

    getOpeningStockRows(openingData) {
        const products = StorageManager.getProducts();
        const customCategories = StorageManager.getData('dairy_custom_categories') || [];

        const filtered = products.filter(p => {
            const pCat = p.category || 'core';
            return !this.selectedOpeningCat || this.selectedOpeningCat === pCat;
        });

        // Group by Category if "All" is selected
        let html = '';
        if (!this.selectedOpeningCat) {
            const categories = [{ id: 'core', name: 'Core Products' }, ...customCategories];
            categories.forEach(cat => {
                const catProds = filtered.filter(p => (p.category || 'core') === cat.id);
                if (catProds.length > 0) {
                    html += `<tr><td colspan="4" class="category-group-header">${cat.name}</td></tr>`;
                    catProds.forEach(p => {
                        html += this.renderOpeningRow(p, openingData);
                    });
                }
            });
        } else {
            filtered.forEach(p => {
                html += this.renderOpeningRow(p, openingData);
            });
        }
        return html;
    },

    renderOpeningRow(p, openingData) {
        const qty = openingData[p.id] || 0;
        const isMilk = p.id === 'milk';
        const isYogurt = p.id === 'yogurt';
        const isEggs = p.id === 'eggs';
        const isCore = isMilk || isYogurt || isEggs;

        if (!isCore) {
            return `
                <tr>
                    <td class="text-left">
                        <div class="flex-center gap-8">
                            <span style="font-size:1.1rem;">${p.icon || this.getProductIcon(p.id)}</span>
                            <div style="font-weight:700; color:#1e293b;">${p.name}</div>
                        </div>
                    </td>
                    <td class="text-center" style="color:#64748b; font-weight:600;">${p.unit || 'pc'}</td>
                    <td class="text-right">
                        <input type="number" step="0.01" value="${qty}" 
                               onchange="InventoryManager.updateOpening('${p.id}', this.value)" 
                               id="opInput-${p.id}"
                               class="form-control text-right" 
                               style="width:130px; display:inline-block; font-weight:800; border-color:#cbd5e0; padding:8px; border-radius:8px;">
                    </td>
                    <td class="text-center">
                        <button class="btn-sm" style="background:#f1f5f9; border-radius:8px; border:1px solid #e2e8f0;" onclick="InventoryManager.focusOpeningInput('${p.id}')">✏️ Set</button>
                    </td>
                </tr>
            `;
        }

        // Structured Entry for Core Items
        let unitLabel = 'Mann';
        let ratio = 40;
        if (isEggs) { unitLabel = 'Crates'; ratio = 30; }
        if (isYogurt) { unitLabel = 'Kundayy'; ratio = 5; }

        const subUnitLabel = isEggs ? 'Pcs' : 'KG';
        const defaultRate = (p.costPrice || 0) * (isEggs ? 1 : ratio);

        return `
            <tr>
                <td colspan="4" style="padding: 0;">
                    <div class="opening-entry-panel" style="background: #fdfdfd; border-radius: 12px; margin: 10px; border: 1px solid #e2e8f0; padding: 15px;">
                        <div style="display:flex; align-items:center; gap:15px; margin-bottom:15px;">
                            <span style="font-size:1.5rem;">${p.icon || this.getProductIcon(p.id)}</span>
                            <div>
                                <h3 style="margin:0; font-size:1.1rem; color:#1e293b;">${p.name} Opening</h3>
                                <div style="font-size:0.75rem; color:#64748b;">Enter initial stock for the day</div>
                            </div>
                            <div style="margin-left:auto; display:flex; gap:10px;">
                                <button class="btn-sm active" style="padding:5px 12px; border-radius:20px; font-size:0.75rem;" id="btnUnit-${p.id}-mann" onclick="InventoryManager.toggleOpeningUnit('${p.id}', 'mann')">${unitLabel}</button>
                                <button class="btn-sm" style="padding:5px 12px; border-radius:20px; font-size:0.75rem;" id="btnUnit-${p.id}-kg" onclick="InventoryManager.toggleOpeningUnit('${p.id}', 'kg')">${subUnitLabel}</button>
                            </div>
                        </div>

                        <div class="entry-sub-table" style="display:grid; grid-template-columns: 1fr 1fr 1fr; gap:20px;">
                            <div class="entry-field-group" id="fieldMann-${p.id}">
                                <label style="display:block; font-size:0.7rem; color:#64748b; font-weight:800; margin-bottom:5px;">QTY (${unitLabel})</label>
                                <input type="number" step="0.01" class="form-control" id="inMann-${p.id}" 
                                       value="${(qty / ratio).toFixed(2)}" oninput="InventoryManager.syncOpeningCalculations('${p.id}')"
                                       style="width:100%; border-radius:8px; font-weight:700; border-color:#e2e8f0; height:45px; font-size:1.1rem; text-align:center;">
                            </div>
                            <div class="entry-field-group" id="fieldRate-${p.id}">
                                <label style="display:block; font-size:0.7rem; color:#64748b; font-weight:800; margin-bottom:5px;">RATE / ${unitLabel}</label>
                                <input type="number" class="form-control" id="inRate-${p.id}" 
                                       value="${Math.round(defaultRate)}" oninput="InventoryManager.syncOpeningCalculations('${p.id}')"
                                       style="width:100%; border-radius:8px; font-weight:700; border-color:#e2e8f0; height:45px; font-size:1.1rem; text-align:center; color:#2563eb; background:#f0f7ff;">
                            </div>
                            <div class="entry-field-group" id="fieldKG-${p.id}">
                                <label style="display:block; font-size:0.7rem; color:#64748b; font-weight:800; margin-bottom:5px;">TOTAL STOCK (${subUnitLabel})</label>
                                <input type="number" step="0.01" class="form-control" id="inKG-${p.id}" 
                                       value="${qty.toFixed(2)}" onchange="InventoryManager.updateOpening('${p.id}', this.value)"
                                       style="width:100%; border-radius:8px; font-weight:800; border-color:#cbd5e0; height:45px; font-size:1.2rem; text-align:center; background:#f8fafc;">
                            </div>
                        </div>
                        
                        <div style="margin-top:15px; padding-top:10px; border-top:1px dashed #e2e8f0; display:flex; justify-content:space-between; align-items:center;">
                            <div id="hint-${p.id}" style="font-size:0.7rem; color:#64748b; font-weight:600;">
                                Hint: Default rate pulled from Rate Sheet.
                            </div>
                            <button class="btn-primary btn-sm" onclick="InventoryManager.saveOpeningWithRate('${p.id}')">
                                ✅ Save Opening Stock
                            </button>
                        </div>
                    </div>
                </td>
            </tr>
        `;
    },

    refreshOpeningRow(id) {
        // Just focus for now to trigger potential recalc or just UI feedback
        this.focusOpeningInput(id);
    },

    updateOpeningWithUnit(productId, val) {
        const unit = document.getElementById(`unit-${productId}`).value;
        let finalQty = parseFloat(val) || 0;

        // Apply conversions
        if (unit === 'mann') finalQty *= 40; // Default 40kg per Mann
        if (unit === 'kundayy') finalQty *= 5; // Default 5kg per Kundayy
        if (unit === 'crate') finalQty *= 30; // Default 30pc per Crate

        this.updateOpening(productId, finalQty);
    },

    syncOpeningMann(productId, mannVal) {
        const val = parseFloat(mannVal) || 0;
        const kgVal = val * 40;
        const kgInput = document.getElementById(`opInput-${productId}`);
        if (kgInput) {
            kgInput.value = kgVal.toFixed(2);
            this.updateOpening(productId, kgVal);
        }
    },

    toggleOpeningUnit(id, unit) {
        const btnMann = document.getElementById(`btnUnit-${id}-mann`);
        const btnKg = document.getElementById(`btnUnit-${id}-kg`);
        const fieldMann = document.getElementById(`fieldMann-${id}`);
        const fieldRate = document.getElementById(`fieldRate-${id}`);

        if (unit === 'kg') {
            btnKg.classList.add('active');
            btnMann.classList.remove('active');
            if (fieldMann) fieldMann.style.opacity = '0.3';
            if (fieldRate) fieldRate.style.opacity = '0.3';
            document.getElementById(`inKG-${id}`).focus();
        } else {
            btnMann.classList.add('active');
            btnKg.classList.remove('active');
            if (fieldMann) fieldMann.style.opacity = '1';
            if (fieldRate) fieldRate.style.opacity = '1';
            document.getElementById(`inMann-${id}`).focus();
        }
    },

    syncOpeningCalculations(id) {
        let ratio = 40;
        if (id === 'eggs') ratio = 30;
        if (id === 'yogurt') ratio = 5;
        const qtyIn = parseFloat(document.getElementById(`inMann-${id}`).value) || 0;
        const rateIn = parseFloat(document.getElementById(`inRate-${id}`).value) || 0;
        const outKG = document.getElementById(`inKG-${id}`);
        const hint = document.getElementById(`hint-${id}`);

        const finalStock = qtyIn * ratio;
        if (outKG) outKG.value = finalStock.toFixed(2);

        if (hint && rateIn > 0) {
            const kgRate = rateIn / ratio;
            hint.innerHTML = `Calculated Rate: <strong>Rs. ${kgRate.toFixed(2)} / ${id === 'eggs' ? 'Pc' : 'KG'}</strong> (Saved when you Save Stock)`;
        }
    },

    saveOpeningWithRate(id) {
        const kgVal = parseFloat(document.getElementById(`inKG-${id}`).value) || 0;
        const mannRate = parseFloat(document.getElementById(`inRate-${id}`).value) || 0;

        let ratio = 40;
        if (id === 'eggs') ratio = 30;
        if (id === 'yogurt') ratio = 5;

        // 1. Update Stock
        this.updateOpening(id, kgVal);

        // 2. Update Product Cost if Rate changed
        if (mannRate > 0) {
            const products = StorageManager.getProducts();
            const pIdx = products.findIndex(p => p.id === id);
            if (pIdx >= 0) {
                products[pIdx].costPrice = mannRate / ratio;
                StorageManager.saveData('dairy_products', products);
            }
        }
    },

    focusOpeningInput(id) {
        const input = document.getElementById(`opInput-${id}`);
        if (input) {
            input.focus();
            input.select();
        }
    },

    calcOpeningUnit(type) {
        if (type === 'mann') {
            const mann = parseFloat(document.getElementById('opMannIn').value) || 0;
            const kg = mann * 37.324; // Standard Mann to KG
            document.getElementById('opKgOut').value = kg.toFixed(2);
        } else if (type === 'crate') {
            const crates = parseFloat(document.getElementById('opCrateIn').value) || 0;
            const pcs = crates * 30; // Standard Crate
            document.getElementById('opPcsOut').value = pcs;
        }
    },

    // 3. PURCHASES MODULE (Now with High Fidelity 3-Column UI)
    renderPurchasesModule(inventory) {
        const content = document.getElementById('inventoryModuleContent');
        this.currentDate = CalendarManager.currentDate;

        // Add Management Action Bar
        content.innerHTML = `
            <div class="purchase-action-bar" style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; background:#f8fafc; padding:15px; border-radius:10px; border:1px solid #e2e8f0;">
                <div style="font-weight:700; color:#1e293b; font-size:1.1em;">Inventory Entry & Management</div>
                <div style="display:flex; gap:10px;">
                    <button class="btn-primary" style="padding:10px 20px; font-weight:700;" onclick="InventoryManager.openAddProductModal()">✨ Add Product</button>
                    <button class="btn-secondary" style="padding:10px 20px; font-weight:700;" onclick="InventoryManager.openCategoryModal()">📑 Manage Categories</button>
                </div>
            </div>
            
            <div style="margin-bottom:20px; background:#fffdf0; padding:10px 15px; border-left:4px solid #fbbf24; border-radius:4px; font-size:0.85rem; color:#92400e;">
                ℹ️ <strong>Note:</strong> Items like <strong>Lassi/Drinks</strong> which do not have a cost price will not appear in the Inventory valuation or tables, but they are fully available for sale in the POS module.
            </div>

            <div class="purchase-split-layout">
                <div class="purchase-form-area">
                    <div id="colPurchase" class="col-purchase-standalone"></div>
                </div>
                
                <div class="purchase-history-area">
                    <div class="inventory-card" style="margin:0;">
                        <div class="inventory-card-header">Recent Transactions (Today)</div>
                        <div id="purchaseHistoryTable" class="inventory-card-body" style="padding:0;">
                            <!-- Table will be rendered here -->
                        </div>
                    </div>
                </div>
            </div>
        `;

        this.renderPurchaseColumn();

        // Render the History Table inside its container
        this.renderPurchaseHistoryTable(inventory);
    },

    renderPurchaseHistoryTable(inventory) {
        const container = document.getElementById('purchaseHistoryTable');
        if (!container) return;

        const purchases = inventory.purchases || [];
        let html = `
            <div class="finance-table-container">
                <table class="finance-table">
                    <thead>
                        <tr>
                            <th class="text-left">Time</th>
                            <th class="text-left">Product</th>
                            <th class="text-right">Quantity</th>
                            <th class="text-right">Cost Rate</th>
                            <th class="text-right">Total Bill</th>
                            <th class="text-center">Action</th>
                        </tr>
                    </thead>
                    <tbody>
        `;

        if (purchases.length === 0) {
            html += `<tr><td colspan="6" class="text-center" style="padding:40px;">No entries for this date</td></tr>`;
        } else {
            purchases.forEach(p => {
                html += `
                    <tr>
                        <td class="text-left" style="color:#64748b;">${p.time}</td>
                        <td class="text-left" style="font-weight:600;">${p.productName}</td>
                        <td class="text-right" style="font-weight:700;">${p.quantity.toFixed(2)}</td>
                        <td class="text-right">Rs. ${p.cost.toFixed(2)}</td>
                        <td class="text-right" style="font-weight:700;">Rs. ${p.totalCost.toLocaleString()}</td>
                        <td class="text-center">
                            <button class="delete-btn" onclick="InventoryManager.deletePurchase('${p.id}')">🗑️</button>
                        </td>
                    </tr>
                `;
            });
        }

        html += '</tbody></table></div>';
        container.innerHTML = html;
    },

    // 4. CLOSING STOCK MODULE - With Category Filters
    renderClosingStockModule(inventory) {
        const content = document.getElementById('inventoryModuleContent');
        const customCategories = StorageManager.getData('dairy_custom_categories') || [];
        const stockValues = this.calculateFullStockState(this.currentDate);

        content.innerHTML = `
            <div class="opening-split-layout">
                <div class="opening-control-panel">
                    <h3 style="margin:0 0 15px 0; color:#1e293b;">Daily Closing</h3>
                    
                    <div style="background:#f0fdf4; padding:15px; border-radius:12px; border:1px solid #bbfcce; margin-bottom:20px;">
                        <button class="btn-success" style="width:100%; font-weight:700;" onclick="InventoryManager.endDay()">🏁 End Day & Roll</button>
                    </div>

                    <div id="closingCatSidebar" style="display:flex; flex-direction:column; gap:8px;">
                        <div style="font-size:0.75rem; font-weight:800; color:#64748b; margin-bottom:5px; text-transform:uppercase;">View by Category</div>
                        <button class="filter-chip ${!this.selectedClosingCat ? 'active' : ''}" style="width:100%; text-align:left;" onclick="InventoryManager.filterClosing(null)">All Categories</button>
                        <button class="filter-chip ${this.selectedClosingCat === 'core' ? 'active' : ''}" style="width:100%; text-align:left;" onclick="InventoryManager.filterClosing('core')">Core Products</button>
                        ${customCategories.map(cat => `
                            <button class="filter-chip ${this.selectedClosingCat === cat.id ? 'active' : ''}" style="width:100%; text-align:left;" onclick="InventoryManager.filterClosing('${cat.id}')">
                                ${cat.icon || '📁'} ${cat.name}
                            </button>
                        `).join('')}
                    </div>
                    
                    <div style="margin-top:20px; padding:15px; background:#f8fafc; border-radius:10px; border:1px solid #e2e8f0; font-size:0.8rem; color:#64748b;">
                        ℹ️ <strong>Heads up:</strong> Ending the day will lock today's totals and move the balances to tomorrow's opening.
                    </div>
                </div>

                <div class="opening-data-area">
                    <!-- Closing Stock Summary Cards -->
                    <div class="dashboard-summary" style="margin-bottom:25px; display: grid; grid-template-columns: repeat(3, 1fr); gap: 15px;">
                        <div class="summary-card" style="border-top: 4px solid #3b82f6;">
                            <div class="label">TOTAL STOCK AT COST</div>
                            <div class="value">Rs. ${Math.round(Object.values(stockValues).reduce((a, b) => a + (b.closing * b.costPrice), 0)).toLocaleString()}</div>
                        </div>
                        <div class="summary-card" style="border-top: 4px solid #10b981;">
                            <div class="label">TOTAL SALES VALUE</div>
                            <div class="value">Rs. ${Math.round(Object.values(stockValues).reduce((a, b) => a + (b.closing * b.sellingPrice), 0)).toLocaleString()}</div>
                        </div>
                        <div class="summary-card" style="border-top: 4px solid #8b5cf6;">
                            <div class="label">EST. PROFITS / LOSS</div>
                            <div class="value">Rs. ${Math.round(Object.values(stockValues).reduce((a, b) => a + (b.closing * (b.sellingPrice - b.costPrice)), 0)).toLocaleString()}</div>
                        </div>
                    </div>

                    <div class="finance-table-container horizontal-scroll">
                        <table class="finance-table master-table">
                            <thead>
                                <tr>
                                    <th class="text-left" style="min-width:180px;">Product</th>
                                    <th class="text-right">Opening</th>
                                    <th class="text-right">Purchases (+)</th>
                                    <th class="text-right">Sales (-)</th>
                                    <th class="text-right">Closing Stock</th>
                                    <th class="text-right">Cost Value</th>
                                    <th class="text-right">Sales Value</th>
                                    <th class="text-right">Est. Profit</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${this.getClosingStockRows(stockValues)}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        `;
    },

    filterClosing(catId) {
        this.selectedClosingCat = catId;
        const inventory = StorageManager.getInventoryByDate(this.currentDate);
        this.renderClosingStockModule(inventory);
    },

    getClosingStockRows(stockValues) {
        const products = StorageManager.getProducts();
        const customCategories = StorageManager.getData('dairy_custom_categories') || [];

        const filtered = products.filter(p => {
            const pCat = p.category || 'core';
            return !this.selectedClosingCat || this.selectedClosingCat === pCat;
        });

        let html = '';
        if (!this.selectedClosingCat) {
            const categories = [{ id: 'core', name: 'Core Products' }, ...customCategories];
            categories.forEach(cat => {
                const catProds = filtered.filter(p => (p.category || 'core') === cat.id);
                if (catProds.length > 0) {
                    html += `<tr><td colspan="8" class="category-group-header">${cat.name}</td></tr>`;
                    catProds.forEach(p => {
                        html += this.renderClosingRow(p, stockValues[p.id]);
                    });
                }
            });
        } else {
            filtered.forEach(p => {
                html += this.renderClosingRow(p, stockValues[p.id]);
            });
        }
        return html;
    },

    renderClosingRow(p, s) {
        if (!s) s = { opening: 0, purchase: 0, sale: 0, closing: 0, costPrice: 0, sellingPrice: 0 };

        const costValue = s.closing * (s.costPrice || p.costPrice || 0);
        const saleValue = s.closing * (s.sellingPrice || p.sellingPrice || 0);
        const profitValue = saleValue - costValue;

        let localUnit = 'Mann';
        let ratio = 40;
        if (p.id === 'eggs') { localUnit = 'Crates'; ratio = 30; }
        if (p.id === 'yogurt') { localUnit = 'Kundayy'; ratio = 5; }

        const isCore = (p.id === 'milk' || p.id === 'yogurt' || p.id === 'eggs' || p.unit === 'KG');

        return `
            <tr>
                <td class="text-left">
                    <div class="flex-center gap-8">
                        <span style="font-size:1.1rem;">${p.icon || this.getProductIcon(p.id)}</span>
                        <div style="font-weight:700; color:#1e293b;">${p.name}</div>
                    </div>
                </td>
                <td class="text-right" style="color:#64748b;">${s.opening.toFixed(2)}</td>
                <td class="text-right" style="color:#2563eb; font-weight:600;">+ ${s.purchase.toFixed(2)}</td>
                <td class="text-right" style="color:#dc2626; font-weight:600;">- ${s.sale.toFixed(2)}</td>
                <td class="text-right" style="font-weight:800; color:#1e293b; background:#f8fafc;">
                    <div style="font-size:1.1rem;">${s.closing.toFixed(2)}</div>
                    ${isCore ? `
                        <div style="font-size:0.65rem; background:#f1f5f9; padding:1px 4px; border-radius:4px; color:#475569; display:inline-block; margin-top:2px;">
                            <strong>${(s.closing / ratio).toFixed(2)}</strong> ${localUnit}
                        </div>
                    ` : `<div style="font-size:0.7rem; color:#64748b;">${p.unit || 'pc'}</div>`}
                </td>
                <td class="text-right">Rs. ${Math.round(costValue).toLocaleString()}</td>
                <td class="text-right" style="color:#10b981; font-weight:600;">Rs. ${Math.round(saleValue).toLocaleString()}</td>
                <td class="text-right" style="color:#8b5cf6; font-weight:700;">Rs. ${Math.round(profitValue).toLocaleString()}</td>
            </tr>
        `;
    },

    // 5. RATE SHEET MODULE - Regenerated Focused Price Management
    renderRateSheetModule() {
        const content = document.getElementById('inventoryModuleContent');
        const cats = StorageManager.getData('dairy_custom_categories') || [];

        content.innerHTML = `
            <div class="info-bar" style="background:#f8fafc; padding:20px; border-radius:12px; border:1px solid #e2e8f0; margin-bottom:25px;">
                <div style="display:grid; grid-template-columns: 2fr 1.5fr; gap:20px; align-items:end;">
                    <div class="form-group-modern" style="gap:5px;">
                        <label style="font-size:0.75rem; color:#64748b; font-weight:800;">🔍 QUICK SEARCH PRODUCT</label>
                        <input type="text" id="rateSearch" placeholder="Search by name..." oninput="InventoryManager.filterRateSheet()" 
                               style="font-size:1.1rem; padding:12px 18px; border-radius:10px; border:2px solid #e2e8f0; width:100%;">
                    </div>
                    <div class="form-group-modern" style="gap:5px;">
                        <label style="font-size:0.75rem; color:#64748b; font-weight:800;">📁 FILTER CATEGORY</label>
                        <select id="rateCatFilter" onchange="InventoryManager.filterRateSheet()" 
                                style="height:50px; border-radius:10px; border:2px solid #e2e8f0; font-weight:600;">
                            <option value="all">All Products</option>
                            <option value="core">Core Products</option>
                            ${cats.map(c => `<option value="${c.id}">${c.name}</option>`).join('')}
                        </select>
                    </div>
                </div>
            </div>

            <div id="rateSheetTableArea"></div>
        `;

        this.filterRateSheet();
    },

    filterRateSheet() {
        const query = document.getElementById('rateSearch')?.value.toLowerCase() || '';
        const catFilter = document.getElementById('rateCatFilter')?.value || 'all';
        const products = StorageManager.getProducts();

        const filtered = products.filter(p => {
            const matchesQuery = p.name.toLowerCase().includes(query);
            const pCat = p.category || 'core';
            const matchesCat = (catFilter === 'all' || catFilter === pCat);
            return matchesQuery && matchesCat;
        });

        let html = `
            <div class="finance-table-container">
                <table class="finance-table">
                    <thead>
                        <tr>
                            <th class="text-left">Product</th>
                            <th class="text-center">Base Unit</th>
                            <th class="text-right">Current Cost</th>
                            <th class="text-right">Selling Price</th>
                            <th class="text-center">Rate Health</th>
                            <th class="text-center">Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${filtered.length ? filtered.map(p => {
            const margin = p.sellingPrice > 0 ? ((p.sellingPrice - p.costPrice) / p.sellingPrice * 100) : 0;
            let healthClass = 'status-ok';
            if (margin < 5) healthClass = 'status-low';
            if (margin < 0) healthClass = 'status-low'; // Profit alert

            return `
                                <tr>
                                    <td>
                                        <div class="flex-center gap-8">
                                            <span style="font-size:1.1rem;">${p.icon || this.getProductIcon(p.id)}</span>
                                            <div style="font-weight:700;">${p.name}</div>
                                        </div>
                                    </td>
                                    <td class="text-center" style="color:#64748b;">${p.unit || 'pc'}</td>
                                    <td class="text-right" style="font-weight:600;">Rs. ${(p.costPrice || 0).toFixed(2)}</td>
                                    <td class="text-right" style="font-weight:800; color:#2563eb;">Rs. ${(p.sellingPrice || 0).toFixed(2)}</td>
                                    <td class="text-center">
                                        <span class="status-badge ${healthClass}" style="font-size:0.65rem;">
                                            ${margin >= 0 ? margin.toFixed(1) + '% Margin' : 'LOSS!'}
                                        </span>
                                    </td>
                                    <td class="text-center" style="display:flex; gap:8px; justify-content:center;">
                                        <button class="btn-sm btn-icon" style="background:#f1f5f9;" onclick="InventoryManager.editProduct('${p.id}')">✏️ Edit</button>
                                        <button class="btn-sm btn-danger" style="background:#ef4444; color:white; border:none; padding:8px 12px; border-radius:6px; cursor:pointer; font-weight:700;" onclick="InventoryManager.deleteProduct('${p.id}')">🗑️ Delete</button>
                                    </td>
                                </tr>
                            `;
        }).join('') : `<tr><td colspan="6" class="text-center" style="padding:40px; color:#94a3b8;">No products matching your search</td></tr>`}
                    </tbody>
                </table>
            </div>
        `;

        const tableArea = document.getElementById('rateSheetTableArea');
        if (tableArea) tableArea.innerHTML = html;
    },

    // 6. ANALYTICS MODULE
    // 6. ANALYTICS MODULE - Advanced Deep-Dives
    renderAnalytics() {
        const content = document.getElementById('inventoryModuleContent');
        this.currentDate = CalendarManager.currentDate;

        const products = StorageManager.getProducts();
        const customCategories = StorageManager.getData('dairy_custom_categories') || [];
        const inventory = StorageManager.getInventoryByDate(this.currentDate) || { purchases: [] };
        const purchases = inventory.purchases || [];
        const sales = StorageManager.getSalesByDate(this.currentDate) || [];
        const stock = this.calculateFullStockState(this.currentDate);
        const milkProduct = products.find(p => p.id === 'milk');
        const milkCost = milkProduct?.costPrice || 0;

        // Filter Logic
        const filteredProducts = products.filter(p => !this.selectedAnalyticsCategory || p.category === this.selectedAnalyticsCategory || (this.selectedAnalyticsCategory === 'core' && (!p.category || p.category === 'core')));
        const filteredIds = filteredProducts.map(p => p.id);

        // 1. Calculate Category Cost (Pie Chart)
        const catCost = {};
        purchases.forEach(p => {
            const product = products.find(prod => prod.id === p.product);
            const cat = product?.category || 'core';
            if (!this.selectedAnalyticsCategory || cat === this.selectedAnalyticsCategory) {
                catCost[cat] = (catCost[cat] || 0) + (p.totalCost || 0);
            }
        });

        // 2. Calculate Item-wise Cost (for filtered items)
        const itemCost = {};
        purchases.forEach(p => {
            if (filteredIds.includes(p.product)) {
                itemCost[p.productName] = (itemCost[p.productName] || 0) + (p.totalCost || 0);
            }
        });

        // 3. Calculate Sales Distribution
        const catSales = {};
        const itemSales = {}; // Added to track per-item revenue
        let totalRevenue = 0;
        let totalCostOfSold = 0;
        sales.forEach(s => {
            (s.items || []).forEach(item => {
                const product = products.find(p => p.id === item.id);
                if (filteredIds.includes(item.id)) {
                    const cat = product?.category || 'core';
                    const revenue = item.quantity * item.price;

                    catSales[cat] = (catSales[cat] || 0) + revenue;
                    itemSales[item.id] = (itemSales[item.id] || 0) + revenue;

                    totalRevenue += revenue;
                    totalCostOfSold += item.quantity * (product?.costPrice || 0);
                }
            });
        });
        const totalProfit = totalRevenue - totalCostOfSold;

        // 4. Ranking for Sidebar (Leading Products by Profit)
        const rankedProducts = filteredProducts.map(p => {
            const s = stock[p.id] || { saleWorth: 0, profitWorth: 0 };
            return {
                id: p.id,
                name: p.name,
                icon: p.icon || this.getProductIcon(p.id),
                sales: s.saleWorth || 0,
                profit: s.profitWorth || 0,
                margin: p.sellingPrice > 0 ? ((p.sellingPrice - p.costPrice) / p.sellingPrice * 100) : 0
            };
        }).sort((a, b) => b.profit - a.profit).slice(0, 5);

        // 5. Build HTML
        let filtersHtml = `
            <div class="category-filter-bar master-filter-bar" style="margin-bottom: 20px;">
                <div class="filter-chip ${!this.selectedAnalyticsCategory ? 'active' : ''}" onclick="InventoryManager.filterAnalytics(null)">All Categories</div>
                <div class="filter-chip ${this.selectedAnalyticsCategory === 'core' ? 'active' : ''}" onclick="InventoryManager.filterAnalytics('core')">Core Items</div>
        `;
        customCategories.forEach(cat => {
            filtersHtml += `<div class="filter-chip ${this.selectedAnalyticsCategory === cat.id ? 'active' : ''}" onclick="InventoryManager.filterAnalytics('${cat.id}')">${cat.name}</div>`;
        });
        filtersHtml += `</div>`;

        // 6. Suggestion Section (AI-Powered)
        const suggestions = [];
        // High Margin Suggestions
        const highMarginProduct = products.sort((a, b) => {
            const marginA = a.sellingPrice > 0 ? (a.sellingPrice - a.costPrice) : 0;
            const marginB = b.sellingPrice > 0 ? (b.sellingPrice - b.costPrice) : 0;
            return marginB - marginA;
        })[0];
        if (highMarginProduct) {
            suggestions.push({
                type: 'profit',
                text: `<strong>Profit Tip:</strong> ${highMarginProduct.name} has the highest margin (Rs. ${(highMarginProduct.sellingPrice - highMarginProduct.costPrice).toFixed(2)}/unit). Focus on selling more of this!`
            });
        }
        // Stock/Demand Suggestions (Short at end of day logic)
        const lowStockProducts = products.filter(p => {
            const s = stock[p.id]?.closing || 0;
            return s < 5; // Simplified threshold
        });
        if (lowStockProducts.length > 0) {
            suggestions.push({
                type: 'demand',
                text: `<strong>Demand Alert:</strong> ${lowStockProducts.slice(0, 2).map(p => p.name).join(', ')} are running low. Restock soon to meet evening demand!`
            });
        }

        let suggestionsHtml = `
            <div class="analytics-suggestions-container" style="margin-bottom:25px;">
                ${suggestions.map(s => `
                    <div class="suggestion-bubble ${s.type}">
                        <span class="icon">${s.type === 'profit' ? '💰' : '📉'}</span>
                        <div class="message">${s.text}</div>
                    </div>
                `).join('')}
            </div>
        `;

        let summaryHtml = `
            <div class="dashboard-summary" style="margin-bottom:25px; display: grid; grid-template-columns: repeat(4, 1fr); gap: 15px;">
                <div class="summary-card" style="border-top: 4px solid #3b82f6;">
                    <div class="label">PURCHASE COST</div>
                    <div class="value">Rs. ${Math.round(Object.values(catCost).reduce((a, b) => a + b, 0)).toLocaleString()}</div>
                </div>
                <div class="summary-card" style="border-top: 4px solid #10b981;">
                    <div class="label">SALES REVENUE</div>
                    <div class="value">Rs. ${Math.round(totalRevenue).toLocaleString()}</div>
                </div>
                <div class="summary-card" style="border-top: 4px solid #8b5cf6;">
                    <div class="label">NET PROFIT</div>
                    <div class="value">Rs. ${Math.round(totalProfit).toLocaleString()}</div>
                </div>
                <div class="summary-card" style="border-top: 4px solid #f59e0b;">
                    <div class="label">AVG MARGIN</div>
                    <div class="value">${totalRevenue > 0 ? ((totalProfit / totalRevenue) * 100).toFixed(1) : 0}%</div>
                </div>
            </div>
        `;

        let mainHtml = `
            <div class="analytics-layout-modern">
                <div class="analytics-main-content">
                    <div class="analytics-grid" style="grid-template-columns: 1fr 1fr; gap: 20px;">
                        <div class="chart-card">
                            <h4>🍩 ${this.selectedAnalyticsCategory ? 'Product' : 'Category'} Profit Margin Distribution</h4>
                            <p style="font-size: 0.75rem; color: #64748b; margin-top: -10px; margin-bottom: 15px;">
                                ${this.selectedAnalyticsCategory ? 'Comparing products in this category' : 'Comparing core vs custom categories'}
                            </p>
                            <div class="chart-container" style="height: 350px;"><canvas id="marginPieChart"></canvas></div>
                        </div>
                        <div class="chart-card">
                            <h4>💰 ${this.selectedAnalyticsCategory ? 'Product' : 'Category'} Sales Mix</h4>
                            <p style="font-size: 0.75rem; color: #64748b; margin-top: -10px; margin-bottom: 15px;">Revenue contribution by item</p>
                            <div class="chart-container" style="height: 350px;"><canvas id="mixPieChart"></canvas></div>
                        </div>
                    </div>
                </div>
                
                <div class="analytics-sidebar-modern">
                    <div class="sidebar-block">
                        <h4>💎 Top Performers</h4>
                        <div class="ranked-list">
                            ${rankedProducts.map((p, idx) => `
                                <div class="rank-item">
                                    <div class="rank-num">${idx + 1}</div>
                                    <div class="rank-info">
                                        <span class="name">${p.name}</span>
                                        <span class="meta">${p.margin.toFixed(0)}% Margin</span>
                                    </div>
                                    <div class="rank-value">Rs. ${Math.round(p.profit)}</div>
                                </div>
                            `).join('')}
                        </div>
                    </div>

                    <div class="sidebar-block" style="margin-top:20px; background: #f0fdf4; border: 1px solid #bbf7d0;">
                        <h4 style="color: #166534;">🥛 Yield Factor Logic</h4>
                        <div style="font-size: 0.85rem; color: #14532d;">
                            <strong>Current Standard:</strong> 1.60<br>
                            It takes 1.60 KG of Milk to produce 1 KG of Yogurt.<br>
                            <hr style="margin: 10px 0; border: none; border-top: 1px dashed #86efac;">
                            Milk Cost: Rs. ${milkCost.toFixed(2)}/KG<br>
                            <strong>Linked Yogurt Cost:</strong> Rs. ${(milkCost * 1.60).toFixed(2)}/KG
                        </div>
                    </div>
                </div>
            </div>
        `;

        content.innerHTML = filtersHtml + suggestionsHtml + summaryHtml + mainHtml;

        // Initialize Charts
        setTimeout(() => {
            this.initAnalyticsCharts({ catCost, catSales, itemSales, totalRevenue, totalProfit });
        }, 100);
    },

    filterAnalytics(catId) {
        this.selectedAnalyticsCategory = catId;
        this.renderAnalytics();
    },

    initAnalyticsCharts(data) {
        const products = StorageManager.getProducts();
        const customCategories = StorageManager.getData('dairy_custom_categories') || [];
        const colors = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#ec4899'];
        const isFiltered = !!this.selectedAnalyticsCategory;

        // 1. Margin Pie Chart (Category or Product Margins)
        let marginData = [];
        let marginLabels = [];

        if (isFiltered) {
            // Product-wise margins in this category
            const catProds = products.filter(p => (p.category || 'core') === this.selectedAnalyticsCategory);
            catProds.forEach(p => {
                const margin = p.sellingPrice > 0 ? ((p.sellingPrice - p.costPrice) / p.sellingPrice * 100) : 0;
                if (margin > 0) {
                    marginLabels.push(p.name);
                    marginData.push(margin);
                }
            });
        } else {
            // Category-wise aggregate margins
            const categories = [{ id: 'core', name: 'Core Items' }, ...customCategories];
            categories.forEach(cat => {
                const catProds = products.filter(p => (p.category || 'core') === cat.id);
                let totalCost = 0, totalSale = 0;
                catProds.forEach(p => {
                    totalCost += (p.costPrice || 0);
                    totalSale += (p.sellingPrice || 0);
                });
                const margin = totalSale > 0 ? ((totalSale - totalCost) / totalSale * 100) : 0;
                if (margin > 0) {
                    marginLabels.push(cat.name);
                    marginData.push(margin);
                }
            });
        }

        const marginCtx = document.getElementById('marginPieChart');
        if (marginCtx && marginData.length > 0) {
            new Chart(marginCtx, {
                type: 'pie',
                data: {
                    labels: marginLabels,
                    datasets: [{
                        data: marginData,
                        backgroundColor: colors
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 10 } } },
                        tooltip: { callbacks: { label: (ctx) => `${ctx.label}: ${ctx.raw.toFixed(1)}% Margin` } }
                    }
                }
            });
        }

        // 2. Sales Mix Pie Chart (Revenue Contribution)
        let mixData = [];
        let mixLabels = [];

        if (isFiltered) {
            // Item-wise potential revenue in category (based on sales data passed)
            const productsInCat = products.filter(p => (p.category || 'core') === this.selectedAnalyticsCategory);
            productsInCat.forEach(p => {
                const revenue = data.itemSales[p.id] || 0;
                if (revenue > 0) {
                    mixLabels.push(p.name);
                    mixData.push(revenue);
                }
            });
        } else {
            // Category-wise sales contribution
            Object.entries(data.catSales).forEach(([catId, rev]) => {
                const catName = catId === 'core' ? 'Core Items' : (customCategories.find(c => c.id === catId)?.name || catId);
                mixLabels.push(catName);
                mixData.push(rev);
            });
        }

        const mixCtx = document.getElementById('mixPieChart');
        if (mixCtx && mixData.length > 0) {
            new Chart(mixCtx, {
                type: 'pie',
                data: {
                    labels: mixLabels,
                    datasets: [{
                        data: mixData,
                        backgroundColor: colors.slice().reverse()
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 10 } } },
                        tooltip: { callbacks: { label: (ctx) => `${ctx.label}: Rs. ${Math.round(ctx.raw).toLocaleString()}` } }
                    }
                }
            });
        }
    },


    // --- New Hifi Calculation Setups ---
    setupMilkCalc() {
        const rateIn = document.getElementById('milkConvRate');
        const qtyIn = document.getElementById('mQtyMann');
        const costIn = document.getElementById('mCostMann');
        const kgOut = document.getElementById('mCalculatedKG');
        const costKgOut = document.getElementById('mCalculatedCostKG');
        const totalOut = document.getElementById('mTotalBill');

        const calc = () => {
            const rate = parseFloat(rateIn.value) || 0;
            const qty = parseFloat(qtyIn.value) || 0;
            const cost = parseFloat(costIn.value) || 0;

            const kg = qty * rate;
            const total = qty * cost;
            const costKg = kg > 0 ? (total / kg) : 0;

            kgOut.value = kg.toFixed(2);
            costKgOut.value = costKg.toFixed(2);
            totalOut.textContent = Math.round(total).toLocaleString();
        };

        rateIn?.addEventListener('input', calc);
        qtyIn?.addEventListener('input', calc);
        costIn?.addEventListener('input', calc);
    },

    setupYogurtCalc() {
        const radioKg = document.querySelector('input[name="yMilkUnit"][value="kg"]');
        const radioMann = document.querySelector('input[name="yMilkUnit"][value="mann"]');
        const milkIn = document.getElementById('yMilkUsed');
        const milkLabel = document.getElementById('yMilkLabel');
        const convOut = document.getElementById('yCalculatedMann');
        const convLabel = document.getElementById('yConvLabel');
        const prodIn = document.getElementById('yProduced');
        const kgOut = document.getElementById('yCalculatedKG');
        const yieldOut = document.getElementById('yYieldFactor');

        const calc = () => {
            const isKgMode = document.querySelector('input[name="yMilkUnit"]:checked').value === 'kg';
            const milkVal = parseFloat(milkIn.value) || 0;
            const prodVal = parseFloat(prodIn.value) || 0; // Kundayy

            milkLabel.textContent = isKgMode ? 'Milk Used (KG):' : 'Milk Used (Mann):';
            convLabel.textContent = isKgMode ? '= Mann:' : '= KG:';

            let milkKg = 0;
            if (isKgMode) {
                milkKg = milkVal;
                convOut.value = (milkVal / 40).toFixed(2);
            } else {
                milkKg = milkVal * 40;
                convOut.value = milkKg.toFixed(2);
            }

            const yogurtKg = prodVal * 5; // 1 Kundayy = 5 KG
            kgOut.value = yogurtKg.toFixed(2);

            const yieldFactor = yogurtKg > 0 ? (milkKg / yogurtKg) : 0;
            yieldOut.textContent = yieldFactor.toFixed(2);
        };

        radioKg?.addEventListener('change', calc);
        radioMann?.addEventListener('change', calc);
        milkIn?.addEventListener('input', calc);
        prodIn?.addEventListener('input', calc);
    },

    setupEggsCalc() {
        const rateIn = document.getElementById('eConvRate');
        const qtyIn = document.getElementById('eQtyCrates');
        const billIn = document.getElementById('eTotalBill');
        const pcsOut = document.getElementById('eTotalPieces');
        const costOut = document.getElementById('eCostPc');

        const calc = () => {
            const rate = parseFloat(rateIn.value) || 0;
            const qty = parseFloat(qtyIn.value) || 0;
            const bill = parseFloat(billIn.value) || 0;

            const totalPcs = Math.round(qty * rate);
            const costPc = totalPcs > 0 ? (bill / totalPcs) : 0;

            pcsOut.textContent = totalPcs;
            costOut.textContent = costPc.toFixed(2);
        };

        rateIn?.addEventListener('input', calc);
        qtyIn?.addEventListener('input', calc);
        billIn?.addEventListener('input', calc);
    },

    // --- New Hifi Submission Handlers ---
    addHifiMilk() {
        const supplierId = document.getElementById('commonPurchaseSupplier').value;
        const supplierSelect = document.getElementById('commonPurchaseSupplier');
        const vendor = supplierSelect.options[supplierSelect.selectedIndex]?.text.split(' (')[0] || 'Unknown Supplier';

        const convRate = parseFloat(document.getElementById('milkConvRate').value);
        const qtyMann = parseFloat(document.getElementById('mQtyMann').value);
        const costMann = parseFloat(document.getElementById('mCostMann').value);
        const type = document.querySelector('input[name="milkType"]:checked').value;

        if (!supplierId || !qtyMann || !costMann) {
            showToast('Please fill all supplier and quantity fields', 'error');
            return;
        }

        const qtyKG = qtyMann * convRate;
        const totalCost = qtyMann * costMann;
        const costKG = totalCost / qtyKG;

        const purchase = {
            id: StorageManager.generateId('PURCH'),
            product: 'milk',
            productName: `Fresh Milk (${type === 'contractor' ? 'Contract' : 'Market'})`,
            supplierId: supplierId,
            vendor: vendor,
            quantity: qtyKG,
            cost: costKG,
            totalCost: totalCost,
            time: StorageManager.formatTime(),
            details: { qtyMann, costMann, convRate, type }
        };

        this.savePurchase(purchase);
    },

    addHifiYogurt() {
        const milkIn = document.getElementById('yMilkUsed');
        const prodIn = document.getElementById('yProduced');
        const isKgMode = document.querySelector('input[name="yMilkUnit"]:checked').value === 'kg';

        const milkVal = parseFloat(milkIn.value) || 0;
        const prodVal = parseFloat(prodIn.value) || 0;

        if (!milkVal || !prodVal) {
            showToast('Please enter milk used and kundayy produced', 'error');
            return;
        }

        const milkKg = isKgMode ? milkVal : (milkVal * 40);
        const yogurtKg = prodVal * 5;

        // 1. Deduct Milk
        const deduction = {
            id: StorageManager.generateId('DEDUCT'),
            product: 'milk',
            productName: 'Milk for Yogurt',
            quantity: -milkKg,
            cost: 0,
            totalCost: 0,
            paidAmt: 0,
            time: StorageManager.formatTime(),
            isDeduction: true
        };

        // 2. Add Yogurt
        const milkProduct = StorageManager.getProductById('milk');
        const milkCost = milkProduct?.costPrice || 0;
        const productionCost = milkCost * 1.60; // Linked Yield Cost

        const production = {
            id: StorageManager.generateId('PROD'),
            product: 'yogurt',
            productName: 'Yogurt (Production)',
            quantity: yogurtKg,
            cost: productionCost,
            totalCost: yogurtKg * productionCost,
            paidAmt: 0,
            time: StorageManager.formatTime(),
            details: { milkUsedKg: milkKg, yieldFactor: 1.60 }
        };

        const inventory = StorageManager.getInventoryByDate(this.currentDate);
        if (!inventory.purchases) inventory.purchases = [];
        inventory.purchases.push(deduction);
        inventory.purchases.push(production);
        StorageManager.saveInventoryForDate(this.currentDate, inventory);

        showToast('Yogurt production recorded', 'success');

        // Use integrated Quick Rate modal
        setTimeout(() => {
            this.showQuickRateUpdate('yogurt', 0); // Production cost handling
        }, 300);
    },

    addHifiEggs() {
        const supplierId = document.getElementById('commonPurchaseSupplier').value;
        const supplierSelect = document.getElementById('commonPurchaseSupplier');
        const vendor = supplierSelect.options[supplierSelect.selectedIndex]?.text.split(' (')[0] || 'Unknown Supplier';

        const crates = parseFloat(document.getElementById('eQtyCrates').value);
        const bill = parseFloat(document.getElementById('eTotalBill').value);
        const rate = parseFloat(document.getElementById('eConvRate').value);

        if (!supplierId || !crates || !bill) {
            showToast('Please fill all fields', 'error');
            return;
        }

        const totalPcs = crates * rate;
        const purchase = {
            id: StorageManager.generateId('PURCH'),
            product: 'eggs',
            productName: `Fresh Eggs (${crates} Crates)`,
            supplierId: supplierId,
            vendor: vendor,
            quantity: totalPcs,
            cost: bill / totalPcs,
            totalCost: bill,
            time: StorageManager.formatTime()
        };

        this.savePurchase(purchase);
    },

    addHifiGeneral() {
        const supplierId = document.getElementById('commonPurchaseSupplier').value;
        const supplierSelect = document.getElementById('commonPurchaseSupplier');
        const vendor = supplierSelect.options[supplierSelect.selectedIndex]?.text.split(' (')[0] || 'Unknown Supplier';

        const name = document.getElementById('gName').value;
        const qty = parseFloat(document.getElementById('gQty').value);
        const cost = parseFloat(document.getElementById('gCost').value);
        const sale = parseFloat(document.getElementById('gSale').value);

        if (!supplierId || !name || !qty || !cost) {
            showToast('Please fill all required fields', 'error');
            return;
        }

        const purchase = {
            id: StorageManager.generateId('PURCH'),
            product: name.toLowerCase().replace(/\s+/g, '-'),
            productName: name,
            supplierId: supplierId,
            vendor: vendor,
            quantity: qty,
            cost: cost,
            totalCost: qty * cost,
            time: StorageManager.formatTime()
        };

        // If it's a new product, add it to the system
        const products = StorageManager.getProducts();
        if (!products.some(p => p.name.toLowerCase() === name.toLowerCase())) {
            products.push({
                id: purchase.product,
                name: name,
                unit: document.getElementById('gUnit').value || 'pc',
                category: 'core',
                costPrice: cost,
                sellingPrice: sale || (cost * 1.2)
            });
            StorageManager.saveData('dairy_products', products);
        }

        this.savePurchase(purchase);
    },

    savePurchase(purchase) {
        const inventory = StorageManager.getInventoryByDate(this.currentDate);
        if (!inventory.purchases) inventory.purchases = [];
        inventory.purchases.push(purchase);
        StorageManager.saveInventoryForDate(this.currentDate, inventory);

        // Notify other modules (like Suppliers) that a purchase was made
        document.dispatchEvent(new CustomEvent('data-synced', { detail: { key: 'inventory' } }));

        // Also update product config cost rate
        const products = StorageManager.getProducts();
        const pIdx = products.findIndex(p => p.id === purchase.product);
        if (pIdx >= 0) {
            products[pIdx].costPrice = purchase.cost;
            StorageManager.saveData('dairy_products', products);
        }

        showToast('Stock recorded successfully', 'success');

        // Use integrated Quick Rate modal
        setTimeout(() => {
            this.showQuickRateUpdate(purchase.product, purchase.cost);
        }, 300);
    },

    // --- CORE LOGIC & OPERATIONS ---

    calculateFullStockState(date) {
        const inventory = StorageManager.getInventoryByDate(date) || { openingStock: {}, purchases: [] };
        const sales = StorageManager.getSalesByDate(date) || [];
        const products = StorageManager.getProducts();

        const state = {};

        // Find Milk for Yogurt Costing
        const milkProduct = products.find(p => p.id === 'milk');
        let milkCost = milkProduct?.costPrice || 0;

        // EMERGENCY: If cost is 0, recover from history
        if (milkCost === 0) {
            const allInventory = StorageManager.getData('dairy_inventory') || [];
            // Sort by date descending and find latest purchase with cost
            const sorted = allInventory.sort((a, b) => b.date.localeCompare(a.date));
            for (const inv of sorted) {
                const milkPurch = (inv.purchases || []).find(purch => purch.product === 'milk' && purch.cost > 0);
                if (milkPurch) {
                    milkCost = milkPurch.cost;
                    break;
                }
            }
        }

        products.forEach(p => {
            let currentCost = p.costPrice || 0;

            // Dynamic Yogurt Cost Linkage (Yield Factor: 1.60 as per user requirement)
            if (p.id === 'yogurt' && milkCost > 0) {
                // USER Request: "YOGURT IS ASSOCIATED WITH MILK... COST OF YOUGUT WOULD BE MULTIPLY THE COST OF MILK WITH YIELD FACTOR"
                // One 1.60 KG of Milk makes 1 KG of Yogurt.
                const yieldMultiplier = 1.60;
                currentCost = milkCost * yieldMultiplier;
            }

            state[p.id] = {
                opening: inventory.openingStock[p.id] || 0,
                openingCostWorth: 0,
                openingSaleWorth: 0,
                openingProfit: 0,
                purchase: 0,
                purchaseCostWorth: 0,
                purchaseSaleWorth: 0,
                purchaseProfit: 0,
                sale: 0,
                closing: 0,
                costPrice: currentCost,
                sellingPrice: p.sellingPrice || 0,
                profitPerUnit: (p.sellingPrice || 0) - currentCost
            };

            // Pre-calculate Opening Worths
            state[p.id].openingCostWorth = state[p.id].opening * currentCost;
            state[p.id].openingSaleWorth = state[p.id].opening * state[p.id].sellingPrice;
            state[p.id].openingProfit = state[p.id].openingSaleWorth - state[p.id].openingCostWorth;
        });

        // Total Milk Needed for Yogurt Production
        let milkUsedForYogurt = 0;
        let milkCostUsedForYogurt = 0;
        const yieldMultiplier = 1.60;

        // Add Purchases & Calculate Production Deductions
        (inventory.purchases || []).forEach(purch => {
            if (state[purch.product]) {
                // SKIP DEDUCTION RECORDS: Our auto-linkage below handles this automatically.
                // This prevents the "Double Deduction" bug (320 - 80 - 80 = 160).
                if (purch.isDeduction) return;

                state[purch.product].purchase += purch.quantity;
                state[purch.product].purchaseCostWorth += (purch.totalCost || (purch.quantity * purch.cost));

                // TRACK INTERNAL PRODUCTION: If Yogurt is "purchased" (produced), it consumes Milk
                if (purch.product === 'yogurt' && state['milk']) {
                    const consumption = purch.quantity * yieldMultiplier;
                    const cCost = consumption * milkCost;
                    milkUsedForYogurt += consumption;
                    milkCostUsedForYogurt += cCost;
                }

                // Only update cost rate if it's a valid positive cost
                if (purch.cost > 0 && (purch.product !== 'yogurt')) {
                    state[purch.product].costPrice = purch.cost;
                    state[purch.product].profitPerUnit = state[purch.product].sellingPrice - purch.cost;
                }
            }
        });

        // ADJUST MILK PURCHASE VALUATION (The "Actual View")
        // Subtract the milk used for production from the "Purchases for Sale" view
        if (state['milk']) {
            state['milk'].purchase -= milkUsedForYogurt;
            state['milk'].purchaseCostWorth -= milkCostUsedForYogurt;

            // DO NOT add to state['milk'].sale here. 
            // Since we already subtracted 'milkUsedForYogurt' from 'purchase', 
            // adding it to 'sale' would cause a double deduction in the closing stock.
        }

        // Subtract Sales (Customer Transactions)
        sales.forEach(s => {
            (s.items || []).forEach(item => {
                const prodId = item.product || item.id;
                if (state[prodId]) {
                    state[prodId].sale += item.quantity;
                }
            });
        });

        // Calc Closing & Summary Worth
        Object.keys(state).forEach(id => {
            const s = state[id];

            // Re-calculate Purchase Sale Worth based on actual selling price
            // This now reflects the NET "For Sale" portion for items like Milk
            s.purchaseSaleWorth = s.purchase * s.sellingPrice;
            s.purchaseProfit = s.purchaseSaleWorth - s.purchaseCostWorth;

            s.closing = s.opening + s.purchase - s.sale;
            s.costWorth = s.closing * s.costPrice;
            s.saleWorth = s.closing * s.sellingPrice;
            s.profitWorth = s.saleWorth - s.costWorth;
        });

        return state;
    },

    updateOpening(productId, val) {
        const inventory = StorageManager.getInventoryByDate(this.currentDate) || StorageManager.createInventoryForDate(this.currentDate);
        inventory.openingStock[productId] = parseFloat(val) || 0;
        StorageManager.saveInventoryForDate(this.currentDate, inventory);
        showToast('Opening stock updated', 'success');
    },

    applyPreviousClosing() {
        const prevDate = CalendarManager.getPreviousDate(this.currentDate);
        const prevState = this.calculateFullStockState(prevDate);
        const inventory = StorageManager.getInventoryByDate(this.currentDate) || StorageManager.createInventoryForDate(this.currentDate);

        let count = 0;
        Object.keys(prevState).forEach(id => {
            inventory.openingStock[id] = prevState[id].closing;
            count++;
        });

        StorageManager.saveInventoryForDate(this.currentDate, inventory);
        showToast(`Pulled opening data for ${count} products`, 'success');
        this.renderModule('opening-inventory');
    },

    openPurchaseModal() {
        const modal = document.getElementById('stockEntryModal');
        const prodSelect = document.getElementById('purchaseProduct');
        const suppSelect = document.getElementById('stockEntrySupplier');

        // Populate products
        const products = StorageManager.getProducts();
        prodSelect.innerHTML = '<option value="">Select Product...</option>' +
            products.map(p => `<option value="${p.id}" data-rate="${p.costPrice || 0}">${p.name}</option>`).join('');

        // Populate suppliers
        const suppliers = StorageManager.getSuppliers();
        suppSelect.innerHTML = '<option value="">Select Supplier...</option>' +
            suppliers.map(s => `<option value="${s.id}">${s.name}</option>`).join('');

        // Form logic
        prodSelect.addEventListener('change', () => {
            const opt = prodSelect.selectedOptions[0];
            if (opt) {
                const rate = opt.dataset.rate;
                const rateInput = document.getElementById('stockEntryRate');
                if (rateInput) rateInput.value = rate;
            }
        });

        document.getElementById('stockEntryForm').reset();
        document.getElementById('stockEntryId').value = '';
        modal.style.display = 'flex';
    },

    saveStockEntry() {
        const prodId = document.getElementById('purchaseProduct').value;
        const qty = parseFloat(document.getElementById('stockEntryQty').value);
        const rate = parseFloat(document.getElementById('stockEntryRate').value);
        const paid = parseFloat(document.getElementById('stockEntryPaid').value) || 0;
        const suppId = document.getElementById('stockEntrySupplier').value;
        const paymentType = document.getElementById('stockEntryPaymentType').value;

        if (!prodId || isNaN(qty) || isNaN(rate)) return showToast('Please fill required fields', 'error');

        let paidAmt = paid;
        if (paymentType === 'cash' && paid === 0) {
            paidAmt = qty * rate;
        }

        const product = StorageManager.getProducts().find(p => p.id === prodId);
        const inventory = StorageManager.getInventoryByDate(this.currentDate) || StorageManager.createInventoryForDate(this.currentDate);

        const purchase = {
            id: StorageManager.generateId('PURCH'),
            product: prodId,
            productName: product.name,
            quantity: qty,
            cost: rate,
            totalCost: qty * rate,
            paidAmt: paidAmt,
            supplierId: suppId,
            date: this.currentDate,
            time: StorageManager.formatTime()
        };

        if (!inventory.purchases) inventory.purchases = [];
        inventory.purchases.push(purchase);
        StorageManager.saveInventoryForDate(this.currentDate, inventory);

        // Also update product config cost rate
        const products = StorageManager.getProducts();
        const pIdx = products.findIndex(p => p.id === prodId);
        if (pIdx >= 0) {
            products[pIdx].costPrice = rate;
            StorageManager.saveData('dairy_products', products);
        }

        document.getElementById('stockEntryModal').style.display = 'none';
        showToast('Stock purchase recorded', 'success');
        this.renderModule('purchases');
    },

    deletePurchase(id) {
        if (!confirm('Delete this purchase record?')) return;
        const inventory = StorageManager.getInventoryByDate(this.currentDate);
        inventory.purchases = inventory.purchases.filter(p => p.id !== id);
        StorageManager.saveInventoryForDate(this.currentDate, inventory);
        showToast('Purchase removed', 'success');
        this.renderModule('purchases');
    },

    openNewProductModal() {
        const modal = document.getElementById('inventoryProductModal');
        document.getElementById('invProdForm').reset();
        document.getElementById('invProdId').value = '';
        document.getElementById('invProductModalTitle').textContent = 'Add New Product';

        // Populate Categories
        const cats = StorageManager.getData('dairy_custom_categories') || [];
        const select = document.getElementById('invProdCategory');
        select.innerHTML = '<option value="core">🥛 Core Products</option>' +
            cats.map(c => `<option value="${c.id}">${c.icon || '📁'} ${c.name}</option>`).join('');

        modal.style.display = 'flex';
    },

    editProduct(id) {
        const p = StorageManager.getProducts().find(p => p.id === id);
        if (!p) return;

        this.openNewProductModal();
        const titleEl = document.getElementById('invProductModalTitle');
        if (titleEl) titleEl.textContent = 'Edit Product & Rates';

        document.getElementById('invProdId').value = p.id;
        document.getElementById('invProdName').value = p.name;
        document.getElementById('invProdCategory').value = p.category || 'core';
        document.getElementById('invProdUnit').value = p.unit || 'KG';
        document.getElementById('invProdIcon').value = p.icon || '📦';

        // Current values
        const oldPrice = p.sellingPrice || 0;
        const currentCost = p.costPrice || 0;

        document.getElementById('invProdCost').value = currentCost;

        // Add Previous Rate Display
        let prevRateEl = document.getElementById('prevRateDisplay');
        if (!prevRateEl) {
            const priceInput = document.getElementById('invProdPrice');
            if (priceInput) {
                const container = priceInput.parentElement;
                prevRateEl = document.createElement('div');
                prevRateEl.id = 'prevRateDisplay';
                prevRateEl.style = "font-size: 0.8em; color: #64748b; margin-top: 4px; font-weight: 600;";
                container.appendChild(prevRateEl);
            }
        }
        if (prevRateEl) prevRateEl.innerHTML = `Previous Rate: Rs. ${oldPrice.toFixed(2)}`;

        document.getElementById('invProdPrice').value = oldPrice;

        // Margin Logic
        this.injectMarginAnalysis(currentCost, oldPrice);

        // Auto-update margin on price change
        const costInput = document.getElementById('invProdCost');
        const priceInput = document.getElementById('invProdPrice');

        if (costInput && priceInput) {
            const updateTrigger = () => {
                this.injectMarginAnalysis(parseFloat(costInput.value) || 0, parseFloat(priceInput.value) || 0);
            };
            costInput.oninput = updateTrigger;
            priceInput.oninput = updateTrigger;
        }
    },

    injectMarginAnalysis(cost, price) {
        const form = document.getElementById('invProdForm');
        if (!form) return;

        let marginEl = document.getElementById('rateMarginAnalysis');
        if (!marginEl) {
            marginEl = document.createElement('div');
            marginEl.id = 'rateMarginAnalysis';
            marginEl.style.marginBottom = '15px';
            const actions = form.querySelector('.form-actions');
            if (actions) form.insertBefore(marginEl, actions);
            else form.appendChild(marginEl);
        }

        const margin = price > 0 ? ((price - cost) / price * 100) : 0;
        let badgeClass = 'margin-good';
        if (margin < 5) badgeClass = 'margin-danger';
        else if (margin < 15) badgeClass = 'margin-warning';

        marginEl.innerHTML = `
            <div class="margin-analysis">
                <div style="font-weight:600; color:#1e293b;">Projected Margin:</div>
                <div class="margin-badge ${badgeClass}">${margin.toFixed(1)}%</div>
            </div>
        `;
    },

    saveProduct() {
        const id = document.getElementById('invProdId').value;
        const name = document.getElementById('invProdName').value;
        const cat = document.getElementById('invProdCategory').value;
        const unit = document.getElementById('invProdUnit').value;
        const icon = document.getElementById('invProdIcon').value;
        const cost = parseFloat(document.getElementById('invProdCost').value) || 0;
        const price = parseFloat(document.getElementById('invProdPrice').value) || 0;

        let products = StorageManager.getProducts();
        const newId = id || 'prod-' + Date.now();
        const prodData = { id: newId, name, category: cat, unit, icon, costPrice: cost, sellingPrice: price };

        if (!id) {
            products.push(prodData);
        } else {
            const idx = products.findIndex(p => p.id === id);
            products[idx] = prodData;
        }

        StorageManager.saveData('dairy_products', products);
        document.getElementById('inventoryProductModal').style.display = 'none';
        showToast('Product configuration saved', 'success');
        this.filterRateSheet();
    },

    showQuickRateUpdate(productId, cost) {
        const p = StorageManager.getProducts().find(p => p.id === productId);
        if (!p) return;

        const prevPrice = p.sellingPrice || 0;

        // Remove existing if any
        const existing = document.getElementById('quickRateModalContainer');
        if (existing) existing.remove();

        const container = document.createElement('div');
        container.id = 'quickRateModalContainer';
        container.innerHTML = `
            <div class="modal-backdrop-dark" id="quickRateBackdrop"></div>
            <div class="quick-rate-modal">
                <div class="quick-rate-header">
                    <h3>Update Selling Price</h3>
                    <div style="color:#64748b; font-size:0.85em; margin-top:4px;">${p.name}</div>
                </div>

                <div class="quick-rate-stats">
                    <div class="stat-box">
                        <div class="label">NEW COST</div>
                        <div class="value">Rs. ${cost.toFixed(2)}</div>
                    </div>
                    <div class="stat-box">
                        <div class="label">PREVIOUS RATE</div>
                        <div class="value">Rs. ${prevPrice.toFixed(2)}</div>
                    </div>
                </div>

                <div class="form-group-modern">
                    <label>NEW SELLING PRICE</label>
                    <input type="number" id="newQuickRate" value="${prevPrice}" step="0.01" autofocus>
                </div>

                <div id="quickMarginPanel" class="margin-panel">
                    <!-- Margin analysis injected here -->
                </div>

                <div style="display:flex; gap:10px; margin-top:20px;">
                    <button class="btn-secondary" style="flex:1;" id="skipQuickRate">Skip Update</button>
                    <button class="btn-primary" style="flex:1;" id="saveQuickRate">Confirm Rate</button>
                </div>
            </div>
        `;
        document.body.appendChild(container);

        const input = document.getElementById('newQuickRate');
        const marginPanel = document.getElementById('quickMarginPanel');

        const updateAnalysis = () => {
            const newPrice = parseFloat(input.value) || 0;
            const profit = newPrice - cost;
            const margin = newPrice > 0 ? (profit / newPrice * 100) : 0;

            marginPanel.innerHTML = `
                <div class="margin-row">
                    <span class="label">Profit per Unit:</span>
                    <span class="value" style="color:${profit >= 0 ? '#166534' : '#991b1b'}">Rs. ${profit.toFixed(2)}</span>
                </div>
                <div class="margin-row">
                    <span class="label">Profit Margin:</span>
                    <span class="value">${margin.toFixed(1)}%</span>
                </div>
            `;
        };

        input.addEventListener('input', updateAnalysis);
        updateAnalysis(); // Initial run

        document.getElementById('skipQuickRate').onclick = () => {
            container.remove();
            this.renderModule('purchases');
        };

        document.getElementById('saveQuickRate').onclick = () => {
            const newRate = parseFloat(input.value) || 0;
            if (newRate <= 0) return showToast('Please enter a valid selling price', 'error');

            const products = StorageManager.getProducts();
            const idx = products.findIndex(item => item.id === productId);
            if (idx >= 0) {
                products[idx].sellingPrice = newRate;
                StorageManager.saveData('dairy_products', products);
                showToast(`New rate for ${p.name} set to Rs. ${newRate}`, 'success');
            }
            container.remove();
            this.renderModule('purchases');
        };
    },

    endDay() {
        if (!confirm('This will lock today\'s transactions and carry forward stock to tomorrow. Continue?')) return;

        const state = this.calculateFullStockState(this.currentDate);
        const nextDate = CalendarManager.getNextDate(this.currentDate);
        const nextInventory = StorageManager.getInventoryByDate(nextDate) || StorageManager.createInventoryForDate(nextDate);

        Object.keys(state).forEach(id => {
            nextInventory.openingStock[id] = state[id].closing;
        });

        StorageManager.saveInventoryForDate(nextDate, nextInventory);

        // Mark today as closed (optional flag)
        const currentInv = StorageManager.getInventoryByDate(this.currentDate);
        currentInv.isClosed = true;
        StorageManager.saveInventoryForDate(this.currentDate, currentInv);

        showToast('Day closed! Stock carried forward to ' + nextDate, 'success');

        // Move to next day
        CalendarManager.navigateDay(1);
    },

    // Compatibility helpers
    deleteProduct(id) {
        if (confirm('Delete this product permanently? It will be removed from POS and all lists.')) {
            let products = StorageManager.getProducts();
            products = products.filter(p => p.id !== id);
            StorageManager.saveData('dairy_products', products);
            showToast('Product deleted', 'success');
            const activeModule = document.querySelector('#inventoryTab .sidebar-item.active')?.dataset.module || 'dashboard';
            this.renderModule(activeModule);
        }
    },

    // Compatibility alias for rollover.js
    calculateCurrentStock(date) {
        const state = this.calculateFullStockState(date);
        const stock = {};
        Object.keys(state).forEach(id => stock[id] = state[id].closing);
        return stock;
    },

    // --- Button Fixes for Purchases Module ---
    openAddProductModal() {
        const modal = document.getElementById('individualProductModal');
        if (modal) {
            modal.style.display = 'flex';
            const form = document.getElementById('indProdForm');
            if (form) form.reset();
            document.getElementById('indProdName')?.focus();
        } else {
            showToast('Add Product Modal not found', 'error');
        }
    },

    openCategoryModal() {
        const modal = document.getElementById('categoryModal');
        if (modal) {
            modal.style.display = 'flex';
            if (typeof CategoryManager !== 'undefined') {
                CategoryManager.renderCategories();
            }
        } else {
            showToast('Category Modal not found', 'error');
        }
    },

    // Populate supplier dropdowns for other modules
    populateSupplierDropdowns(selectorId) {
        const suppliers = StorageManager.getSuppliers();
        let html = '<option value="">Select Supplier...</option>';
        suppliers.forEach(s => {
            html += `<option value="${s.id}">${s.name} (${s.category || 'General'})</option>`;
        });

        if (selectorId) {
            const select = document.getElementById(selectorId);
            if (select) select.innerHTML = html;
        } else {
            // Populate all known supplier selects
            const selects = [
                'stockEntrySupplier',
                'milkPurchaseSupplier',
                'eggsPurchaseSupplier',
                'breakfastPurchaseSupplier',
                'commonPurchaseSupplier'
            ];
            selects.forEach(id => {
                const el = document.getElementById(id);
                if (el) el.innerHTML = html;
            });
        }
    }
};

// Initialize on load
document.addEventListener('DOMContentLoaded', () => {
    // InventoryManager.initialize() is called by app.js initializeApp()
});
