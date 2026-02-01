// ===== Redesigned ERP: Payables & Supplier Management System =====

const SuppliersManager = {
    activeModule: 'daily-bills',
    activeTabs: {
        'daily-bills': 'today',
        'monthly-ledger': 'ledger',
        'total-payables': 'statement',
        'supplier-management': 'list'
    },
    selectedSupplierId: null,
    activePayablesTab: 'category', // 'category' or 'supplier'
    editingPayments: {}, // Track which row is currently being edited

    initialize() {
        this.setupSidebar();
        this.renderModule();

        // Listen for data syncs
        document.addEventListener('data-synced', (e) => {
            const activeTab = document.querySelector('.tab-btn.active')?.dataset.tab;
            if (activeTab === 'suppliers') {
                this.renderModule();
            }
        });

        // Listen for global date changes
        document.addEventListener('date-changed', () => {
            if (this.activeModule === 'daily-bills') {
                this.renderModule();
            }
        });
    },

    setupSidebar() {
        const sidebarItems = document.querySelectorAll('.sidebar-item');
        sidebarItems.forEach(item => {
            item.addEventListener('click', () => {
                sidebarItems.forEach(i => i.classList.remove('active'));
                item.classList.add('active');
                this.activeModule = item.dataset.module;
                this.renderModule();
            });
        });
    },

    renderModule() {
        const contentArea = document.getElementById('moduleContent');
        if (!contentArea) return;

        switch (this.activeModule) {
            case 'daily-bills':
                this.renderDailyBillsModule(contentArea);
                break;
            case 'monthly-ledger':
                this.renderMonthlyLedgerModule(contentArea);
                break;
            case 'total-payables':
                this.renderTotalPayablesModule(contentArea);
                break;
            case 'supplier-management':
                this.renderSupplierManagementModule(contentArea);
                break;
            default:
                contentArea.innerHTML = '<p class="placeholder-text">Module not found.</p>';
        }
    },

    // --- SHARED UI HELPERS ---
    createHeader(title, tabs = []) {
        let tabsHtml = '';
        if (tabs.length > 0) {
            tabsHtml = `
                <div class="module-tabs">
                    ${tabs.map(tab => `
                        <button class="tab-btn-modern ${this.activeTabs[this.activeModule] === tab.id ? 'active' : ''}" 
                                onclick="SuppliersManager.switchTab('${tab.id}')">
                            ${tab.label}
                        </button>
                    `).join('')}
                </div>
            `;
        }

        return `
            <div class="module-header">
                <div class="module-title">${title}</div>
                <div style="display: flex; gap: 15px; align-items: center;">
                    ${tabsHtml}
                    <button class="btn-icon-modern close-panel" onclick="SuppliersManager.closeModule()" title="Close">×</button>
                </div>
            </div>
        `;
    },

    switchTab(tabId) {
        this.activeTabs[this.activeModule] = tabId;
        this.renderModule();
    },

    closeModule() {
        document.getElementById('moduleContent').innerHTML = `
            <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100%; color: #94a3b8;">
                <div style="font-size: 4rem; margin-bottom: 20px;">🥛</div>
                <h2>Payables & Supplier Management</h2>
                <p>Select a module from the sidebar to begin.</p>
            </div>
        `;
        document.querySelectorAll('.sidebar-item').forEach(i => i.classList.remove('active'));
    },

    // --- MODULE 1: DAILY BILLS ---
    renderDailyBillsModule(container) {
        const tabs = [
            { id: 'today', label: "Today's Daily Bills" },
            { id: 'monthly', label: "Monthly Daily Bills" }
        ];

        let html = this.createHeader("Daily Bills", tabs);

        if (this.activeTabs['daily-bills'] === 'today') {
            html += this.renderTodayBills();
        } else {
            html += this.renderMonthlyBills();
        }

        container.innerHTML = html;
        this.attachDailyBillsEvents();
    },

    renderTodayBills() {
        const today = CalendarManager.currentDate;
        const inventoryData = StorageManager.getData('dairy_inventory') || [];
        const dayInv = inventoryData.find(i => i.date === today);
        const purchases = (dayInv && dayInv.purchases) ? dayInv.purchases : [];

        let total = 0;
        const rows = purchases.map(p => {
            total += (p.totalCost || 0);
            const balance = p.totalCost - (p.paidAmt || 0);
            const status = balance <= 0.5 ? 'PAID' : (p.paidAmt > 0 ? 'PARTIAL' : 'DUE');
            return `
                <tr>
                    <td class="text-left">${p.date || today}</td>
                    <td class="text-left"><strong>${p.vendor || 'Unknown'}</strong></td>
                    <td class="text-left"><span class="badge-modern" style="background: #f1f5f9; color: #475569;">${p.category || 'General'}</span></td>
                    <td class="text-right">Rs. ${p.totalCost.toLocaleString()}</td>
                    <td class="text-right">Rs. ${(p.paidAmt || 0).toLocaleString()}</td>
                    <td class="text-right">Rs. ${balance.toLocaleString()}</td>
                    <td class="text-center"><span class="badge-modern badge-${status.toLowerCase()}">${status}</span></td>
                </tr>
            `;
        }).join('');

        return `
            <div class="finance-table-container">
                <table class="finance-table">
                    <thead>
                        <tr>
                            <th>Date</th>
                            <th>Supplier</th>
                            <th>Category</th>
                            <th class="text-right">Bill Amount</th>
                            <th class="text-right">Paid</th>
                            <th class="text-right">Balance</th>
                            <th class="text-center">Status</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${rows || '<tr><td colspan="5" class="text-center">No purchases recorded for today.</td></tr>'}
                    </tbody>
                    <tfoot>
                        <tr class="total-row">
                            <td colspan="3" class="text-right">Total Amount:</td>
                            <td class="text-right">Rs. ${total.toLocaleString()}</td>
                            <td colspan="3"></td>
                        </tr>
                    </tfoot>
                </table>
            </div>
        `;
    },

    renderMonthlyBills() {
        const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
        const now = new Date();
        const currentMonth = now.getMonth() + 1;
        const currentYear = now.getFullYear();

        return `
            <div class="filters-section" style="margin-bottom: 20px; display: flex; gap: 15px; background: #f8fafc; padding: 15px; border-radius: 10px;">
                <div class="form-group-modern">
                    <label>Select Month</label>
                    <select id="monthlyBillsMonth">
                        ${monthNames.map((name, i) => `<option value="${i + 1}" ${(i + 1) === currentMonth ? 'selected' : ''}>${name}</option>`).join('')}
                    </select>
                </div>
                <div class="form-group-modern">
                    <label>Specific Date</label>
                    <input type="date" id="monthlyBillsDate">
                </div>
                <div class="form-group-modern">
                    <label>Select Year</label>
                    <select id="monthlyBillsYear">
                        <option value="${currentYear}" selected>${currentYear}</option>
                        <option value="${currentYear - 1}">${currentYear - 1}</option>
                    </select>
                </div>
                <div class="form-group-modern">
                    <label>Supplier (Optional)</label>
                    <select id="monthlyBillsSupplier">
                        <option value="all">All Suppliers</option>
                        ${(StorageManager.getSuppliers() || []).map(s => `<option value="${s.id}">${s.name}</option>`).join('')}
                    </select>
                </div>
                <div class="form-group-modern" style="justify-content: flex-end;">
                    <button class="btn-icon-modern" onclick="SuppliersManager.downloadMonthlyBillsPDF()" title="Download PDF">📥 PDF</button>
                </div>
            </div>
            <div id="monthlyBillsResults" class="finance-table-container">
                ${this.getMonthlyBillsData()}
            </div>
        `;
    },

    attachDailyBillsEvents() {
        const mSelect = document.getElementById('monthlyBillsMonth');
        const dInput = document.getElementById('monthlyBillsDate');
        const ySelect = document.getElementById('monthlyBillsYear');
        const sSelect = document.getElementById('monthlyBillsSupplier');

        if (mSelect) mSelect.onchange = () => this.updateMonthlyBillsTable();
        if (dInput) dInput.onchange = () => this.updateMonthlyBillsTable();
        if (ySelect) ySelect.onchange = () => this.updateMonthlyBillsTable();
        if (sSelect) sSelect.onchange = () => this.updateMonthlyBillsTable();
    },

    updateMonthlyBillsTable() {
        const results = document.getElementById('monthlyBillsResults');
        if (results) results.innerHTML = this.getMonthlyBillsData();
    },

    getMonthlyBillsData() {
        const m = parseInt(document.getElementById('monthlyBillsMonth')?.value || new Date().getMonth() + 1);
        const y = parseInt(document.getElementById('monthlyBillsYear')?.value || new Date().getFullYear());
        const dFilter = document.getElementById('monthlyBillsDate')?.value;
        const sFilter = document.getElementById('monthlyBillsSupplier')?.value || 'all';

        const inventoryData = StorageManager.getData('dairy_inventory') || [];
        let total = 0;
        let bills = [];

        inventoryData.forEach(day => {
            if (dFilter) {
                if (day.date !== dFilter) return;
            } else {
                const date = new Date(day.date);
                if ((date.getMonth() + 1) !== m || date.getFullYear() !== y) return;
            }

            (day.purchases || []).forEach(p => {
                if (sFilter === 'all' || p.supplierId === sFilter) {
                    bills.push({ ...p, date: day.date });
                    total += (p.totalCost || 0);
                }
            });
        });

        const rows = bills.map(p => {
            const balance = p.totalCost - (p.paidAmt || 0);
            const status = balance <= 0.5 ? 'PAID' : (p.paidAmt > 0 ? 'PARTIAL' : 'DUE');
            const statusClass = status.toLowerCase();
            const rowId = `${p.id}_${p.date}`;
            const isEditing = this.editingPayments[rowId];

            return `
                <tr>
                    <td class="text-left">${p.date}</td>
                    <td class="text-left"><strong>${p.vendor || 'Unknown'}</strong></td>
                    <td class="text-left"><span class="badge-modern" style="background: #f1f5f9; color: #475569;">${p.category || 'General'}</span></td>
                    <td class="text-right">Rs. ${p.totalCost.toLocaleString()}</td>
                    <td class="text-right">Rs. ${(p.paidAmt || 0).toLocaleString()}</td>
                    <td class="text-right" style="font-weight:700;">Rs. ${balance.toLocaleString()}</td>
                    <td class="text-center"><span class="badge-modern badge-${statusClass}">${status}</span></td>
                    <td class="text-center">
                        <div style="display:flex; gap:5px; justify-content:center;">
                            ${isEditing ? `
                                <div style="display:flex; gap:5px; align-items:center;">
                                    <input type="number" id="payAmt_${rowId}" 
                                           value="${balance}" 
                                           style="width:80px; padding:4px; border-radius:4px; border:1px solid #cbd5e1;"
                                           min="1" max="${balance}">
                                    <button onclick="SuppliersManager.executeTablePayment('${p.id}', '${p.date}')" 
                                            class="btn-sm btn-primary" style="padding:4px 8px; font-size:0.8em;">
                                        Save
                                    </button>
                                    <button onclick="SuppliersManager.cancelEditPayment('${rowId}')" 
                                            class="btn-sm" style="padding:4px 8px; font-size:0.8em; background:#f1f5f9;">
                                        Cancel
                                    </button>
                                </div>
                            ` : `
                                <button onclick="SuppliersManager.enableEditPayment('${rowId}')" 
                                        class="btn-sm" style="padding:4px 8px; font-size:0.8em; background:#f8fafc; border:1px solid #e2e8f0; border-radius:4px; cursor:pointer;">
                                    ${status === 'PAID' ? 'Edit Payment' : 'Pay Bill'}
                                </button>
                            `}
                        </div>
                    </td>
                </tr>
            `;
        }).join('');

        return `
            <table class="finance-table">
                <thead>
                    <tr>
                        <th class="text-left">Date</th>
                        <th class="text-left">Supplier</th>
                        <th class="text-left">Category</th>
                        <th class="text-right">Bill Amount</th>
                        <th class="text-right">Paid Amount</th>
                        <th class="text-right">Remaining Balance</th>
                        <th class="text-center">Status</th>
                        <th class="text-center">Action</th>
                    </tr>
                </thead>
                <tbody>
                    ${rows || '<tr><td colspan="8" class="text-center">No bills found for this period.</td></tr>'}
                </tbody>
                <tfoot>
                    <tr class="total-row">
                        <td colspan="3" class="text-right">Total:</td>
                        <td class="text-right">Rs. ${total.toLocaleString()}</td>
                        <td colspan="4"></td>
                    </tr>
                </tfoot>
            </table>
        `;
    },

    cancelEditPayment(rowId) {
        delete this.editingPayments[rowId];
        this.updateMonthlyBillsTable();
    },

    executeTablePayment(purchaseId, date) {
        const rowId = `${purchaseId}_${date}`;
        const amountInput = document.getElementById(`payAmt_${rowId}`);

        let amount = parseFloat(amountInput.value);

        const inventoryData = StorageManager.getData('dairy_inventory') || [];
        const dayIdx = inventoryData.findIndex(d => d.date === date);
        if (dayIdx === -1) return;

        const dayInv = inventoryData[dayIdx];
        const pIdx = dayInv.purchases.findIndex(p => p.id === purchaseId);
        if (pIdx === -1) return;

        const p = dayInv.purchases[pIdx];
        const currentBalance = p.totalCost - (p.paidAmt || 0);

        if (isNaN(amount) || amount <= 0) {
            alert("Invalid amount. Enter a positive number.");
            return;
        }

        if (amount > currentBalance + 0.1) {
            alert("Cannot pay more than remaining balance!");
            return;
        }

        this.processBillPayment(purchaseId, date, amount < currentBalance - 0.1 ? 'PARTIAL' : 'FULL', amount);
        delete this.editingPayments[rowId]; // Lock after save
    },

    processBillPayment(purchaseId, date, type, amount) {
        const inventoryData = StorageManager.getData('dairy_inventory') || [];
        const dayIdx = inventoryData.findIndex(d => d.date === date);
        if (dayIdx === -1) return;

        const dayInv = inventoryData[dayIdx];
        const pIdx = dayInv.purchases.findIndex(p => p.id === purchaseId);
        if (pIdx === -1) return;

        const p = dayInv.purchases[pIdx];

        if (!p.paymentHistory) p.paymentHistory = [];
        p.paymentHistory.push({
            date: StorageManager.formatDate(),
            amount: amount,
            method: 'cash',
            type: type
        });

        p.paidAmt = (p.paidAmt || 0) + amount;
        StorageManager.saveInventoryForDate(date, dayInv);
        showToast(`Payment of Rs. ${amount.toLocaleString()} processed.`, "success");
        this.renderModule();
    },

    // --- MODULE 2: MONTHLY LEDGERS ---
    renderMonthlyLedgerModule(container) {
        const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
        const now = new Date();
        const currentMonth = now.getMonth() + 1;
        const currentYear = now.getFullYear();

        let html = this.createHeader("Monthly Supplier Bills", [{ id: 'ledger', label: "Monthly Ledger" }]);

        html += `
            <div class="filters-section" style="margin-bottom: 20px; display: flex; align-items: center; gap: 15px; background: #f8fafc; padding: 15px; border-radius: 10px; flex-wrap: wrap;">
                <div class="form-group-modern">
                    <label>Month</label>
                    <select id="ledgerMonth" style="min-width: 120px;">
                        ${monthNames.map((name, i) => `<option value="${i + 1}" ${(i + 1) === currentMonth ? 'selected' : ''}>${name}</option>`).join('')}
                    </select>
                </div>
                <div class="form-group-modern">
                    <label>Year</label>
                    <select id="ledgerYear" style="min-width: 100px;">
                        <option value="${currentYear}" selected>${currentYear}</option>
                        <option value="${currentYear - 1}">${currentYear - 1}</option>
                    </select>
                </div>
                <div class="form-group-modern">
                    <label>Category</label>
                    <select id="ledgerCategory" style="min-width: 150px;">
                        <option value="all">All Categories</option>
                        ${this.getUniqueSupplierCategories().map(cat => `<option value="${cat}">${cat}</option>`).join('')}
                    </select>
                </div>
                <div class="form-group-modern" style="flex: 1;">
                    <label>Search Supplier</label>
                    <input type="text" id="ledgerSupplierSearch" placeholder="Type name..." oninput="SuppliersManager.refreshMonthlyLedger()" style="width: 100%;">
                </div>
                <div class="form-group-modern">
                    <button class="btn-icon-modern" onclick="SuppliersManager.downloadMonthlyLedgerPDF()" title="Download PDF" style="height: 40px; display: flex; align-items: center; gap: 5px;">📥 PDF</button>
                </div>
            </div>
            <div id="monthlyLedgerResults" class="finance-table-container">
                ${this.getMonthlyLedgerData()}
            </div>
        `;

        container.innerHTML = html;
        this.attachMonthlyLedgerEvents();
    },

    attachMonthlyLedgerEvents() {
        const filters = ['ledgerMonth', 'ledgerYear', 'ledgerCategory'];
        filters.forEach(id => {
            const el = document.getElementById(id);
            if (el) el.onchange = () => this.refreshMonthlyLedger();
        });
    },

    refreshMonthlyLedger() {
        const results = document.getElementById('monthlyLedgerResults');
        if (results) results.innerHTML = this.getMonthlyLedgerData();
    },

    getMonthlyLedgerData() {
        const m = parseInt(document.getElementById('ledgerMonth')?.value || new Date().getMonth() + 1);
        const y = parseInt(document.getElementById('ledgerYear')?.value || new Date().getFullYear());
        const cat = document.getElementById('ledgerCategory')?.value || 'all';
        const search = document.getElementById('ledgerSupplierSearch')?.value?.toLowerCase() || '';

        const inventoryData = StorageManager.getData('dairy_inventory') || [];
        let allBills = [];

        inventoryData.forEach(day => {
            const date = new Date(day.date);
            if ((date.getMonth() + 1) === m && date.getFullYear() === y) {
                (day.purchases || []).forEach(p => {
                    const matchCat = cat === 'all' || p.category === cat;
                    const matchSearch = !search || p.vendor.toLowerCase().includes(search);
                    if (matchCat && matchSearch) {
                        allBills.push({ ...p, date: day.date });
                    }
                });
            }
        });

        allBills.sort((a, b) => new Date(a.date) - new Date(b.date));

        const rows = allBills.map(p => {
            const balance = p.totalCost - (p.paidAmt || 0);

            return `
                <tr>
                    <td class="text-left">${p.date}</td>
                    <td class="text-left"><strong>${p.vendor}</strong></td>
                    <td class="text-left"><span class="badge-modern" style="background: #f1f5f9; color: #475569;">${p.category || 'General'}</span></td>
                    <td class="text-right">Rs. ${p.totalCost.toLocaleString()}</td>
                    <td class="text-center">${p.paidAmt >= p.totalCost ? 'FULL' : (p.paidAmt > 0 ? 'PARTIAL' : '-')}</td>
                    <td class="text-right">Rs. ${(p.paidAmt || 0).toLocaleString()}</td>
                    <td class="text-right">Rs. ${balance.toLocaleString()}</td>
                </tr>
            `;
        }).join('');

        return `
            <table class="finance-table">
                <thead>
                    <tr>
                        <th class="text-left">Date</th>
                        <th class="text-left">Supplier Name</th>
                        <th class="text-left">Category</th>
                        <th class="text-right">Bill Amount</th>
                        <th class="text-center">Payment Type</th>
                        <th class="text-right">Paid Amount</th>
                        <th class="text-right">Remaining Balance</th>
                    </tr>
                </thead>
                <tbody>
                    ${rows || '<tr><td colspan="7" class="text-center">No bills found for the selected month/filters.</td></tr>'}
                </tbody>
            </table>
        `;
    },

    // --- MODULE 3: TOTAL PAYABLES ---
    renderTotalPayablesModule(container) {
        const tabs = [
            { id: 'category', label: "Category-wise Payables" },
            { id: 'supplier', label: "Supplier-wise Accounts" }
        ];

        let html = `
            <div class="module-header">
                <div class="module-title">Total Payables Ledger</div>
                <div style="display: flex; gap: 15px; align-items: center;">
                    <div class="module-tabs">
                        ${tabs.map(tab => `
                            <button class="tab-btn-modern ${this.activePayablesTab === tab.id ? 'active' : ''}" 
                                    onclick="SuppliersManager.switchPayablesTab('${tab.id}')">
                                ${tab.label}
                            </button>
                        `).join('')}
                    </div>
                    <button class="btn-icon-modern close-panel" onclick="SuppliersManager.closeModule()" title="Close">×</button>
                </div>
            </div>
    `;

        if (this.selectedSupplierId && this.activePayablesTab === 'supplier') {
            html += this.renderSupplierDrillDown(this.selectedSupplierId);
        } else if (this.activePayablesTab === 'supplier') {
            html += this.renderSupplierWisePayables();
        } else {
            html += this.renderCategoryWisePayables();
        }

        container.innerHTML = html;
    },

    switchPayablesTab(tabId) {
        this.activePayablesTab = tabId;
        this.selectedSupplierId = null;
        this.renderModule();
    },

    renderCategoryWisePayables() {
        const inventoryData = StorageManager.getData('dairy_inventory') || [];
        let catMap = {};

        inventoryData.forEach(day => {
            (day.purchases || []).forEach(p => {
                const cat = p.category || 'General';
                if (!catMap[cat]) {
                    catMap[cat] = { bill: 0, paid: 0, balance: 0 };
                }
                catMap[cat].bill += (p.totalCost || 0);
                catMap[cat].paid += (p.paidAmt || 0);
                catMap[cat].balance += ((p.totalCost || 0) - (p.paidAmt || 0));
            });
        });

        let grandTotal = 0;
        const rows = Object.keys(catMap).map(cat => {
            const item = catMap[cat];
            grandTotal += item.balance;
            return `
    <tr>
                    <td class="text-left"><strong>${cat}</strong></td>
                    <td class="text-right">Rs. ${item.bill.toLocaleString()}</td>
                    <td class="text-right" style="color: var(--success-green);">Rs. ${item.paid.toLocaleString()}</td>
                    <td class="text-right" style="font-weight: 700; color: ${item.balance > 0 ? 'var(--danger-red)' : 'inherit'};">Rs. ${item.balance.toLocaleString()}</td>
                </tr>
    `;
        }).join('');

        return `
    <div style = "display: flex; justify-content: flex-end; margin-bottom: 15px;" >
        <button class="btn-primary" onclick="SuppliersManager.downloadCategoryPayablesPDF()">📥 Category PDF</button>
            </div>
    <div class="finance-table-container">
        <table class="finance-table">
            <thead>
                <tr>
                    <th class="text-left">Category Name</th>
                    <th class="text-right">Total Bill Amount (All Time)</th>
                    <th class="text-right">Total Paid</th>
                    <th class="text-right">Total Remaining Balance</th>
                </tr>
            </thead>
            <tbody>
                ${rows || '<tr><td colspan="4" class="text-center">No category data found.</td></tr>'}
            </tbody>
            <tfoot>
                <tr class="total-row">
                    <td colspan="3" class="text-right" style="font-size: 1.1rem;">GRAND TOTAL PAYABLE:</td>
                    <td class="text-right" style="font-size: 1.3rem; color: var(--danger-red);">Rs. ${grandTotal.toLocaleString()}</td>
                </tr>
            </tfoot>
        </table>
    </div>
`;
    },

    renderSupplierWisePayables() {
        const suppliers = StorageManager.getSuppliers();
        const inventoryData = StorageManager.getData('dairy_inventory') || [];

        let suppMap = {};
        inventoryData.forEach(day => {
            (day.purchases || []).forEach(p => {
                if (!suppMap[p.supplierId]) {
                    suppMap[p.supplierId] = { bill: 0, paid: 0, balance: 0, name: p.vendor || 'Unknown' };
                }
                suppMap[p.supplierId].bill += (p.totalCost || 0);
                suppMap[p.supplierId].paid += (p.paidAmt || 0);
                suppMap[p.supplierId].balance += ((p.totalCost || 0) - (p.paidAmt || 0));
            });
        });

        let grandTotal = 0;
        const rows = Object.keys(suppMap).map(sid => {
            const item = suppMap[sid];
            grandTotal += item.balance;
            return `
    < tr class="clickable-row" onclick = "SuppliersManager.drillDownSupplier('${sid}')" style = "cursor:pointer;" title = "Click to view history" >
                    <td class="text-left"><strong>${item.name}</strong></td>
                    <td class="text-right">Rs. ${item.bill.toLocaleString()}</td>
                    <td class="text-right" style="color: var(--success-green);">Rs. ${item.paid.toLocaleString()}</td>
                    <td class="text-right" style="font-weight: 700; color: ${item.balance > 0 ? 'var(--danger-red)' : 'inherit'};">Rs. ${item.balance.toLocaleString()}</td>
                </tr>
    `;
        }).join('');

        return `
    <div style = "display: flex; justify-content: flex-end; margin-bottom: 15px;" >
        <button class="btn-primary" onclick="SuppliersManager.downloadSupplierWisePDF()">📥 Supplier PDF</button>
            </div>
    <div class="finance-table-container">
        <table class="finance-table">
            <thead>
                <tr>
                    <th class="text-left">Supplier Name</th>
                    <th class="text-right">Total Bill (All Time)</th>
                    <th class="text-right">Total Paid</th>
                    <th class="text-right">Total Remaining Balance</th>
                </tr>
            </thead>
            <tbody>
                ${rows || '<tr><td colspan="4" class="text-center">No supplier data found.</td></tr>'}
            </tbody>
            <tfoot>
                <tr class="total-row">
                    <td colspan="3" class="text-right" style="font-size: 1.1rem;">GRAND TOTAL PAYABLE:</td>
                    <td class="text-right" style="font-size: 1.3rem; color: var(--danger-red);">Rs. ${grandTotal.toLocaleString()}</td>
                </tr>
            </tfoot>
        </table>
    </div>
`;
    },

    drillDownSupplier(sid) {
        this.selectedSupplierId = sid;
        this.renderModule();
    },

    renderSupplierDrillDown(sid) {
        const inventoryData = StorageManager.getData('dairy_inventory') || [];
        const supplier = StorageManager.getSupplierById(sid) || { name: 'Unknown' };

        let bills = [];
        inventoryData.forEach(day => {
            (day.purchases || []).forEach(p => {
                if (p.supplierId === sid) {
                    bills.push({ ...p, date: day.date });
                }
            });
        });

        bills.sort((a, b) => new Date(a.date) - new Date(b.date));

        const rows = bills.map(p => {
            const balance = p.totalCost - (p.paidAmt || 0);
            const status = balance <= 0.5 ? 'PAID' : (p.paidAmt > 0 ? 'PARTIAL' : 'DUE');
            return `
    <tr>
                    <td class="text-left">${p.date}</td>
                    <td class="text-right">Rs. ${p.totalCost.toLocaleString()}</td>
                    <td class="text-center">${p.paidAmt >= p.totalCost ? 'FULL' : (p.paidAmt > 0 ? 'PARTIAL' : '-')}</td>
                    <td class="text-right">Rs. ${(p.paidAmt || 0).toLocaleString()}</td>
                    <td class="text-right">Rs. ${balance.toLocaleString()}</td>
                    <td class="text-center"><span class="badge-modern badge-${status.toLowerCase()}">${status}</span></td>
                </tr>
    `;
        }).join('');

        return `
    <div style = "margin-bottom: 20px; display: flex; align-items: center; justify-content: space-between;" >
                <button class="btn-sm" onclick="SuppliersManager.drillDownSupplier(null)" style="background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 4px; cursor: pointer;">← Back to List</button>
                <div style="font-weight: 700; font-size: 1.2rem; color: var(--primary-blue);">${supplier.name} - Billing History</div>
                <button class="btn-icon-modern" onclick="SuppliersManager.downloadSupplierHistoryPDF('${sid}')">📥 PDF</button>
            </div>
    <div class="finance-table-container">
        <table class="finance-table">
            <thead>
                <tr>
                    <th class="text-left">Bill Date</th>
                    <th class="text-right">Bill Amount</th>
                    <th class="text-center">Payment Type</th>
                    <th class="text-right">Paid Amount</th>
                    <th class="text-right">Remaining Balance</th>
                    <th class="text-center">Status</th>
                </tr>
            </thead>
            <tbody>
                ${rows || '<tr><td colspan="6" class="text-center">No billing history found.</td></tr>'}
            </tbody>
        </table>
    </div>
`;
    },

    // --- MODULE 4: SUPPLIER MANAGEMENT ---
    renderSupplierManagementModule(container) {
        const tabs = [
            { id: 'list', label: "Supplier List" },
            { id: 'accounts', label: "Supplier Accounts (Payments)" },
            { id: 'add', label: "Add/Edit Supplier" }
        ];

        let html = this.createHeader("Supplier Management", tabs);

        html += `<div id = "managementTabContent" style = "margin-top: 20px;" > `;
        const tab = this.activeTabs['supplier-management'];
        if (tab === 'add') html += this.renderAddSupplierForm();
        if (tab === 'list') html += this.renderSupplierList();
        if (tab === 'accounts') html += this.renderSupplierAccountsView();
        html += `</div> `;

        container.innerHTML = html;
        this.attachManagementEvents();
    },

    renderAddSupplierForm(supplier = null) {
        const isEdit = !!supplier;
        return `
    <div class="card" style = "max-width: 900px; margin: 0 auto; padding: 30px; border: 1px solid #e2e8f0; border-radius: 12px;" >
                <h3 style="margin-bottom: 25px;">${isEdit ? 'Edit Supplier' : 'Add New Supplier'}</h3>
                <form id="supplierFullForm" class="finance-form">
                    <input type="hidden" id="suppId" value="${supplier?.id || ''}">
                    <div class="form-grid">
                        <div class="form-group-modern">
                            <label>Supplier Name *</label>
                            <input type="text" id="suppName" value="${supplier?.name || ''}" required>
                        </div>
                        <div class="form-group-modern">
                            <label>Phone *</label>
                            <input type="tel" id="suppPhone" value="${supplier?.phone || ''}" required>
                        </div>
                    </div>
                    <div class="form-group-modern">
                        <label>Category</label>
                        <input type="text" id="suppCategory" value="${supplier?.category || ''}" placeholder="Milk, Bakery, etc.">
                    </div>
                    <div class="form-actions" style="margin-top: 20px; display: flex; gap: 10px; justify-content: flex-end;">
                        <button type="button" class="tab-btn-modern" onclick="SuppliersManager.switchTab('list')">Cancel</button>
                        <button type="submit" class="btn-primary" style="padding: 12px 30px; border-radius: 8px;">${isEdit ? 'Update Supplier' : 'Save Supplier'}</button>
                    </div>
                </form>
            </div>
    `;
    },

    renderSupplierList() {
        const suppliers = StorageManager.getSuppliers();
        return `
    <div class="finance-table-container" >
        <table class="finance-table">
            <thead>
                <tr>
                    <th class="text-left">Name</th>
                    <th class="text-left">Category</th>
                    <th class="text-left">Phone</th>
                    <th class="text-center">Actions</th>
                </tr>
            </thead>
            <tbody>
                ${suppliers.map(s => `
                            <tr>
                                <td class="text-left"><strong>${s.name}</strong></td>
                                <td class="text-left">${s.category}</td>
                                <td class="text-left">${s.phone || '-'}</td>
                                <td class="text-center">
                                    <button class="btn-sm btn-primary" onclick="SuppliersManager.viewSupplierAccount('${s.id}')" style="margin-right: 5px; padding: 4px 10px;">Accounts</button>
                                    <button class="btn-icon-modern" onclick="SuppliersManager.editSupplier('${s.id}')" title="Edit">✏️</button>
                                    <button class="btn-icon-modern" onclick="SuppliersManager.deleteSupplier('${s.id}')" title="Delete" style="color: var(--danger-red);">🗑️</button>
                                </td>
                            </tr>
                        `).join('') || '<tr><td colspan="4" class="text-center">No suppliers found.</td></tr>'}
            </tbody>
        </table>
            </div>
    `;
    },

    viewSupplierAccount(sid) {
        this.selectedSupplierId = sid;
        this.activeTabs['supplier-management'] = 'accounts';
        this.renderModule();
    },

    renderSupplierAccountsView() {
        if (this.selectedSupplierId) {
            return this.renderSingleSupplierAccount(this.selectedSupplierId);
        }

        const suppliers = StorageManager.getSuppliers();
        const inventoryData = StorageManager.getData('dairy_inventory') || [];

        // Calculate current balances
        let balances = {};
        inventoryData.forEach(day => {
            (day.purchases || []).forEach(p => {
                if (!balances[p.supplierId]) balances[p.supplierId] = 0;
                balances[p.supplierId] += ((p.totalCost || 0) - (p.paidAmt || 0));
            });
        });

        const rows = suppliers.map(s => {
            const balance = balances[s.id] || 0;
            return `
    <tr>
                    <td class="text-left"><strong>${s.name}</strong></td>
                    <td class="text-left">${s.category}</td>
                    <td class="text-right" style="font-weight: 700; color: ${balance > 0 ? 'var(--danger-red)' : 'inherit'};">Rs. ${balance.toLocaleString()}</td>
                    <td class="text-center">
                        <button class="btn-sm btn-primary" onclick="SuppliersManager.viewSupplierAccount('${s.id}')">Add Payment / View</button>
                    </td>
                </tr>
    `;
        }).join('');

        return `
    <div class="finance-table-container" >
        <table class="finance-table">
            <thead>
                <tr>
                    <th class="text-left">Supplier Name</th>
                    <th class="text-left">Category</th>
                    <th class="text-right">Total Outstanding</th>
                    <th class="text-center">Action</th>
                </tr>
            </thead>
            <tbody>
                ${rows || '<tr><td colspan="4" class="text-center">No suppliers available.</td></tr>'}
            </tbody>
        </table>
            </div>
    `;
    },

    renderSingleSupplierAccount(sid) {
        const supplier = StorageManager.getSupplierById(sid) || { name: 'Unknown' };
        const inventoryData = StorageManager.getData('dairy_inventory') || [];

        let totalBill = 0;
        let totalPaid = 0;
        let unpaidBills = [];

        inventoryData.forEach(day => {
            (day.purchases || []).forEach(p => {
                if (p.supplierId === sid) {
                    totalBill += (p.totalCost || 0);
                    totalPaid += (p.paidAmt || 0);
                    const balance = p.totalCost - (p.paidAmt || 0);
                    if (balance > 0.5) {
                        unpaidBills.push({ ...p, date: day.date, balance: balance });
                    }
                }
            });
        });

        // FIFO - oldest bills first
        unpaidBills.sort((a, b) => new Date(a.date) - new Date(b.date));

        const pendingBalance = totalBill - totalPaid;

        return `
    <div style = "margin-bottom: 20px;" >
                <button class="btn-sm" onclick="SuppliersManager.viewSupplierAccount(null)" style="background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 4px; cursor: pointer; margin-bottom: 15px;">← Back to All Accounts</button>
                
                <div class="card" style="background: #f8fafc; border: 1px solid #e2e8f0; padding: 20px; border-radius: 12px; display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; margin-bottom: 20px;">
                    <div>
                        <div style="font-size: 0.8rem; color: #64748b; font-weight: 600;">Supplier Name</div>
                        <div style="font-size: 1.2rem; font-weight: 700; color: #1e293b;">${supplier.name}</div>
                    </div>
                    <div style="text-align: right;">
                        <div style="font-size: 0.8rem; color: #64748b; font-weight: 600;">Total Bill (All Time)</div>
                        <div style="font-size: 1.2rem; font-weight: 700; color: #1e293b;">Rs. ${totalBill.toLocaleString()}</div>
                    </div>
                    <div style="text-align: right;">
                        <div style="font-size: 0.8rem; color: #64748b; font-weight: 600;">Total Remaining</div>
                        <div style="font-size: 1.4rem; font-weight: 800; color: var(--danger-red);">Rs. ${pendingBalance.toLocaleString()}</div>
                    </div>
                </div>

                <div class="card" style="padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px; margin-bottom: 20px;">
                    <h4 style="margin-bottom: 15px;">Add Bulk Payment (FIFO Allocation)</h4>
                    <div style="display: flex; gap: 15px; align-items: flex-end;">
                        <div class="form-group-modern" style="flex: 1;">
                            <label>Payment Amount (Rs.)</label>
                            <input type="number" id="bulkPayAmt" placeholder="Enter amount to pay..." min="1" max="${pendingBalance}">
                        </div>
                        <button class="btn-primary" onclick="SuppliersManager.executeBulkPayment('${sid}')" style="padding: 10px 25px;">Process Payment</button>
                    </div>
                    <small style="color: #64748b; margin-top: 8px; display: block;">* This will automatically pay off the oldest bills first.</small>
                </div>

                <h4 style="margin-bottom: 15px;">List of Unpaid / Partial Bills</h4>
                <div class="finance-table-container">
                    <table class="finance-table">
                        <thead>
                            <tr>
                                <th class="text-left">Bill Date</th>
                                <th class="text-left">Category</th>
                                <th class="text-right">Bill Amount</th>
                                <th class="text-right">Paid</th>
                                <th class="text-right">Balance</th>
                                <th class="text-center">Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${unpaidBills.map(b => `
                                <tr>
                                    <td class="text-left">${b.date}</td>
                                    <td class="text-left">${b.category || 'General'}</td>
                                    <td class="text-right">Rs. ${b.totalCost.toLocaleString()}</td>
                                    <td class="text-right">Rs. ${(b.paidAmt || 0).toLocaleString()}</td>
                                    <td class="text-right" style="font-weight: 700;">Rs. ${b.balance.toLocaleString()}</td>
                                    <td class="text-center">
                                        <button class="btn-sm btn-primary" onclick="SuppliersManager.paySpecificBill('${b.id}', '${b.date}', ${b.balance})">Pay This</button>
                                    </td>
                                </tr>
                            `).join('') || '<tr><td colspan="6" class="text-center">No outstanding bills for this supplier.</td></tr>'}
                        </tbody>
                    </table>
                </div>
            </div>
    `;
    },

    paySpecificBill(bid, date, balance) {
        const amt = parseFloat(prompt(`Enter amount to pay for bill dated ${date} (Max: ${balance}): `, balance));
        if (isNaN(amt) || amt <= 0) return;
        if (amt > balance + 0.1) { alert("Amount exceeds balance!"); return; }

        this.processBillPayment(bid, date, amt < balance - 0.1 ? 'PARTIAL' : 'FULL', amt);
    },

    executeBulkPayment(sid) {
        const amtInput = document.getElementById('bulkPayAmt');
        let remainingToAllocate = parseFloat(amtInput.value);

        if (isNaN(remainingToAllocate) || remainingToAllocate <= 0) {
            alert("Please enter a valid amount.");
            return;
        }

        const inventoryData = StorageManager.getData('dairy_inventory') || [];
        let allUnpaid = [];

        inventoryData.forEach(day => {
            (day.purchases || []).forEach(p => {
                if (p.supplierId === sid) {
                    const balance = p.totalCost - (p.paidAmt || 0);
                    if (balance > 0.5) {
                        allUnpaid.push({ p, date: day.date });
                    }
                }
            });
        });

        // Oldest first
        allUnpaid.sort((a, b) => new Date(a.date) - new Date(b.date));

        if (allUnpaid.length === 0) {
            alert("No outstanding bills found for this supplier.");
            return;
        }

        let totalAllocated = 0;
        allUnpaid.forEach(item => {
            if (remainingToAllocate <= 0) return;

            const billBalance = item.p.totalCost - (item.p.paidAmt || 0);
            const allocation = Math.min(remainingToAllocate, billBalance);

            // Update the bill
            this.processBillPayment(item.p.id, item.date, allocation < billBalance - 0.1 ? 'PARTIAL' : 'FULL', allocation);

            remainingToAllocate -= allocation;
            totalAllocated += allocation;
        });

        alert(`Successfully allocated Rs.${totalAllocated.toLocaleString()} across oldest bills.`);
        this.renderModule();
    },

    // --- DATA FETCHING HELPERS ---
    getUniqueSupplierCategories() {
        const suppliers = StorageManager.getSuppliers() || [];
        const cats = new Set();
        suppliers.forEach(s => { if (s.category) cats.add(s.category) });
        return Array.from(cats);
    },

    editSupplier(id) {
        const supplier = StorageManager.getSupplierById(id);
        if (!supplier) return;
        this.activeTabs['supplier-management'] = 'add';
        this.renderModule();
        const container = document.getElementById('managementTabContent');
        if (container) container.innerHTML = this.renderAddSupplierForm(supplier);
        this.attachManagementEvents();
    },

    deleteSupplier(id) {
        if (confirm("Permanently delete this supplier?")) {
            const suppliers = StorageManager.getSuppliers().filter(s => s.id !== id);
            StorageManager.setData('suppliers', suppliers);
            showToast("Supplier deleted.", "success");
            this.renderModule();
        }
    },

    attachManagementEvents() {
        const form = document.getElementById('supplierFullForm');
        if (form) {
            form.onsubmit = (e) => {
                e.preventDefault();
                const id = document.getElementById('suppId').value;
                const s = {
                    id: id || StorageManager.generateId('SUPP'),
                    name: document.getElementById('suppName').value,
                    phone: document.getElementById('suppPhone').value,
                    category: document.getElementById('suppCategory').value,
                    dateUpdated: StorageManager.formatDate()
                };
                if (!id) s.dateCreated = StorageManager.formatDate();
                StorageManager.saveSupplier(s);
                showToast("Supplier saved.", "success");
                this.switchTab('list');
            };
        }
    },

    // --- EXPORTS ---
    downloadCategoryPayablesPDF() {
        const inventoryData = StorageManager.getData('dairy_inventory') || [];
        let catMap = {};
        inventoryData.forEach(day => {
            (day.purchases || []).forEach(p => {
                const cat = p.category || 'General';
                if (!catMap[cat]) catMap[cat] = { name: cat, bill: 0, paid: 0, balance: 0 };
                catMap[cat].bill += (p.totalCost || 0);
                catMap[cat].paid += (p.paidAmt || 0);
                catMap[cat].balance += ((p.totalCost || 0) - (p.paidAmt || 0));
            });
        });
        const data = Object.values(catMap);
        const total = data.reduce((sum, item) => sum + item.balance, 0);
        PDFGenerator.generateCategoryPayablesPDF(data, total);
    },

    downloadSupplierWisePDF() {
        const inventoryData = StorageManager.getData('dairy_inventory') || [];
        let suppMap = {};
        inventoryData.forEach(day => {
            (day.purchases || []).forEach(p => {
                if (!suppMap[p.supplierId]) suppMap[p.supplierId] = { name: p.vendor || 'Unknown', bill: 0, paid: 0, balance: 0 };
                suppMap[p.supplierId].bill += (p.totalCost || 0);
                suppMap[p.supplierId].paid += (p.paidAmt || 0);
                suppMap[p.supplierId].balance += ((p.totalCost || 0) - (p.paidAmt || 0));
            });
        });
        const data = Object.values(suppMap);
        const total = data.reduce((sum, item) => sum + item.balance, 0);
        PDFGenerator.generateSupplierWisePDF(data, total);
    },

    downloadSupplierHistoryPDF(sid) {
        const inventoryData = StorageManager.getData('dairy_inventory') || [];
        let bills = [];
        inventoryData.forEach(day => {
            (day.purchases || []).forEach(p => {
                if (p.supplierId === sid) bills.push({ ...p, date: day.date });
            });
        });
        bills.sort((a, b) => new Date(a.date) - new Date(b.date));
        PDFGenerator.generateSupplierHistoryPDF(sid, bills);
    },

    downloadMonthlyBillsPDF() {
        const m = parseInt(document.getElementById('monthlyBillsMonth')?.value || new Date().getMonth() + 1);
        const y = parseInt(document.getElementById('monthlyBillsYear')?.value || new Date().getFullYear());
        const dFilter = document.getElementById('monthlyBillsDate')?.value;
        const sFilter = document.getElementById('monthlyBillsSupplier')?.value || 'all';

        const inventoryData = StorageManager.getData('dairy_inventory') || [];
        let bills = [];
        inventoryData.forEach(day => {
            if (dFilter && day.date !== dFilter) return;
            const date = new Date(day.date);
            if (!dFilter && ((date.getMonth() + 1) !== m || date.getFullYear() !== y)) return;
            (day.purchases || []).forEach(p => {
                if (sFilter === 'all' || p.supplierId === sFilter) bills.push({ ...p, date: day.date });
            });
        });
        const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
        PDFGenerator.generateMonthlyLedgerPDF(bills, monthNames[m - 1], y);
    },

    downloadMonthlyLedgerPDF() {
        const m = parseInt(document.getElementById('ledgerMonth')?.value || new Date().getMonth() + 1);
        const y = parseInt(document.getElementById('ledgerYear')?.value || new Date().getFullYear());
        const cat = document.getElementById('ledgerCategory')?.value || 'all';
        const search = document.getElementById('ledgerSupplierSearch')?.value?.toLowerCase() || '';

        const inventoryData = StorageManager.getData('dairy_inventory') || [];
        let allBills = [];
        inventoryData.forEach(day => {
            const date = new Date(day.date);
            if ((date.getMonth() + 1) === m && date.getFullYear() === y) {
                (day.purchases || []).forEach(p => {
                    const matchCat = cat === 'all' || p.category === cat;
                    const matchSearch = !search || p.vendor.toLowerCase().includes(search);
                    if (matchCat && matchSearch) allBills.push({ ...p, date: day.date });
                });
            }
        });
        allBills.sort((a, b) => new Date(a.date) - new Date(b.date));
        const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
        PDFGenerator.generateMonthlyLedgerPDF(allBills, monthNames[m - 1], y);
    },

    downloadTotalPayablesPDF() {
        this.downloadSupplierWisePDF();
    }
};
