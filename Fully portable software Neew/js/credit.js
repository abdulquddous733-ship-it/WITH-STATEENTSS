// ===== Redesigned Credit Ledger (Khata) Module =====

const CreditManager = {
    activeModule: 'daily-credit',
    selectedCustomerId: null,
    selectedSales: new Set(), // IDs of sales selected for settlement
    initialized: false,

    initialize() {
        if (this.initialized) return;
        this.setupSidebar();

        // Listen for data syncs
        document.addEventListener('data-synced', () => {
            const activeTab = document.querySelector('.tab-btn.active')?.dataset.tab;
            if (activeTab === 'credit') {
                this.renderModule();
            }
        });

        this.initialized = true;
    },

    setupSidebar() {
        const sidebarItems = document.querySelectorAll('#creditTab .sidebar-item');
        sidebarItems.forEach(item => {
            item.addEventListener('click', () => {
                sidebarItems.forEach(i => i.classList.remove('active'));
                item.classList.add('active');
                this.activeModule = item.dataset.module;
                this.selectedSales.clear(); // Clear selections when switching modules
                this.renderModule();
            });
        });
    },

    renderModule() {
        const contentArea = document.getElementById('creditModuleContent');
        if (!contentArea) return;

        switch (this.activeModule) {
            case 'credit-overview':
                this.renderCreditOverview(contentArea);
                break;
            case 'daily-credit':
                this.renderDailyCreditSales(contentArea);
                break;
            case 'customer-accounts':
                this.renderCustomerAccounts(contentArea);
                break;
            case 'monthly-bills':
                this.renderMonthlyBills(contentArea);
                break;
            case 'customer-management':
                this.renderCustomerManagement(contentArea);
                break;
            default:
                contentArea.innerHTML = '<p class="placeholder-text">Module not found.</p>';
        }
    },

    // --- MODULE 1: DAILY CREDIT SALES ---
    renderDailyCreditSales(container) {
        const today = CalendarManager.currentDate;
        const allSales = StorageManager.getData('dairy_sales') || [];

        // Use a date filter input
        container.innerHTML = `
            <div class="module-header" style="background:#fff; padding:20px; border-bottom:1px solid #e2e8f0; display:flex; justify-content:space-between; align-items:center;">
                <h3 style="margin:0;">📅 Daily Credit Sales</h3>
                <div style="display:flex; gap:12px; align-items:center;">
                    <div style="display:flex; gap:10px; align-items:center; border-right:1px solid #e2e8f0; padding-right:15px; margin-right:5px;">
                        <label style="font-size:0.8rem; font-weight:700; color:#64748b;">VIEW DATE:</label>
                        <input type="date" id="creditDailyDate" class="form-control" value="${today}" style="width:auto;">
                    </div>
                    <button class="btn-success" onclick="CreditManager.downloadDailyPDF()" style="padding: 10px 18px; font-weight: 700; border-radius: 12px; display:flex; align-items:center; gap:8px;">
                        <span>📥 Download Daily Ledger</span>
                    </button>
                </div>
            </div>
            <div id="creditDailyResults" style="padding:20px;">
                ${this.getDailyCreditHtml(today)}
            </div>
        `;

        const dateInput = document.getElementById('creditDailyDate');
        if (dateInput) {
            dateInput.addEventListener('change', (e) => {
                document.getElementById('creditDailyResults').innerHTML = this.getDailyCreditHtml(e.target.value);
            });
        }
    },

    getDailyCreditHtml(date) {
        const allSales = StorageManager.getData('dairy_sales') || [];
        const dailyCredit = allSales.filter(s => s.date === date && (s.paymentType === 'credit' || s.unpaidAmount > 0));

        if (dailyCredit.length === 0) {
            return `<div style="text-align:center; padding:50px; color:#64748b;">No credit sales recorded for ${date}.</div>`;
        }

        const stats = this.calculateCreditStats(null, null, date);

        let totalPending = 0;
        const rows = dailyCredit.map(s => {
            totalPending += (s.unpaidAmount || 0);
            const customer = s.customerId ? StorageManager.getCustomerById(s.customerId) : null;
            return `
                <tr>
                    <td>${s.time}</td>
                    <td>${s.receiptNumber}</td>
                    <td><strong>${customer ? customer.name : 'Walk-in'}</strong></td>
                    <td>Rs. ${s.totalAmount.toLocaleString()}</td>
                    <td style="color:#e53e3e; font-weight:700;">Rs. ${s.unpaidAmount.toLocaleString()} ${s.locked ? '🔒' : ''}</td>
                    <td>
                        <span class="badge ${s.unpaidAmount > 0 ? 'badge-warning' : 'badge-success'}">${s.unpaidAmount > 0 ? 'PENDING' : 'PAID'}</span>
                        ${s.locked ? '<span class="badge" style="background:#f1f5f9; color:#64748b; margin-left:5px;">LOCKED</span>' : ''}
                    </td>
                    <td><button class="btn-icon" onclick="POSManager.showReceiptById('${s.id}')">📄</button></td>
                </tr>
            `;
        }).join('');

        return `
            <!-- Daily Summary Row -->
            <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap:15px; margin-bottom:20px;">
                <div style="background:#f1f5f9; padding:15px; border-radius:12px; border:1px solid #e2e8f0;">
                    <label style="font-size:0.65rem; color:#64748b; font-weight:800; text-transform:uppercase;">Milk Volume</label>
                    <div style="font-weight:900; color:#1e293b; font-size:1.1rem;">${stats.milkKg.toFixed(1)} Kg <small style="color:#64748b;">(${stats.milkMann.toFixed(2)} Mn)</small></div>
                </div>
                <div style="background:#f1f5f9; padding:15px; border-radius:12px; border:1px solid #e2e8f0;">
                    <label style="font-size:0.65rem; color:#64748b; font-weight:800; text-transform:uppercase;">Eggs Volume</label>
                    <div style="font-weight:900; color:#1e293b; font-size:1.1rem;">${stats.eggsPieces} Pcs <small style="color:#64748b;">(${stats.eggsCrates.toFixed(2)} Crt)</small></div>
                </div>
                <div style="background:#f1f5f9; padding:15px; border-radius:12px; border:1px solid #e2e8f0;">
                    <label style="font-size:0.65rem; color:#64748b; font-weight:800; text-transform:uppercase;">Yogurt Qty</label>
                    <div style="font-weight:900; color:#1e293b; font-size:1.1rem;">${stats.yogurtQty.toFixed(1)} Qty</div>
                </div>
                <div style="background:var(--premium-blue); padding:15px; border-radius:12px; color:#fff;">
                    <label style="font-size:0.65rem; color:rgba(255,255,255,0.7); font-weight:800; text-transform:uppercase;">Total Expected</label>
                    <div style="font-weight:900; font-size:1.1rem;">Rs. ${stats.periodAmount.toLocaleString()}</div>
                </div>
            </div>

            <div class="table-container">
                <table class="modern-table">
                    <thead>
                        <tr>
                            <th>Time</th>
                            <th>Receipt</th>
                            <th>Customer</th>
                            <th>Total Bill</th>
                            <th>Pending</th>
                            <th>Status</th>
                            <th>Action</th>
                        </tr>
                    </thead>
                    <tbody>${rows}</tbody>
                    <tfoot>
                        <tr style="background:#f8fafc; font-weight:800;">
                            <td colspan="4" style="text-align:right;">Total Pending for Day:</td>
                            <td style="color:#e53e3e;">Rs. ${totalPending.toLocaleString()}</td>
                            <td colspan="2"></td>
                        </tr>
                    </tfoot>
                </table>
            </div>
        `;
    },

    // --- MODULE 2: CUSTOMERS CREDIT DETAILS ---
    renderCustomerAccounts(container) {
        container.innerHTML = `
            <div class="accounts-layout">
                <div class="accounts-list-pane">
                <div class="sidebar-search-container">
                    <input type="text" id="creditAccountSearch" placeholder="🔍 Search Customer...">
                </div>
                    <div id="creditAccountList" style="flex:1; overflow-y:auto;">
                        <!-- Filled by JS -->
                    </div>
                </div>
                <div class="accounts-ledger-pane" id="creditAccountLedger">
                    <div style="display:flex; flex-direction:column; align-items:center; justify-content:center; height:100%; color:#94a3b8;">
                        <div style="font-size:3rem; margin-bottom:10px;">👤</div>
                        <p>Select a customer to view accounts and settle payments.</p>
                    </div>
                </div>
            </div>
        `;

        this.refreshAccountList();

        const searchInput = document.getElementById('creditAccountSearch');
        if (searchInput) searchInput.addEventListener('input', () => this.refreshAccountList());
    },

    refreshAccountList() {
        const search = document.getElementById('creditAccountSearch')?.value?.toLowerCase() || '';
        const customers = StorageManager.getCustomers() || [];
        const container = document.getElementById('creditAccountList');
        if (!container) return;

        const filtered = customers.filter(c => c.name.toLowerCase().includes(search) || c.phone.includes(search));

        if (filtered.length === 0) {
            container.innerHTML = '<p style="padding:20px; color:#888;">No customers found.</p>';
            return;
        }

        container.innerHTML = filtered.map(c => `
            <div class="customer-compact-card ${this.selectedCustomerId === c.id ? 'active' : ''}" 
                 onclick="CreditManager.selectCustomerAccount('${c.id}')">
                <div class="cust-info">
                    <span class="cust-name">${c.name}</span>
                    <span class="cust-phone">${c.phone || ''}</span>
                </div>
                <div class="cust-balance">Rs. ${(c.balance || 0).toLocaleString()}</div>
            </div>
        `).join('');
    },

    selectCustomerAccount(id) {
        this.selectedCustomerId = id;
        this.selectedSales.clear();
        this.refreshAccountList();
        this.renderLedger();
    },

    renderLedger() {
        const container = document.getElementById('creditAccountLedger');
        const customer = StorageManager.getCustomerById(this.selectedCustomerId);
        if (!container || !customer) return;

        const allSales = StorageManager.getData('dairy_sales') || [];
        const unpaidSales = allSales.filter(s => s.customerId === this.selectedCustomerId && s.unpaidAmount > 0)
            .sort((a, b) => new Date(b.date + ' ' + b.time) - new Date(a.date + ' ' + a.time));

        let html = `
            <div class="ledger-header" style="background:#fff; padding:24px; border-radius:16px; margin-bottom:20px; display:flex; justify-content:space-between; align-items:center; border:1px solid var(--premium-border); box-shadow: var(--premium-shadow);">
                <div>
                    <h2 style="margin:0; color: var(--premium-slate); font-weight: 800;">${customer.name}</h2>
                    <p style="margin:5px 0 0 0; color:#64748b; font-size: 0.9rem;">
                        <span style="font-weight: 600;">Total Outstanding:</span> 
                        <span style="color:#e53e3e; font-weight:900; font-size: 1.1rem; margin-left: 5px;">Rs. ${(customer.balance || 0).toLocaleString()}</span>
                    </p>
                </div>
                <div style="display:flex; gap:12px;">
                    <button class="btn-sm btn-outline" style="padding: 10px 20px; border-radius: 10px; font-weight: 600;" onclick="CreditManager.downloadStatement('${customer.id}')">📥 Download Statement</button>
                </div>
            </div>

            <div style="background:#fff; padding:24px; border-radius:16px; border:1px solid var(--premium-border); flex:1; display:flex; flex-direction:column; min-height:0; box-shadow: var(--premium-shadow);">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:20px;">
                    <h4 style="margin:0; color: var(--premium-slate); font-weight: 700;">Unpaid Transactions</h4>
                    <div style="font-size: 0.8rem; color: #64748b; font-weight: 600;">Click rows to select for settlement</div>
                </div>
                
                <div class="table-container" style="flex:1; overflow-y:auto; border:1px solid #f1f5f9; border-radius: 12px; padding-bottom: 100px;">
                    <table class="modern-table" style="min-width: 1000px;">
                        <thead>
                            <tr style="background: #f8fafc;">
                                <th class="td-check">
                                    <input type="checkbox" onchange="CreditManager.toggleAllSales(this.checked)" id="checkAllSales" class="credit-checkbox">
                                </th>
                                <th style="padding: 15px;">Date</th>
                                <th>Milk</th>
                                <th>Yogurt</th>
                                <th>Eggs</th>
                                <th>Others</th>
                                <th style="text-align:right;">Total Bill</th>
                                <th style="text-align:center;">Status</th>
                                <th style="text-align:right;">Paid</th>
                                <th style="text-align:right; padding-right: 20px;">Remaining</th>
                            </tr>
                        </thead>
                        <tbody>
        `;

        if (unpaidSales.length === 0) {
            html += `<tr><td colspan="10" style="text-align:center; padding:60px; color:#94a3b8; font-style: italic;">No outstanding transactions found.</td></tr>`;
        } else {
            html += unpaidSales.map(s => {
                const milkItem = (s.items || []).find(i => (i.category || '').toLowerCase().includes('milk') || (i.productName || '').toLowerCase().includes('milk'));
                const yogurtItem = (s.items || []).find(i => (i.category || '').toLowerCase().includes('yogurt') || (i.productName || '').toLowerCase().includes('yogurt'));
                const eggsItem = (s.items || []).find(i => (i.category || '').toLowerCase().includes('egg') || (i.productName || '').toLowerCase().includes('egg'));

                const othersTotal = (s.items || []).filter(i => {
                    const lowCat = (i.category || '').toLowerCase();
                    const lowName = (i.productName || '').toLowerCase();
                    return !lowCat.includes('milk') && !lowName.includes('milk') &&
                        !lowCat.includes('yogurt') && !lowName.includes('yogurt') &&
                        !lowCat.includes('egg') && !lowName.includes('egg');
                }).reduce((sum, i) => sum + i.total, 0);

                let statusLabel = "PENDING";
                let statusClass = "badge-danger";
                if (s.unpaidAmount === 0) {
                    statusLabel = "PAID"; statusClass = "badge-success";
                } else if (s.paidAmount > 0) {
                    statusLabel = "PARTIAL"; statusClass = "badge-warning";
                }

                return `
                    <tr class="${this.selectedSales.has(s.id) ? 'selected-row' : ''}" 
                        onclick="CreditManager.toggleSelectTransaction('${s.id}', event)"
                        style="cursor: pointer; transition: all 0.2s;">
                        <td class="td-check">
                            <input type="checkbox" ${this.selectedSales.has(s.id) ? 'checked' : ''} class="credit-checkbox">
                        </td>
                        <td style="padding: 12px 15px;">
                            <span style="font-weight: 600; color: var(--premium-slate);">${s.date}</span><br>
                            <small style="color: #64748b; font-size:0.75rem;">${s.receiptNumber}</small>
                        </td>
                        <td>${milkItem ? `<strong>${milkItem.quantity}</strong><br><small>Rs. ${milkItem.total}</small>` : '-'}</td>
                        <td>${yogurtItem ? `<strong>${yogurtItem.quantity}</strong><br><small>Rs. ${yogurtItem.total}</small>` : '-'}</td>
                        <td>${eggsItem ? `<strong>${eggsItem.quantity}</strong><br><small>Rs. ${eggsItem.total}</small>` : '-'}</td>
                        <td>${othersTotal > 0 ? `Rs. ${othersTotal.toLocaleString()}` : '-'}</td>
                        <td style="text-align:right; font-weight: 700;">Rs. ${s.totalAmount.toLocaleString()}</td>
                        <td style="text-align:center;"><span class="badge ${statusClass}">${statusLabel}</span></td>
                        <td style="text-align:right; color:#10b981;">Rs. ${(s.paidAmount || 0).toLocaleString()}</td>
                        <td style="text-align:right; color:#e11d48; font-weight:900; padding-right: 20px;">Rs. ${s.unpaidAmount.toLocaleString()}</td>
                    </tr>
                `;
            }).join('');
        }

        html += `
                        </tbody>
                    </table>
                </div>

                <!-- Settlement Calculator Bar -->
                <div class="settlement-calculator" id="settlementBar">
                    ${this.getCalculatorHtml()}
                </div>
            </div>
        `;

        container.innerHTML = html;
    },

    getCalculatorHtml() {
        if (this.selectedSales.size === 0) {
            return `<div style="text-align:center; width:100%; font-size:0.9rem; color:#94a3b8;">Select one or more transactions above to process payment</div>`;
        }

        const allSales = StorageManager.getData('dairy_sales') || [];
        let total = 0;
        this.selectedSales.forEach(id => {
            const sale = allSales.find(s => s.id === id);
            if (sale) total += (sale.unpaidAmount || 0);
        });

        return `
            <div class="calc-stats">
                <div class="calc-item">
                    <label>Selected Count</label>
                    <span style="color:#000;">${this.selectedSales.size} Invoices</span>
                </div>
                <div class="calc-item">
                    <label>Amount to Pay</label>
                    <span style="color:#e11d48; font-weight:900;">Rs. ${total.toLocaleString()}</span>
                </div>
            </div>
            <div style="display:flex; gap:12px; align-items:center;">
                <label style="font-size:0.75rem; font-weight:800; color:#64748b;">CASH RECEIVED:</label>
                <input type="number" id="settlePayAmount" class="form-control" placeholder="Rs..." style="width:140px; background:#fff; color:#000; font-weight:800; border:2px solid var(--premium-blue);" value="${total}">
                <button class="btn-success" style="padding:0 25px; font-weight:bold; height:45px; border-radius:10px;" onclick="CreditManager.processSettlement()">Confirm Settlement</button>
            </div>
        `;
    },

    toggleSelectTransaction(id, event) {
        // Prevent trigger from checkbox itself as row click also fires
        if (event.target.type === 'checkbox') {
            if (event.target.checked) this.selectedSales.add(id);
            else this.selectedSales.delete(id);
        } else {
            if (this.selectedSales.has(id)) this.selectedSales.delete(id);
            else this.selectedSales.add(id);
        }
        this.renderLedger();
    },

    toggleAllSales(checked) {
        const allSales = StorageManager.getData('dairy_sales') || [];
        const unpaidSales = allSales.filter(s => s.customerId === this.selectedCustomerId && s.unpaidAmount > 0);

        if (checked) {
            unpaidSales.forEach(s => this.selectedSales.add(s.id));
        } else {
            this.selectedSales.clear();
        }
        this.renderLedger();
    },

    processSettlement() {
        const payVal = document.getElementById('settlePayAmount').value;
        const payAmount = parseFloat(payVal);
        if (isNaN(payAmount) || payAmount <= 0) {
            alert("Please enter a valid payment amount.");
            return;
        }

        const customer = StorageManager.getCustomerById(this.selectedCustomerId);
        if (!customer) return;
        if (!confirm(`Process Cash Received: Rs. ${payAmount.toLocaleString()}?`)) return;

        let allSales = StorageManager.getData('dairy_sales') || [];
        let remainingToPay = payAmount;
        const today = CalendarManager.currentDate;

        // Process FIFO among selected
        const selectedList = Array.from(this.selectedSales)
            .map(id => allSales.find(s => s.id === id))
            .filter(s => s)
            .sort((a, b) => new Date(a.date) - new Date(b.date));

        customer.ledger = customer.ledger || [];

        selectedList.forEach(sale => {
            if (remainingToPay <= 0) return;

            const amountToSettle = Math.min(remainingToPay, sale.unpaidAmount);

            // Record in Customer Ledger for Statement Tracking
            customer.ledger.push({
                id: StorageManager.generateId('PAY'),
                date: today,
                amount: amountToSettle,
                type: 'payment',
                saleId: sale.id,
                saleDate: sale.date, // CRITICAL: Track which sale date this payment belongs to
                method: 'cash'
            });

            sale.unpaidAmount -= amountToSettle;
            sale.paidAmount = (sale.paidAmount || 0) + amountToSettle;
            remainingToPay -= amountToSettle;
        });

        // If extra payment exists (not linked to sales), add as general credit
        if (remainingToPay > 0) {
            customer.ledger.push({
                id: StorageManager.generateId('PAY'),
                date: today,
                amount: remainingToPay,
                type: 'payment',
                note: 'General advance/payment',
                method: 'cash'
            });
        }

        StorageManager.saveData('dairy_sales', allSales);
        StorageManager.saveCustomer(customer); // Saves ledger and balance
        StorageManager.updateCustomerBalance(this.selectedCustomerId, -payAmount);

        showToast(`Settled Rs. ${payAmount.toLocaleString()}. Ledger updated.`, "success");
        this.selectedSales.clear();
        this.renderLedger();
        this.refreshAccountList();

        // Notify Statement module to refresh
        document.dispatchEvent(new CustomEvent('data-synced', { detail: { key: 'customers' } }));
    },

    // --- MODULE 3: MANAGEMENT SUMMARY ---
    renderManagementSummary(container) {
        const customers = StorageManager.getCustomers() || [];
        const debtors = customers.filter(c => (c.balance || 0) > 0).sort((a, b) => b.balance - a.balance);
        const totalDebt = debtors.reduce((sum, c) => sum + (c.balance || 0), 0);

        const stats = this.calculateCreditStats();

        container.innerHTML = `
            <div class="module-header" style="background:#fff; padding:20px; border-bottom:1px solid #e2e8f0;">
                <h3 style="margin:0 0 15px 0;">📋 Management Summary & Analytics</h3>
                
                <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap:15px; margin-bottom:10px;">
                    <div class="summary-card" style="border-left: 6px solid #ef4444; padding: 15px;">
                        <label style="font-size:0.65rem; color:#64748b; font-weight:800; text-transform:uppercase; letter-spacing:0.05em;">Total Receivable</label>
                        <div style="color:#b91c1c; font-weight:900; font-size:1.4rem;">Rs. ${stats.totalAmount.toLocaleString()}</div>
                    </div>
                    <div class="summary-card" style="border-left: 6px solid #3b82f6; padding: 15px;">
                        <label style="font-size:0.65rem; color:#64748b; font-weight:800; text-transform:uppercase; letter-spacing:0.05em;">Milk in Credits (Kg)</label>
                        <div style="color:var(--premium-slate); font-weight:900; font-size:1.4rem;">${stats.milkKg.toFixed(1)} Kg</div>
                    </div>
                    <div class="summary-card" style="border-left: 6px solid #6366f1; padding: 15px;">
                        <label style="font-size:0.65rem; color:#64748b; font-weight:800; text-transform:uppercase; letter-spacing:0.05em;">Milk in Credits (Mann)</label>
                        <div style="color:var(--premium-slate); font-weight:900; font-size:1.4rem;">${stats.milkMann.toFixed(2)} Mann</div>
                    </div>
                </div>

                <div style="display:flex; flex-wrap:wrap; gap:10px; margin-top:10px;">
                    ${Object.entries(stats.categories).map(([cat, amt]) => `
                        <div style="background:#f1f5f9; padding:5px 12px; border-radius:15px; font-size:0.75rem; font-weight:700; color:#475569;">
                            ${cat}: Rs. ${amt.toLocaleString()}
                        </div>
                    `).join('')}
                </div>
            </div>
            <div class="management-grid" style="padding:20px;">
                ${debtors.map(c => `
                    <div class="summary-card">
                        <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:20px;">
                            <div>
                                <h4 style="margin:0; font-size: 1.1rem; color: var(--premium-slate);">${c.name}</h4>
                                <small style="color:#64748b; font-weight: 500;">${c.phone}</small>
                            </div>
                            <div style="text-align:right;">
                                <div style="font-size:0.65rem; color:#64748b; font-weight:800; text-transform:uppercase; letter-spacing:0.05em;">OWES</div>
                                <div style="color:#e53e3e; font-weight:900; font-size:1.4rem; line-height:1.2;">Rs. ${c.balance.toLocaleString()}</div>
                            </div>
                        </div>
                        <div style="display:flex; gap:12px;">
                            <button class="btn-sm btn-primary" style="flex:1; padding: 10px; font-weight:bold; border-radius:10px;" onclick="CreditManager.selectAndNav('${c.id}')">View Ledger</button>
                            <button class="btn-sm btn-outline" style="padding: 10px; border-radius:10px;" onclick="CreditManager.downloadStatement('${c.id}')">Statement</button>
                        </div>
                    </div>
                `).join('')}
                ${debtors.length === 0 ? '<div style="grid-column: 1/-1; text-align:center; padding:50px; color:#888;">No outstanding debts! Great job.</div>' : ''}
            </div>
        `;
    },

    renderCustomerManagement(container) {
        const customers = StorageManager.getCustomers() || [];

        container.innerHTML = `
            <div class="module-header" style="background:#fff; padding:24px; border-bottom:1px solid #e2e8f0; display:flex; justify-content:space-between; align-items:center;">
                <div>
                    <h3 style="margin:0;">👤 Customer Management</h3>
                    <p style="margin:5px 0 0 0; color:#64748b; font-size:0.9rem;">Add, edit or remove credit customers.</p>
                </div>
                <button class="btn-primary" onclick="CreditManager.showCustomerForm()" style="padding: 10px 20px; font-weight: 700; border-radius: 12px;">➕ Add New Customer</button>
            </div>
            
            <div style="padding:24px;">
                <div class="table-container" style="background:#fff; border-radius:16px; border:1px solid var(--premium-border); padding:0; overflow:hidden;">
                    <table class="modern-table">
                        <thead>
                            <tr style="background:#f8fafc;">
                                <th style="padding:15px;">Full Name</th>
                                <th>Phone Number</th>
                                <th>Email</th>
                                <th>Address</th>
                                <th>Description</th>
                                <th style="text-align:right;">Balance</th>
                                <th style="text-align:center;">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${customers.map(c => `
                                <tr>
                                    <td style="padding:12px 15px;"><strong>${c.name}</strong></td>
                                    <td>${c.phone || '-'}</td>
                                    <td><small>${c.email || '-'}</small></td>
                                    <td><small>${c.address || '-'}</small></td>
                                    <td><small>${c.description || '-'}</small></td>
                                    <td style="text-align:right; font-weight:800; color:#e11d48;">Rs. ${(c.balance || 0).toLocaleString()}</td>
                                    <td style="text-align:center;">
                                        <button class="btn-icon" onclick="CreditManager.editCustomer('${c.id}')" title="Edit">✏️</button>
                                        <button class="btn-icon" onclick="CreditManager.deleteCustomer('${c.id}')" title="Delete" style="color:#e11d48;">🗑️</button>
                                    </td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            </div>

            <!-- Customer Form Modal -->
            <div id="customerFormModal" class="modal" style="display:none;">
                <div class="modal-content" style="max-width:500px; padding:30px; border-radius:20px;">
                    <h3 id="customerFormTitle" style="margin-top:0;">Add New Customer</h3>
                    <form id="customerDetailForm">
                        <input type="hidden" id="editCustomerId">
                        <div class="form-group">
                            <label>Full Name *</label>
                            <input type="text" id="custName" class="form-control" required placeholder="Enter name">
                        </div>
                        <div class="form-group">
                            <label>Phone Number *</label>
                            <input type="text" id="custPhone" class="form-control" required placeholder="Enter phone">
                        </div>
                        <div class="form-group">
                            <label>Email Address</label>
                            <input type="email" id="custEmail" class="form-control" placeholder="Enter email">
                        </div>
                        <div class="form-group">
                            <label>Home Address</label>
                            <textarea id="custAddress" class="form-control" placeholder="Enter address"></textarea>
                        </div>
                        <div class="form-group">
                            <label>Other Description</label>
                            <textarea id="custDesc" class="form-control" placeholder="Special notes..."></textarea>
                        </div>
                        <div style="display:grid; grid-template-columns: 1fr 1fr; gap:15px;">
                            <div class="form-group">
                                <label>Delivery Fee (Monthly)</label>
                                <input type="number" id="custDelivery" class="form-control" placeholder="Rs. 0">
                            </div>
                            <div class="form-group">
                                <label>Petrol Charges (Monthly)</label>
                                <input type="number" id="custPetrol" class="form-control" placeholder="Rs. 0">
                            </div>
                        </div>
                        <div style="display:flex; gap:12px; margin-top:20px;">
                            <button type="button" class="btn-outline" style="flex:1;" onclick="document.getElementById('customerFormModal').style.display='none'">Cancel</button>
                            <button type="submit" class="btn-primary" style="flex:1;">Save Customer</button>
                        </div>
                    </form>
                </div>
            </div>
        `;

        document.getElementById('customerDetailForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.saveCustomerDetails();
        });
    },

    showCustomerForm() {
        document.getElementById('customerFormTitle').innerText = 'Add New Customer';
        document.getElementById('editCustomerId').value = '';
        document.getElementById('custName').value = '';
        document.getElementById('custPhone').value = '';
        document.getElementById('custEmail').value = '';
        document.getElementById('custAddress').value = '';
        document.getElementById('custDesc').value = '';
        document.getElementById('custDelivery').value = '';
        document.getElementById('custPetrol').value = '';
        document.getElementById('customerFormModal').style.display = 'flex';
    },

    editCustomer(id) {
        const c = StorageManager.getCustomerById(id);
        if (!c) return;
        document.getElementById('customerFormTitle').innerText = 'Edit Customer';
        document.getElementById('editCustomerId').value = c.id;
        document.getElementById('custName').value = c.name;
        document.getElementById('custPhone').value = c.phone || '';
        document.getElementById('custEmail').value = c.email || '';
        document.getElementById('custAddress').value = c.address || '';
        document.getElementById('custDesc').value = c.description || '';
        document.getElementById('custDelivery').value = c.deliveryFee || '';
        document.getElementById('custPetrol').value = c.petrolCharges || '';
        document.getElementById('customerFormModal').style.display = 'flex';
    },

    saveCustomerDetails() {
        const id = document.getElementById('editCustomerId').value || StorageManager.generateId('CUST');
        const existing = StorageManager.getCustomerById(id);

        const customer = {
            id: id,
            name: document.getElementById('custName').value,
            phone: document.getElementById('custPhone').value,
            email: document.getElementById('custEmail').value,
            address: document.getElementById('custAddress').value,
            description: document.getElementById('custDesc').value,
            deliveryFee: parseFloat(document.getElementById('custDelivery').value) || 0,
            petrolCharges: parseFloat(document.getElementById('custPetrol').value) || 0,
            balance: existing ? existing.balance : 0
        };

        StorageManager.saveCustomer(customer);
        document.getElementById('customerFormModal').style.display = 'none';
        this.renderModule();
        showToast("Customer saved successfully!", "success");
    },

    deleteCustomer(id) {
        const c = StorageManager.getCustomerById(id);
        if (!c) return;
        if (c.balance > 0) {
            if (!confirm(`This customer has an outstanding balance of Rs. ${c.balance.toLocaleString()}. Delete anyway? History will be kept.`)) return;
        } else {
            if (!confirm(`Delete customer "${c.name}"?`)) return;
        }

        let customers = StorageManager.getCustomers();
        customers = customers.filter(item => item.id !== id);
        StorageManager.saveData('dairy_customers', customers);
        this.renderModule();
        showToast("Customer removed.", "info");
    },

    selectAndNav(id) {
        this.selectedCustomerId = id;
        this.activeModule = 'customer-accounts';

        // Update sidebar visual
        const items = document.querySelectorAll('#creditTab .sidebar-item');
        items.forEach(i => {
            i.classList.remove('active');
            if (i.dataset.module === 'customer-accounts') i.classList.add('active');
        });

        this.renderModule();
    },

    renderCreditOverview(container) {
        const now = new Date();
        const curMonth = now.getMonth() + 1;
        const curYear = now.getFullYear();
        const today = StorageManager.formatDate();

        container.innerHTML = `
            <div class="module-header" style="background:#fff; padding:24px; border-bottom:1px solid #e2e8f0; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:15px;">
                <div>
                    <h3 style="margin:0;">📈 Credit Sales Overview</h3>
                    <p style="margin:5px 0 0 0; color:#64748b; font-size:0.9rem;">High-level analytics for all credit transactions.</p>
                </div>
                <div style="display:flex; gap:12px; align-items:center; flex-wrap:wrap;">
                    <div style="display:flex; gap:5px; align-items:center;">
                        <label style="font-size:0.7rem; font-weight:800; color:#64748b;">SPECIFIC DATE:</label>
                        <input type="date" id="overviewDate" class="form-control" style="width:auto;" value="">
                    </div>
                    <div style="display:flex; gap:5px; align-items:center;">
                        <label style="font-size:0.7rem; font-weight:800; color:#64748b;">OR MONTH:</label>
                        <select id="overviewMonth" class="form-control" style="width:120px;">
                            ${["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"].map((m, i) => `<option value="${i + 1}" ${i + 1 === curMonth ? 'selected' : ''}>${m}</option>`).join('')}
                        </select>
                        <select id="overviewYear" class="form-control" style="width:90px;">
                            ${[2024, 2025, 2026].map(y => `<option value="${y}" ${y === curYear ? 'selected' : ''}>${y}</option>`).join('')}
                        </select>
                    </div>
                </div>
            </div>
            <div id="overviewStatsContent" style="padding:24px;">
                ${this.getOverviewStatsHtml(curMonth, curYear)}
            </div>
        `;

        const updateOverview = () => {
            const dateVal = document.getElementById('overviewDate').value;
            const m = parseInt(document.getElementById('overviewMonth').value);
            const y = parseInt(document.getElementById('overviewYear').value);

            if (dateVal) {
                // If specific date is picked, prioritize it
                document.getElementById('overviewStatsContent').innerHTML = this.getOverviewStatsHtml(null, null, dateVal);
            } else {
                document.getElementById('overviewStatsContent').innerHTML = this.getOverviewStatsHtml(m, y);
            }
        };

        document.getElementById('overviewDate').addEventListener('change', () => {
            // If date is picked, clear month/year select or just prioritize
            updateOverview();
        });
        document.getElementById('overviewMonth').addEventListener('change', () => {
            document.getElementById('overviewDate').value = '';
            updateOverview();
        });
        document.getElementById('overviewYear').addEventListener('change', () => {
            document.getElementById('overviewDate').value = '';
            updateOverview();
        });
    },

    getOverviewStatsHtml(month, year, specificDate = null) {
        const stats = this.calculateCreditStats(month, year, specificDate);
        let title = "Monthly Breakdown";
        if (specificDate) {
            title = `Daily Breakdown for ${specificDate}`;
        } else {
            const monthName = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][month - 1];
            title = `Monthly Breakdown for ${monthName} ${year}`;
        }

        return `
            <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap:24px; margin-bottom:30px;">
                <div class="summary-card" style="border-left: 6px solid #6366f1;">
                    <label style="font-size:0.7rem; color:#64748b; font-weight:800; text-transform:uppercase; letter-spacing:0.05em;">Total Outstanding (All Time)</label>
                    <div style="color:var(--premium-slate); font-weight:900; font-size:1.8rem; margin-top:8px;">Rs. ${stats.totalAmount.toLocaleString()}</div>
                </div>
                <div class="summary-card" style="border-left: 6px solid #3b82f6;">
                    <label style="font-size:0.7rem; color:#64748b; font-weight:800; text-transform:uppercase; letter-spacing:0.05em;">Credit Sales (Selected Period)</label>
                    <div style="color:var(--premium-blue); font-weight:900; font-size:1.8rem; margin-top:8px;">Rs. ${stats.periodAmount.toLocaleString()}</div>
                </div>
            </div>

            <h4 style="margin:0 0 15px 0; color:var(--premium-slate); font-weight:800;">${title}</h4>
            
            <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap:24px; margin-bottom:40px;">
                <!-- Main Category Cards (with specific metrics) -->
                
                <!-- Milk Card -->
                <div class="summary-card" style="background:linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%); border:1px solid #bae6fd;">
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:10px;">
                        <div style="font-size:0.75rem; color:#0369a1; font-weight:800; text-transform:uppercase;">Milk Total</div>
                        <div style="background:#0369a1; color:#fff; padding:2px 8px; border-radius:10px; font-size:0.7rem; font-weight:700;">MILK</div>
                    </div>
                    <div style="color:#0369a1; font-weight:900; font-size:1.8rem; line-height:1;">Rs. ${stats.milkAmount.toLocaleString()}</div>
                    <div style="margin-top:15px; padding-top:10px; border-top:1px solid rgba(3,105,161,0.1); display:flex; gap:15px;">
                        <div>
                            <small style="display:block; font-size:0.65rem; color:#0369a1; opacity:0.7; font-weight:800;">TOTAL KG</small>
                            <span style="font-weight:900; color:#0369a1; font-size:1.1rem;">${stats.milkKg.toFixed(1)} <small>Kg</small></span>
                        </div>
                        <div>
                            <small style="display:block; font-size:0.65rem; color:#0369a1; opacity:0.7; font-weight:800;">TOTAL MANN</small>
                            <span style="font-weight:900; color:#0369a1; font-size:1.1rem;">${stats.milkMann.toFixed(2)} <small>Mn</small></span>
                        </div>
                    </div>
                </div>

                <!-- Eggs Card -->
                <div class="summary-card" style="background:linear-gradient(135deg, #fefce8 0%, #fef9c3 100%); border:1px solid #fef08a;">
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:10px;">
                        <div style="font-size:0.75rem; color:#854d0e; font-weight:800; text-transform:uppercase;">Eggs Total</div>
                        <div style="background:#854d0e; color:#fff; padding:2px 8px; border-radius:10px; font-size:0.7rem; font-weight:700;">EGGS</div>
                    </div>
                    <div style="color:#854d0e; font-weight:900; font-size:1.8rem; line-height:1;">Rs. ${stats.eggsAmount.toLocaleString()}</div>
                    <div style="margin-top:15px; padding-top:10px; border-top:1px solid rgba(133,77,14,0.1); display:flex; gap:15px;">
                        <div>
                            <small style="display:block; font-size:0.65rem; color:#854d0e; opacity:0.7; font-weight:800;">TOTAL PIECES</small>
                            <span style="font-weight:900; color:#854d0e; font-size:1.1rem;">${stats.eggsPieces} <small>Pcs</small></span>
                        </div>
                        <div>
                            <small style="display:block; font-size:0.65rem; color:#854d0e; opacity:0.7; font-weight:800;">TOTAL CRATES</small>
                            <span style="font-weight:900; color:#854d0e; font-size:1.1rem;">${stats.eggsCrates.toFixed(2)} <small>Crt</small></span>
                        </div>
                    </div>
                </div>

                <!-- Yogurt Card -->
                <div class="summary-card" style="background:linear-gradient(135deg, #fdf2f8 0%, #fce7f3 100%); border:1px solid #fbcfe8;">
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:10px;">
                        <div style="font-size:0.75rem; color:#9d174d; font-weight:800; text-transform:uppercase;">Yogurt Total</div>
                        <div style="background:#9d174d; color:#fff; padding:2px 8px; border-radius:10px; font-size:0.7rem; font-weight:700;">YOGURT</div>
                    </div>
                    <div style="color:#9d174d; font-weight:900; font-size:1.8rem; line-height:1;">Rs. ${stats.yogurtAmount.toLocaleString()}</div>
                    <div style="margin-top:15px; padding-top:10px; border-top:1px solid rgba(157,23,77,0.1);">
                        <small style="display:block; font-size:0.65rem; color:#9d174d; opacity:0.7; font-weight:800;">TOTAL QUANTITY</small>
                        <span style="font-weight:900; color:#9d174d; font-size:1.1rem;">${stats.yogurtQty.toFixed(1)} <small>Qty</small></span>
                    </div>
                </div>

                <!-- Secondary Category Dynamic Cards (Pepsi, Juices, etc.) -->
                ${Object.entries(stats.categories)
                .filter(([cat]) => !['Milk', 'Yogurt', 'Eggs'].includes(cat))
                .map(([cat, info]) => `
                    <div class="summary-card" style="background:linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%); border:1px solid #e2e8f0;">
                        <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:10px;">
                            <div style="font-size:0.75rem; color:#475569; font-weight:800; text-transform:uppercase;">${cat} Total</div>
                            <div style="background:#475569; color:#fff; padding:2px 8px; border-radius:10px; font-size:0.7rem; font-weight:700;">${cat.toUpperCase()}</div>
                        </div>
                        <div style="color:#1e293b; font-weight:900; font-size:1.8rem; line-height:1;">Rs. ${info.amount.toLocaleString()}</div>
                        <div style="margin-top:15px; padding-top:10px; border-top:1px solid rgba(71,85,105,0.1);">
                            <small style="display:block; font-size:0.65rem; color:#475569; opacity:0.7; font-weight:800;">TOTAL QUANTITY</small>
                            <span style="font-weight:900; color:#475569; font-size:1.1rem;">${info.qty} <small>Items</small></span>
                        </div>
                    </div>
                `).join('')}
            </div>
        `;
    },

    downloadStatement(sid) {
        const customer = StorageManager.getCustomerById(sid);
        const start = document.getElementById('billStartDate')?.value;
        const end = document.getElementById('billEndDate')?.value;

        const allSales = StorageManager.getData('dairy_sales') || [];
        let customerSales = allSales.filter(s => s.customerId === sid && (s.paymentType === 'credit' || s.unpaidAmount > 0));

        if (start) customerSales = customerSales.filter(s => s.date >= start);
        if (end) customerSales = customerSales.filter(s => s.date <= end);

        if (typeof PDFGenerator !== 'undefined' && PDFGenerator.generateCustomerStatementPDF) {
            PDFGenerator.generateCustomerStatementPDF(customer, customerSales);
        } else {
            alert("PDF Generator: Statement function not found.");
        }
    },

    downloadDailyPDF() {
        const dateInput = document.getElementById('creditDailyDate');
        const date = dateInput ? dateInput.value : StorageManager.formatDate();
        const allSales = StorageManager.getData('dairy_sales') || [];
        const dailyCredit = allSales.filter(s => s.date === date && (s.paymentType === 'credit' || s.unpaidAmount > 0));

        if (dailyCredit.length === 0) {
            return alert(`No credit sales data found for ${date}.`);
        }

        if (typeof PDFGenerator !== 'undefined' && PDFGenerator.generateDailyCreditSalesPDF) {
            PDFGenerator.generateDailyCreditSalesPDF(date, dailyCredit);
        } else {
            alert("PDF Generator: Daily Ledger function not found.");
        }
    },

    renderMonthlyBills(container) {
        const customers = StorageManager.getCustomers() || [];
        const debtors = customers.filter(c => (c.balance || 0) > 0).sort((a, b) => b.balance - a.balance);
        const today = new Date().toISOString().split('T')[0];

        container.innerHTML = `
            <div class="module-header" style="background:#fff; padding:24px; border-bottom:1px solid #e2e8f0;">
                <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:20px; margin-bottom:20px;">
                    <div>
                        <h3 style="margin:0; font-weight:800; color:var(--premium-slate);">📑 Monthly Bills Management</h3>
                        <p style="margin:5px 0 0 0; color:#64748b; font-size:0.85rem; font-weight:500;">Generate statements, filter by date, and close monthly accounts.</p>
                    </div>
                    <div style="display:flex; gap:12px; align-items:center;">
                        <button class="btn-primary" onclick="CreditManager.generateAllBills()" style="padding: 12px 20px; font-weight:800; border-radius: 12px; background:var(--premium-blue);">🚀 Apply Range & Generate</button>
                        <button class="btn-success" onclick="CreditManager.generateAllBills(true)" style="padding: 12px 20px; font-weight:800; border-radius: 12px; box-shadow: 0 4px 6px -1px rgba(16, 185, 129, 0.2);">📥 Generate All Bills</button>
                        <button class="btn-danger" onclick="CreditManager.promptCloseMonth()" style="padding: 12px 20px; font-weight:800; border-radius: 12px; background: #e11d48; box-shadow: 0 4px 6px -1px rgba(225, 29, 72, 0.2);">🔒 Close Month</button>
                    </div>
                </div>

                <div style="display:grid; grid-template-columns: 2fr 1fr 1fr; gap:16px; align-items:end;">
                    <!-- Search Bar -->
                    <div style="position:relative;">
                        <label style="display:block; font-size:0.7rem; font-weight:800; color:#64748b; margin-bottom:6px; text-transform:uppercase;">Search Customer</label>
                        <span style="position:absolute; left:15px; bottom:14px; font-size:1.1rem; color:#94a3b8;">🔍</span>
                        <input type="text" id="billSearch" placeholder="Name or phone..." 
                            style="width:100%; padding:12px 12px 12px 45px; border-radius:12px; border:2px solid #e2e8f0; font-size:0.95rem; outline:none; transition:all 0.2s; background:#f8fafc;">
                    </div>
                    
                    <!-- Date Range -->
                    <div>
                        <label style="display:block; font-size:0.7rem; font-weight:800; color:#64748b; margin-bottom:6px; text-transform:uppercase;">From Date</label>
                        <input type="date" id="billStartDate" class="form-control" style="width:100%; border-radius:12px; padding:11px;" value="">
                    </div>
                    <div>
                        <label style="display:block; font-size:0.7rem; font-weight:800; color:#64748b; margin-bottom:6px; text-transform:uppercase;">To Date</label>
                        <input type="date" id="billEndDate" class="form-control" style="width:100%; border-radius:12px; padding:11px;" value="">
                    </div>
                </div>
            </div>
            
            <div style="padding:24px; background:#f8fafc; min-height:400px;">
                <div class="management-grid" id="billListContent">
                    ${this.getBillListHtml(debtors)}
                </div>
            </div>
        `;

        const searchInput = document.getElementById('billSearch');
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                const term = e.target.value.toLowerCase();
                const filtered = debtors.filter(c =>
                    c.name.toLowerCase().includes(term) ||
                    (c.phone && c.phone.toLowerCase().includes(term))
                );
                document.getElementById('billListContent').innerHTML = this.getBillListHtml(filtered);
                searchInput.style.borderColor = term ? 'var(--premium-blue)' : '#e2e8f0';
            });
            searchInput.addEventListener('focus', () => searchInput.style.borderColor = 'var(--premium-blue)');
            searchInput.addEventListener('blur', () => { if (!searchInput.value) searchInput.style.borderColor = '#e2e8f0'; });
        }
    },

    getBillListHtml(debtors) {
        if (debtors.length === 0) {
            return '<div style="grid-column: 1/-1; text-align:center; padding:80px; color:#94a3b8; font-style:italic; background:#fff; border:1px dashed #e2e8f0; border-radius:16px;">No matching accounts found.</div>';
        }

        return debtors.map(c => `
            <div class="summary-card" style="display:flex; flex-direction:column; justify-content:space-between; hover:transform-translateY(-3px);">
                <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:16px;">
                    <div>
                        <h4 style="margin:0; font-size: 1.15rem; color: var(--premium-slate); font-weight:800;">${c.name}</h4>
                        <small style="color:#64748b; font-weight: 600;">${c.phone || 'No Phone'}</small>
                    </div>
                    <div style="text-align:right;">
                        <div style="font-size:0.65rem; color:#64748b; font-weight:800; text-transform:uppercase; letter-spacing:0.05em;">OUTSTANDING</div>
                        <div style="color:#e11d48; font-weight:900; font-size:1.5rem; line-height:1.2;">Rs. ${c.balance.toLocaleString()}</div>
                    </div>
                </div>
                <div style="display:flex; gap:10px;">
                    <button class="btn-sm btn-primary" style="flex:1; padding: 10px; font-weight:bold; border-radius:10px;" onclick="CreditManager.selectAndNav('${c.id}')">View Details</button>
                    <button class="btn-sm btn-outline" style="padding: 10px; border-radius:10px;" onclick="CreditManager.downloadStatement('${c.id}')">PDF</button>
                </div>
            </div>
        `).join('');
    },

    generateAllBills(isBulk = false) {
        const start = document.getElementById('billStartDate')?.value;
        const end = document.getElementById('billEndDate')?.value;

        const debtors = StorageManager.getCustomers().filter(c => (c.balance || 0) > 0);
        if (debtors.length === 0) return alert("No outstanding bills to generate.");

        let msg = isBulk ? `Generate and download statements for all ${debtors.length} debtors?` : `Generate customized range bills for ${debtors.length} debtors?`;
        if (start || end) {
            msg += `\n\nSelected Range: ${start || 'Start'} TO ${end || 'End'}`;
        }

        if (!confirm(msg)) return;

        debtors.forEach((customer, index) => {
            setTimeout(() => {
                const allSales = StorageManager.getData('dairy_sales') || [];
                let customerSales = allSales.filter(s => s.customerId === customer.id && (s.paymentType === 'credit' || s.unpaidAmount > 0));

                if (start) customerSales = customerSales.filter(s => s.date >= start);
                if (end) customerSales = customerSales.filter(s => s.date <= end);

                if (customerSales.length > 0) {
                    PDFGenerator.generateCustomerStatementPDF(customer, customerSales);
                }
            }, index * 1000);
        });
    },

    promptCloseMonth() {
        const now = new Date();
        const curMonth = now.getMonth() + 1;
        const curYear = now.getFullYear();

        const monthName = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][curMonth - 2 < 0 ? 11 : curMonth - 2];
        const targetMonth = curMonth - 1 === 0 ? 12 : curMonth - 1;
        const targetYear = curMonth - 1 === 0 ? curYear - 1 : curYear;

        if (confirm(`⚠️ Are you sure you want to CLOSE and LOCK the month of ${monthName} ${targetYear}?\n\nThis will:\n1. Lock all credit sales for that month (cannot be edited/deleted).\n2. Roll over unpaid balances to the current month as 'Previous Due'.\n\nThis action cannot be undone.`)) {
            this.executeCloseMonth(targetMonth, targetYear);
        }
    },

    executeCloseMonth(month, year) {
        let allSales = StorageManager.getData('dairy_sales') || [];
        const customers = StorageManager.getCustomers() || [];

        let totalLockedCount = 0;
        const customerBalances = {};

        // 1. Lock sales and calculate balances
        allSales = allSales.map(s => {
            const sDate = new Date(s.date);
            if ((sDate.getMonth() + 1) === month && sDate.getFullYear() === year) {
                if (s.unpaidAmount > 0) {
                    customerBalances[s.customerId] = (customerBalances[s.customerId] || 0) + s.unpaidAmount;
                }
                s.locked = true;
                totalLockedCount++;
            }
            return s;
        });

        StorageManager.saveData('dairy_sales', allSales);

        // 2. Create Rollover Entries for the next month
        const today = StorageManager.formatDate();
        const nextMonthName = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][month - 1];

        Object.entries(customerBalances).forEach(([cid, balance]) => {
            if (balance <= 0) return;
            const rolloverSale = {
                id: StorageManager.generateId('ROLL'),
                date: today,
                time: "00:00:01",
                customerId: cid,
                customerName: (customers.find(c => c.id === cid) || {}).name || "Unknown",
                items: [{
                    productName: `Previous Due (${nextMonthName} ${year})`,
                    category: "Rollover",
                    quantity: 1,
                    price: balance,
                    total: balance
                }],
                totalAmount: balance,
                paidAmount: 0,
                unpaidAmount: balance,
                paymentType: 'credit',
                isRollover: true
            };
            const sales = StorageManager.getData('dairy_sales') || [];
            sales.push(rolloverSale);
            StorageManager.saveData('dairy_sales', sales);
        });

        showToast(`Month closed! ${totalLockedCount} transactions locked and balances rolled over.`, "success");
        this.renderModule();
    },

    calculateCreditStats(month, year, specificDate = null) {
        const allSales = StorageManager.getData('dairy_sales') || [];
        const creditSales = allSales.filter(s => s.paymentType === 'credit' || s.unpaidAmount > 0);

        const stats = {
            totalAmount: 0,
            periodAmount: 0,
            categories: {}
        };

        creditSales.forEach(sale => {
            const sDateObj = new Date(sale.date);
            stats.totalAmount += (sale.unpaidAmount || 0);

            if (specificDate) {
                if (sale.date !== specificDate) return;
            } else if (month && year) {
                if ((sDateObj.getMonth() + 1) !== month || sDateObj.getFullYear() !== year) return;
            }

            stats.periodAmount += (sale.unpaidAmount || 0);

            (sale.items || []).forEach(item => {
                let cat = item.category;

                // If category is blank/missing, try to use product name as the category
                if (!cat || cat === 'General' || cat === 'Other Items') {
                    cat = item.productName || 'Miscellaneous';
                }

                if (cat.toLowerCase().includes('milk')) cat = 'Milk';
                else if (cat.toLowerCase().includes('egg')) cat = 'Eggs';
                else if (cat.toLowerCase().includes('yogurt')) cat = 'Yogurt';

                if (!stats.categories[cat]) stats.categories[cat] = { amount: 0, qty: 0 };

                stats.categories[cat].amount += item.total;
                stats.categories[cat].qty += (item.quantity || 0);
            });
        });

        if (stats.categories['Milk']) {
            stats.milkKg = stats.categories['Milk'].qty;
            stats.milkMann = stats.milkKg / 40;
            stats.milkAmount = stats.categories['Milk'].amount;
        } else {
            stats.milkKg = 0; stats.milkMann = 0; stats.milkAmount = 0;
        }

        if (stats.categories['Eggs']) {
            stats.eggsPieces = stats.categories['Eggs'].qty;
            stats.eggsCrates = stats.eggsPieces / 30;
            stats.eggsAmount = stats.categories['Eggs'].amount;
        } else {
            stats.eggsPieces = 0; stats.eggsCrates = 0; stats.eggsAmount = 0;
        }

        if (stats.categories['Yogurt']) {
            stats.yogurtQty = stats.categories['Yogurt'].qty;
            stats.yogurtAmount = stats.categories['Yogurt'].amount;
        } else {
            stats.yogurtQty = 0; stats.yogurtAmount = 0;
        }

        return stats;
    }
};

// Auto-run if tab becomes active
document.addEventListener('DOMContentLoaded', () => {
    // CreditManager is usually initialized by app.js, but we can hook here too
});
