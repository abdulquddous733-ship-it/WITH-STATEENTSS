/**
 * Daily Statement & Financial Reports Manager (Phase 7 - Polished)
 * Features: Neutral Dashboard, Dynamic Cards, Detailed Bill Breakup, Clean Headers
 */

const DailyStatementManager = {
    startDate: '',
    endDate: '',
    basis: 'both',
    expandedSections: {
        revenue: true,
        bills: true,
        expenses: false
    },

    initialize() {
        this.setupEventListeners();
        this.resetToToday();

        document.addEventListener('data-synced', () => {
            const activeTab = document.querySelector('.tab-btn.active')?.dataset.tab;
            if (activeTab === 'financialStatement') this.renderDailyStatement();
        });

        document.addEventListener('date-changed', () => {
            this.syncWithGlobalDate();
        });
    },

    setupEventListeners() {
        document.getElementById('statementStartDate')?.addEventListener('change', (e) => {
            this.startDate = e.target.value;
            this.renderDailyStatement();
        });
        document.getElementById('statementEndDate')?.addEventListener('change', (e) => {
            this.endDate = e.target.value;
            this.renderDailyStatement();
        });

        document.getElementById('btnApplyRange')?.addEventListener('click', () => {
            this.startDate = document.getElementById('statementStartDate').value;
            this.endDate = document.getElementById('statementEndDate').value;
            this.renderDailyStatement();
        });
    },

    resetToToday() {
        const today = CalendarManager.currentDate;
        this.startDate = today;
        this.endDate = today;
        this.updateDateInputs();
        this.renderDailyStatement();
    },

    syncWithGlobalDate() {
        this.startDate = CalendarManager.currentDate;
        this.endDate = CalendarManager.currentDate;
        this.updateDateInputs();
        this.renderDailyStatement();
    },

    updateDateInputs() {
        const sEl = document.getElementById('statementStartDate');
        const eEl = document.getElementById('statementEndDate');
        if (sEl) sEl.value = this.startDate;
        if (eEl) eEl.value = this.endDate;
    },

    setBasis(basis) {
        this.basis = basis;
        document.querySelectorAll('.basis-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.basis === basis);
        });

        const thTotal = document.getElementById('thTotalPosition');
        const thCash = document.getElementById('thCashFlow');
        if (thTotal) thTotal.style.display = (basis === 'cash') ? 'none' : 'table-cell';
        if (thCash) thCash.style.display = (basis === 'total') ? 'none' : 'table-cell';

        this.renderDailyStatement();
    },

    async renderDailyStatement() {
        const data = await this.aggregateStatementData(this.startDate, this.endDate);

        const periodEl = document.getElementById('statementPeriodDisplay');
        if (periodEl) {
            periodEl.textContent = StorageManager.formatDisplayDate(this.startDate);
            if (this.startDate !== this.endDate) {
                periodEl.textContent += ` to ${StorageManager.formatDisplayDate(this.endDate)}`;
            }
        }

        this.updateCalculations(data);
        this.renderQuickBar();
        this.renderTable();
    },

    updateCalculations(data) {
        const grossSales = (Number(data.sales.cash) || 0) + (Number(data.sales.creditTotal) || 0);
        const totalExp = Number(data.expenseTotals.total) || 0;
        const totalBills = Number(data.invTotals.bills) || 0;
        const stockChange = (Number(data.invTotals.closingWorth) || 0) - (Number(data.invTotals.openingWorth) || 0);

        const netProfit = (grossSales - (Number(data.sales.discount) || 0) + (Number(data.sales.tip) || 0)) + stockChange - (totalExp + totalBills);

        // Exclude Credit Recovery in Cash In (User Request)
        const creditRecovery = Number(data.sales.creditRecovery) || 0;
        const totalInCash = Number(data.sales.cash) || 0;
        const totalOutCash = (Number(data.invTotals.paidToSuppliers) || 0) + totalExp;
        const netCashFlow = totalInCash - totalOutCash;

        this.calc = { data, grossSales, totalBills, totalExp, netProfit, netCashFlow, totalInCash, totalOutCash };
    },

    renderQuickBar() {
        const container = document.getElementById('statementKpiGrid');
        if (!container) return;

        const { data, grossSales, totalBills, totalExp, netProfit, netCashFlow, totalInCash } = this.calc;

        const card = (label, value, theme, icon, sub = '') => {
            const numValue = Number(value) || 0;
            return `
                <div class="flashy-kpi-card ${theme}">
                    <div class="card-icon">${icon}</div>
                    <label>${label}</label>
                    <div class="value">Rs. ${numValue.toLocaleString()}</div>
                    ${sub ? `<div class="sub-value">${sub}</div>` : ''}
                </div>
            `;
        };

        let html = '';
        if (this.basis === 'total' || this.basis === 'both') {
            html += card('Gross Sales', grossSales, 'kpi-blue', '📊', `Incl. Credit Sales`);
            html += card('Total Daily Bills', totalBills, 'kpi-purple', '🛒', `${data.invTotals.billCount} Bill(s)`);
            html += card('Total Expenses', totalExp, 'kpi-orange', '💸');
            html += card('Daily Profit', netProfit, netProfit >= 0 ? 'kpi-green' : 'kpi-red', '💰');
        }

        if (this.basis === 'cash' || this.basis === 'both') {
            html += card('Cash Collected', totalInCash, 'kpi-teal', '📥', `Physical Cash In`);
            html += card('Bills Paid', data.invTotals.paidToSuppliers, 'kpi-purple', '📤', `Cash Out to Suppliers`);
            html += card('Net Cash Flow', netCashFlow, netCashFlow >= 0 ? 'kpi-green' : 'kpi-red', '⚖️');
        }

        html += `
            <div class="flashy-kpi-card kpi-red">
                <div class="pending-badge">${data.invTotals.pendingCount}</div>
                <div class="card-icon">🔔</div>
                <label>Pending Bills</label>
                <div class="value">${data.invTotals.pendingCount}</div>
                <div class="sub-value">Awaiting Payment</div>
            </div>
        `;

        container.innerHTML = html;
    },

    renderTable() {
        const body = document.getElementById('mainStatementBody');
        if (!body) return;

        const { data, grossSales, totalBills, totalExp, netProfit, netCashFlow, totalInCash } = this.calc;
        let html = '';

        const fmt = (v) => {
            const num = Number(v);
            if (v === null || v === undefined || isNaN(num)) return '0';
            if (num < 0) return `(${Math.abs(num).toLocaleString()})`;
            return num.toLocaleString();
        };

        const drawRow = (label, acc, csh, options = {}) => {
            const isHeader = options.isHeader || false;
            const isBold = options.isBold || false;
            const isSub = options.isSub || false;
            const section = options.id || '';
            const isCollapsible = options.collapsible || false;
            const isNet = options.isNet || false;
            const border = options.border || false;

            if (isSub && !this.expandedSections[section]) return '';

            const rowClass = `${isHeader ? 'row-section-header' : ''} ${isBold ? 'row-bold' : ''} ${isNet ? 'row-net-highlight' : ''} ${border ? 'row-total-border' : ''}`;
            const click = isCollapsible ? `onclick="DailyStatementManager.toggleSection('${section}')"` : '';

            const accDisp = (this.basis === 'cash') ? 'none' : 'table-cell';
            const cshDisp = (this.basis === 'total') ? 'none' : 'table-cell';

            // User Fix: Remove Rs. 0 from Headers
            const showAmounts = !isHeader;
            const finalAcc = showAmounts ? `Rs. ${fmt(acc)}` : '';
            const finalCsh = showAmounts ? `Rs. ${fmt(csh)}` : '';

            return `
                <tr class="${rowClass}" ${click} style="${isCollapsible ? 'cursor:pointer' : ''}">
                    <td class="col-desc">
                        <div style="display:flex; align-items:center;">
                            ${isCollapsible ? `<span class="toggle-btn">${this.expandedSections[section] ? '▾' : '▸'}</span>` : ''}
                            ${isSub ? '&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;' : ''}${label}
                        </div>
                    </td>
                    <td class="col-total" style="display:${accDisp}">${finalAcc}</td>
                    <td class="col-cash" style="display:${cshDisp}">${finalCsh}</td>
                </tr>
            `;
        };

        // 1. REVENUE
        html += drawRow('REVENUE & SALES', null, null, { isHeader: true, collapsible: true, id: 'revenue' });
        html += drawRow('Cash Sales (Today)', data.sales.cash, data.sales.cash, { isSub: true, id: 'revenue' });
        html += drawRow('Credit Sales (Today)', data.sales.creditTotal, 0, { isSub: true, id: 'revenue' });

        html += drawRow('Total Revenue / Inflow', grossSales, totalInCash, { isBold: true, border: true });

        // 2. DAILY BILLS
        html += drawRow('BUSINESS SPEND (DAILY BILLS)', null, null, { isHeader: true, collapsible: true, id: 'bills' });

        // Detailed Bill Breakup
        if (this.expandedSections.bills) {
            Object.values(data.invTotals.groupedBills).forEach(bill => {
                html += drawRow(`${bill.vendor} (Bill)`, bill.totalCost, bill.paidAmt, { isSub: true, id: 'bills' });
            });
        }
        html += drawRow('Total Daily Bills', totalBills, data.invTotals.paidToSuppliers, { isBold: true, border: true });

        // 3. DAILY EXPENSES
        html += drawRow('DAILY EXPENSES', null, null, { isHeader: true, collapsible: true, id: 'expenses' });
        if (this.expandedSections.expenses) {
            const categories = ['Employees Lunch', 'Employees Dinner', 'Employees Breakfast', 'Petrol', 'Gas', 'Repairs & Maintenance', 'Internet Fee', 'Home Expense', 'Others'];
            const expMap = {}; categories.forEach(c => expMap[c] = 0);
            data.expenseEntries.forEach(e => {
                if (expMap.hasOwnProperty(e.category)) expMap[e.category] += e.amount;
                else expMap['Others'] += e.amount;
            });
            categories.forEach(cat => {
                if (expMap[cat] > 0) html += drawRow(cat, expMap[cat], expMap[cat], { isSub: true, id: 'expenses' });
            });
        }
        html += drawRow('Total Daily Expenses', totalExp, totalExp, { isBold: true, border: true });

        // 4. NET
        html += drawRow('Daily Profit / Net Cash Flow', netProfit, netCashFlow, { isNet: true, isBold: true });

        body.innerHTML = html;
        const finalBox = document.getElementById('statementFinalBox');
        if (finalBox) finalBox.innerHTML = '';
    },

    toggleSection(id) {
        this.expandedSections[id] = !this.expandedSections[id];
        this.renderDailyStatement();
    },

    async aggregateStatementData(startDate, endDate) {
        const dates = this.getDateRangeArray(startDate, endDate);
        const salesData = { cash: 0, creditTotal: 0, discount: 0, tip: 0, creditRecovery: 0 };
        const invTotals = { bills: 0, paidToSuppliers: 0, openingWorth: 0, closingWorth: 0, pendingCount: 0, billCount: 0, groupedBills: {} };
        let routineExpenseTotal = 0;
        let expenseEntries = [];

        // Pre-fetch Customers and Ledger Map
        const customers = StorageManager.getCustomers() || [];
        const ledgerMap = {};
        customers.forEach(c => {
            if (c.ledger) {
                c.ledger.forEach(l => {
                    if (l.saleId && l.type === 'payment') {
                        ledgerMap[l.saleId] = (ledgerMap[l.saleId] || 0) + (l.amount || 0);
                    }
                });
            }
        });

        // 1. SALES DATA
        const allSales = StorageManager.getData('dairy_sales') || [];
        dates.forEach(date => {
            allSales.filter(s => s.date === date).forEach(s => {
                salesData.discount += (s.discountAmount || 0);
                salesData.tip += (s.tipAmount || 0);

                const totalPaid = s.paidAmount || 0;
                const ledgerPaid = ledgerMap[s.id] || 0;
                const posCash = Math.max(0, totalPaid - ledgerPaid);

                if (s.paymentType === 'cash') {
                    salesData.cash += posCash;
                } else {
                    salesData.cash += posCash;
                    salesData.creditTotal += (s.totalAmount - posCash);
                }
            });
        });

        // 2. CUSTOMER PAYMENTS (Ledger)
        customers.forEach(c => {
            if (c.ledger) {
                c.ledger.forEach(entry => {
                    if (entry.type === 'payment' && dates.includes(entry.date)) {
                        const amount = (entry.amount || 0);

                        // If payment is for a SALE made in the current range, we reduce the "Outstanding Credit" figure
                        // But we recognize the inflow as "Credit Recovery" (not Cash Sales)
                        const linkedSale = entry.saleId ? allSales.find(s => s.id === entry.saleId) : null;

                        salesData.creditRecovery += amount; // Always Credit Recovery/Collection

                        if (entry.saleDate && dates.includes(entry.saleDate) && linkedSale) {
                            salesData.creditTotal -= amount;
                            // We DO NOT add to salesData.cash
                            // Because user wants it shown as "Credit Receivable", not "Cash Sales"
                        }
                    }
                });
            }
        });

        // 3. INVENTORY & BILLS
        const allInventory = StorageManager.getData('dairy_inventory') || [];
        let globalPending = 0;

        // Calculate Pending Bills Global Count
        allInventory.forEach(day => {
            if (day.purchases) {
                day.purchases.forEach(p => {
                    if (p.isDeduction || !p.vendor || p.id.startsWith('PROD-')) return;
                    // Calculate remaining balance dynamically
                    const hist = (p.paymentHistory || []).reduce((sum, h) => sum + (h.amount || 0), 0);
                    // If no history, assumes paidAmt is initial. If history exists, trust history + initial?
                    // Actually, p.paidAmt is the authority on TOTAL paid.
                    const unpaid = (p.totalCost || 0) - (p.paidAmt || 0);
                    if (unpaid > 1) globalPending++;
                });
            }
        });
        invTotals.pendingCount = globalPending;

        // Calculate Bills & Payments for Selected Range
        // Iterate ALL inventory days to catch payments made TODAY for PAST bills
        allInventory.forEach(dayData => {
            if (dayData.purchases) {
                dayData.purchases.forEach(p => {
                    if (p.isDeduction || !p.vendor || p.id.startsWith('PROD-')) return;

                    const vendor = p.vendor || 'Unknown';
                    const isCreatedToday = dates.includes(dayData.date);

                    // 1. Total Bills Calculation (New Bills Only)
                    if (isCreatedToday) {
                        invTotals.bills += p.totalCost;
                        invTotals.billCount++;
                    }

                    // 2. Calculate Payment Outflow for TODAY
                    let paidInThisRange = 0;
                    // From History (Subsequent payments)
                    if (p.paymentHistory) {
                        p.paymentHistory.forEach(h => {
                            if (dates.includes(h.date)) paidInThisRange += h.amount;
                        });
                    }
                    // Initial Payment (created with bill)
                    if (isCreatedToday) {
                        const totalHistoryPaid = (p.paymentHistory || []).reduce((sum, h) => sum + h.amount, 0);
                        const initialPay = (p.paidAmt || 0) - totalHistoryPaid;
                        if (initialPay > 0.1) paidInThisRange += initialPay;
                    }

                    invTotals.paidToSuppliers += paidInThisRange;

                    // 3. Group By Vendor (Show if Created Today OR Paid Today)
                    if (isCreatedToday || paidInThisRange > 0.1) {
                        if (!invTotals.groupedBills[vendor]) {
                            invTotals.groupedBills[vendor] = {
                                vendor,
                                totalCost: 0,
                                paidAmt: 0
                            };
                        }

                        if (isCreatedToday) {
                            invTotals.groupedBills[vendor].totalCost += p.totalCost;
                        }
                        invTotals.groupedBills[vendor].paidAmt += paidInThisRange;
                    }
                });
            }
        });

        // 4. CLOSING STOCK & EXPENSES
        if (typeof InventoryManager !== 'undefined') {
            const products = StorageManager.getProducts();
            const startStock = InventoryManager.calculateFullStockState(startDate);
            const endStock = InventoryManager.calculateFullStockState(endDate);
            const productList = Object.keys(startStock);

            // Re-calc opening/closing to be safe
            productList.forEach(pid => {
                const p = products.find(prod => prod.id === pid) || {};
                const cost = p.costPrice || 0;
                // If calculateFullStockState returns meaningful objects
                const sOpen = startStock[pid] ? startStock[pid].opening : 0;
                const sClose = endStock[pid] ? endStock[pid].closing : 0;
                invTotals.openingWorth += (sOpen * cost);
                invTotals.closingWorth += (sClose * cost);
            });
        }

        const allExpenses = StorageManager.getData('dairy_expenses') || [];
        allExpenses.filter(e => dates.includes(e.date)).forEach(e => {
            routineExpenseTotal += e.amount;
            expenseEntries.push(e);
        });

        return { sales: salesData, invTotals, expenseTotals: { total: routineExpenseTotal }, expenseEntries };
    },

    getDateRangeArray(start, end) {
        const arr = [];
        let dt = new Date(start + 'T00:00:00');
        const endDt = new Date(end + 'T00:00:00');
        while (dt <= endDt) { arr.push(StorageManager.formatDate(dt)); dt.setDate(dt.getDate() + 1); }
        return arr;
    },

    exportPDF() {
        window.print();
    }
};
