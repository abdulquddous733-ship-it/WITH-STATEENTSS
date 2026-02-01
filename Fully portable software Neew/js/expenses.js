// ===== Payments Ledger & Expense Hub Module =====

const ExpensesManager = {
    STORAGE_KEY: 'dairy_expenses',

    initialize() {
        // Set default filter date to today
        const filterInp = document.getElementById('ledgerFilterDate');
        if (filterInp && !filterInp.value) filterInp.value = CalendarManager.currentDate;

        this.setupEventListeners();
        this.renderExpenseHistory();
        this.renderExpenseSummary();
        this.renderUnifiedPayablesLedger();
    },

    // Routine Expenses (Petrol, Lunch, etc.)
    getExpenses() {
        return StorageManager.getData(this.STORAGE_KEY) || [];
    },

    // UNIFIED PAYABLES: Inventory Bulls + Routine Expenses Hub
    renderUnifiedPayablesLedger() {
        const container = document.getElementById('pendingInventoryBills');
        if (!container) return;

        const filterDate = document.getElementById('ledgerFilterDate')?.value || CalendarManager.currentDate;
        const inventoryData = StorageManager.getData('dairy_inventory') || [];

        const pendingBills = [];
        const settledBills = [];

        inventoryData.forEach(dayInv => {
            // Priority: Only show bills if they match the selected filter date
            if (dayInv.date !== filterDate) return;

            if (dayInv.purchases) {
                dayInv.purchases.forEach(p => {
                    const payments = p.paymentHistory || [{ date: dayInv.date, amount: p.paidAmt || 0 }];
                    const totalPaid = payments.reduce((sum, pay) => sum + (pay.amount || 0), 0);
                    const bill = p.totalCost || 0;
                    const balance = bill - totalPaid;

                    const billData = {
                        ...p,
                        purchDate: dayInv.date,
                        balance,
                        paidSoFar: totalPaid,
                        isSettled: balance <= 0.5
                    };

                    if (billData.isSettled) settledBills.push(billData);
                    else pendingBills.push(billData);
                });
            }
        });

        // Combine and Sort: Pending first, then by date desc
        pendingBills.sort((a, b) => new Date(b.purchDate) - new Date(a.purchDate));
        settledBills.sort((a, b) => new Date(b.purchDate) - new Date(a.purchDate));

        let html = `
            <div class="payments-ledger-hub">
                <div style="margin-bottom: 25px;">
                    <h4 style="color: #c53030; font-size: 0.85em; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 15px; border-bottom: 2px solid #fed7d7; padding-bottom: 8px;">
                        ⚠️ Outstanding Payables for ${filterDate || 'Selected Date'} (${pendingBills.length})
                    </h4>
                    ${this.buildPayablesTable(pendingBills)}
                </div>

                <div style="margin-top: 40px;">
                    <h4 style="color: #718096; font-size: 0.85em; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 15px; border-bottom: 2px solid #edf2f7; padding-bottom: 8px;">
                        ✅ Settled on this Date
                    </h4>
                    ${this.buildPayablesTable(settledBills, true)}
                </div>
            </div>
        `;

        container.innerHTML = html;

        // Update Global Badge
        const badge = document.getElementById('pendingBillsBadge');
        if (badge) {
            badge.textContent = `${pendingBills.length} Pending`;
            badge.style.background = pendingBills.length > 0 ? '#e53e3e' : '#38a169';
        }
    },

    buildPayablesTable(bills, hideActions = false) {
        if (bills.length === 0) {
            return `<p class="placeholder-text" style="text-align:center; padding:20px;">No records found.</p>`;
        }

        let html = `
            <div style="overflow-x: auto;">
                <table class="report-table" style="width:100%; min-width:800px; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden;">
                    <thead style="background:#f8fafc;">
                        <tr>
                            <th style="padding:12px; text-align:left;">Date</th>
                            <th style="padding:12px; text-align:left;">Supplier / Item</th>
                            <th style="padding:12px; text-align:right;">Bill Total</th>
                            <th style="padding:12px; text-align:right;">Paid So Far</th>
                            <th style="padding:12px; text-align:right;">Balance</th>
                            <th style="padding:12px; text-align:center;">Status</th>
                            ${!hideActions ? '<th style="padding:12px; text-align:center;">Action</th>' : ''}
                        </tr>
                    </thead>
                    <tbody>
        `;

        bills.forEach(b => {
            const balance = b.balance;
            const statusColor = balance <= 0.5 ? '#38a169' : (b.paidSoFar > 0 ? '#ed8936' : '#e53e3e');
            const statusText = balance <= 0.5 ? 'PAID' : (b.paidSoFar > 0 ? 'PARTIAL' : 'UNPAID');

            html += `
                <tr style="border-bottom:1px solid #edf2f7;">
                    <td style="padding:12px; font-size:0.85em; color:#718096;">${b.purchDate}</td>
                    <td style="padding:12px;">
                        <div style="font-weight:700;">${b.vendor || 'General Supplier'}</div>
                        <div style="font-size:0.75em; color:#718096;">📦 ${b.productName}</div>
                    </td>
                    <td style="padding:12px; text-align:right; font-weight:600;">Rs. ${b.totalCost.toLocaleString()}</td>
                    <td style="padding:12px; text-align:right; color:#38a169;">Rs. ${b.paidSoFar.toLocaleString()}</td>
                    <td style="padding:12px; text-align:right; font-weight:800; color:${balance > 0 ? '#e53e3e' : '#718096'};">
                        Rs. ${balance.toLocaleString()}
                    </td>
                    <td style="padding:12px; text-align:center;">
                        <span style="background:${statusColor}15; color:${statusColor}; padding:4px 10px; border-radius:12px; font-size:0.7em; font-weight:800; border:1px solid ${statusColor}30;">
                            ${statusText}
                        </span>
                    </td>
                    ${!hideActions ? `
                        <td style="padding:12px; text-align:center;">
                            <button onclick="ExpensesManager.openSettleModal('${b.id}', '${b.purchDate}', ${balance})" 
                                    class="btn-sm btn-primary" style="padding:6px 15px; border-radius:6px; font-weight:bold;">
                                💸 SETTLE
                            </button>
                        </td>
                    ` : ''}
                </tr>
            `;
        });

        html += '</tbody></table></div>';
        return html;
    },

    // SETTLEMENT LOGIC
    openSettleModal(id, date, balance) {
        const modal = document.getElementById('settleBillModal');
        const details = document.getElementById('settleBillDetails');
        const input = document.getElementById('settleAmount');
        const hiddenId = document.getElementById('settlePurchaseId');
        const hiddenDate = document.getElementById('settlePurchaseDate');
        const maxHint = document.getElementById('settleMaxHint');

        if (!modal || !details) return;

        hiddenId.value = id;
        hiddenDate.value = date;
        input.value = balance;
        input.max = balance;
        maxHint.textContent = `Remaining balance: Rs. ${balance.toLocaleString()}`;

        details.innerHTML = `
            <div style="display:flex; justify-content:space-between;">
                <span>Bill Date: <strong>${date}</strong></span>
                <span>Outstanding: <strong style="color:#e53e3e;">Rs. ${balance.toLocaleString()}</strong></span>
            </div>
        `;

        modal.style.display = 'block';
    },

    handleSettleSubmit() {
        const id = document.getElementById('settlePurchaseId').value;
        const date = document.getElementById('settlePurchaseDate').value;
        const amount = parseFloat(document.getElementById('settleAmount').value);
        const method = document.getElementById('settleMethod').value;

        if (isNaN(amount) || amount <= 0) {
            showToast('Enter a valid payment amount', 'error');
            return;
        }

        const inventoryData = StorageManager.getData('dairy_inventory') || [];
        const dayInv = inventoryData.find(i => i.date === date);

        if (dayInv && dayInv.purchases) {
            const p = dayInv.purchases.find(p => p.id === id);
            if (p) {
                const currentBalance = p.totalCost - (p.paidAmt || 0);
                if (amount > currentBalance + 0.5) { // Allowance for minor rounding
                    if (!confirm(`This payment (Rs. ${amount.toLocaleString()}) exceeds the remaining balance (Rs. ${currentBalance.toLocaleString()}). Proceed anyway?`)) {
                        return;
                    }
                }

                // Initialize history if missing, but DO NOT duplicate the paidAmt if history exists
                if (!p.paymentHistory || p.paymentHistory.length === 0) {
                    const existingPaid = p.paidAmt || 0;
                    p.paymentHistory = existingPaid > 0 ? [{ date: date, amount: existingPaid, method: 'initial' }] : [];
                }

                p.paymentHistory.push({
                    date: CalendarManager.currentDate,
                    amount: amount,
                    method: method
                });

                // Final safety: p.paidAmt is always strictly the sum of the history
                p.paidAmt = p.paymentHistory.reduce((sum, pay) => sum + (parseFloat(pay.amount) || 0), 0);

                StorageManager.saveData('dairy_inventory', inventoryData);
                showToast(`Recorded Rs. ${amount.toLocaleString()} payment!`, 'success');

                document.getElementById('settleBillModal').style.display = 'none';

                // Refresh both modules
                if (typeof SuppliersManager !== 'undefined') {
                    SuppliersManager.renderDailyPayablesAudit();
                    SuppliersManager.renderMonthlySupplierHistory();
                }
                StorageManager.triggerDataSync('inventory');
            }
        }
    },

    // UI Logic
    toggleExpenseForm() {
        const wrapper = document.getElementById('routineExpenseFormWrapper');
        if (wrapper) {
            const isHidden = wrapper.style.display === 'none';
            wrapper.style.display = isHidden ? 'block' : 'none';
        }
    },

    // Routine Expense Methods
    addExpense(d) {
        const expenses = this.getExpenses();
        const expense = {
            id: StorageManager.generateId('EXP'),
            date: d.date,
            category: d.category,
            description: d.description,
            amount: parseFloat(d.amount),
            createdAt: new Date().toISOString()
        };
        expenses.push(expense);
        StorageManager.saveData(this.STORAGE_KEY, expenses);
        StorageManager.triggerDataSync('expenses');
        return expense;
    },

    renderExpenseHistory() {
        const viewDate = CalendarManager.currentDate;
        const expenses = this.getExpenses().filter(ex => ex.date === viewDate);
        const container = document.getElementById('expenseHistory');
        if (!container) return;

        if (expenses.length === 0) {
            container.innerHTML = `<p class="placeholder-text">No routine expenses for ${viewDate}.</p>`;
            return;
        }

        let html = `
            <table class="report-table">
                <thead>
                    <tr><th>Category</th><th>Description</th><th style="text-align:right;">Amount</th><th>Action</th></tr>
                </thead>
                <tbody>
        `;
        expenses.forEach(ex => {
            html += `
                <tr>
                    <td><span class="badge" style="background:#edf2f7; color:#4a5568;">${this.formatCategory(ex.category)}</span></td>
                    <td>${ex.description}</td>
                    <td style="text-align:right; font-weight:bold;">${ex.amount.toLocaleString()}</td>
                    <td><button class="btn-icon" onclick="ExpensesManager.handleDelete('${ex.id}')">🗑️</button></td>
                </tr>
            `;
        });
        html += '</tbody></table>';
        container.innerHTML = html;
    },

    renderExpenseSummary() {
        const expenses = this.getExpenses();
        const container = document.getElementById('expenseSummary');
        if (!container) return;
        const totals = this.getTotalByCategory(expenses);
        const grandTotal = this.getTotalAmount(expenses);
        let html = '<div class="expense-summary-grid" style="display:grid; grid-template-columns:repeat(4, 1fr); gap:15px; margin-bottom:20px;">';
        ['staff-lunch', 'staff-dinner', 'staff-breakfast', 'petrol', 'gas', 'maintenance', 'internet', 'home', 'other'].forEach(c => {
            html += `
                <div style="background:white; padding:15px; border-radius:8px; border:1px solid #e2e8f0;">
                    <div style="font-size:0.75em; color:#718096; text-transform:uppercase; font-weight:800;">${this.formatCategory(c)}</div>
                    <div style="font-size:1.1em; font-weight:700; color:#2d3748; margin-top:4px;">Rs. ${(totals[c] || 0).toLocaleString()}</div>
                </div>`;
        });
        html += '</div>';
        container.innerHTML = html;
    },

    formatCategory(c) {
        const map = {
            'staff-lunch': 'Staff Lunch',
            'staff-dinner': 'Staff Dinner',
            'staff-breakfast': 'Staff Breakfast',
            'petrol': 'Petrol',
            'gas': 'Gas',
            'home': 'Home Exp',
            'maintenance': 'Repair & Maint.',
            'internet': 'Internet Fee',
            'other': 'Others'
        };
        return map[c] || c;
    },
    getTotalByCategory(exps) {
        const t = {}; exps.forEach(e => t[e.category] = (t[e.category] || 0) + e.amount); return t;
    },
    getTotalAmount(exps) { return exps.reduce((s, e) => s + e.amount, 0); },
    handleDelete(id) {
        if (!confirm('Delete expense?')) return;
        const filtered = this.getExpenses().filter(e => e.id !== id);
        StorageManager.saveData(this.STORAGE_KEY, filtered);
        this.renderExpenseHistory(); this.renderExpenseSummary();
        StorageManager.triggerDataSync('expenses');
    },

    getExpensesByDateRange(s, e) {
        return this.getExpenses().filter(ex => ex.date >= s && ex.date <= e);
    },

    setupEventListeners() {
        // Date Filter Listener
        const filterInp = document.getElementById('ledgerFilterDate');
        if (filterInp) {
            filterInp.addEventListener('change', () => this.renderUnifiedPayablesLedger());
        }

        const form = document.getElementById('addExpenseForm');
        if (form) {
            form.addEventListener('submit', (e) => {
                e.preventDefault();
                const d = {
                    date: document.getElementById('expenseDate').value,
                    category: document.getElementById('expenseCategory').value,
                    description: document.getElementById('expenseDescription').value,
                    amount: document.getElementById('expenseAmount').value
                };
                if (d.date && d.category && d.amount) {
                    this.addExpense(d); this.renderExpenseHistory(); this.renderExpenseSummary();
                    form.reset(); document.getElementById('expenseDate').value = CalendarManager.currentDate;
                    showToast('Expense saved', 'success');
                }
            });
        }

        // Settle Bill Modal Controls
        document.getElementById('closeSettleModal')?.addEventListener('click', () => {
            document.getElementById('settleBillModal').style.display = 'none';
        });

        document.getElementById('settleBillForm')?.addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleSettleSubmit();
        });

        document.addEventListener('data-synced', (e) => {
            if (e.detail.key === 'inventory') this.renderUnifiedPayablesLedger();
            if (e.detail.key === 'expenses') { this.renderExpenseHistory(); this.renderExpenseSummary(); }
            if (e.detail.key === 'calendar_date') {
                this.renderUnifiedPayablesLedger();
                this.renderExpenseHistory();
                const dateInp = document.getElementById('expenseDate');
                if (dateInp) dateInp.value = CalendarManager.currentDate;
            }
        });
    }
};

// End of Expenses module
// (Initialization handled by app.js)
