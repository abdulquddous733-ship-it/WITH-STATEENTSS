// ===== Financial Statement & Profit/Loss Summary Module =====

const FinancialStatementManager = {
    currentMonth: new Date().getMonth() + 1,
    currentYear: new Date().getFullYear(),
    viewBasis: 'total', // 'total' (Accrual) or 'cash' (Cash Basis)

    initialize() {
        this.populateSelects();
        this.setupEventListeners();
        this.renderFinancialStatement();

        // Listen for data syncs
        document.addEventListener('data-synced', (e) => {
            const activeTab = document.querySelector('.tab-btn.active')?.dataset.tab;
            if (activeTab === 'financialStatement') {
                this.renderFinancialStatement();
            }
        });
    },

    setupEventListeners() {
        const monthSelect = document.getElementById('finStatementMonth');
        const yearSelect = document.getElementById('finStatementYear');
        const basisSelect = document.getElementById('finStatementBasis');

        monthSelect?.addEventListener('change', (e) => {
            this.currentMonth = parseInt(e.target.value);
            this.renderFinancialStatement();
        });

        yearSelect?.addEventListener('change', (e) => {
            this.currentYear = parseInt(e.target.value);
            this.renderFinancialStatement();
        });

        basisSelect?.addEventListener('change', (e) => {
            this.viewBasis = e.target.value;
            this.renderFinancialStatement();
        });
    },

    populateSelects() {
        const monthSelect = document.getElementById('finStatementMonth');
        const yearSelect = document.getElementById('finStatementYear');
        const basisSelect = document.getElementById('finStatementBasis');

        if (!monthSelect || !yearSelect) return;

        monthSelect.innerHTML = '';
        yearSelect.innerHTML = '';

        const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
        months.forEach((m, i) => {
            const opt = document.createElement('option');
            opt.value = i + 1;
            opt.textContent = m;
            if (i + 1 === this.currentMonth) opt.selected = true;
            monthSelect.appendChild(opt);
        });

        for (let y = 2024; y <= new Date().getFullYear() + 1; y++) {
            const opt = document.createElement('option');
            opt.value = y;
            opt.textContent = y;
            if (y === this.currentYear) opt.selected = true;
            yearSelect.appendChild(opt);
        }

        if (basisSelect) {
            basisSelect.innerHTML = `
                <option value="total" ${this.viewBasis === 'total' ? 'selected' : ''}>📊 Total Position (Accrual)</option>
                <option value="cash" ${this.viewBasis === 'cash' ? 'selected' : ''}>💸 Cash Flow (Basis)</option>
            `;
        }
    },

    async renderFinancialStatement() {
        const container = document.getElementById('financialStatementView');
        if (!container) return;

        container.innerHTML = '<div style="text-align:center; padding:50px;"><div class="spinner"></div><p>Generating Monthly Financial Summary...</p></div>';

        const month = this.currentMonth;
        const year = this.currentYear;
        const monthName = new Date(year, month - 1).toLocaleString('default', { month: 'long' });

        try {
            // Aggregate month data (Summaries Only)
            const summary = await this.aggregateSummaryMonthData(month, year);
            const fixedCosts = this.getFixedCosts(month, year);
            const totalFixedBill = fixedCosts.reduce((sum, c) => sum + c.totalBill, 0);
            const totalFixedPaid = fixedCosts.reduce((sum, c) => sum + c.amountPaid, 0);

            // Calculation based on basis
            const isCash = this.viewBasis === 'cash';

            const cashSales = summary.cashCollected;
            const creditSales = summary.creditPending;
            const totalRevenue = isCash ? cashSales : summary.totalSales;

            const inventoryCost = isCash ? summary.inventoryPaid : summary.inventoryBills;
            const routineCost = summary.dailyExpenses;
            const monthlyLedgerCost = isCash ? totalFixedPaid : totalFixedBill;

            const totalExpenses = inventoryCost + routineCost + monthlyLedgerCost;
            const netProfit = totalRevenue - totalExpenses;

            let html = `
                <div class="financial-sheet" style="font-family: 'Inter', sans-serif; color: #1a202c; max-width: 800px; margin: 0 auto; padding: 20px;">
                    
                    <!-- Header -->
                    <div style="text-align: center; border-bottom: 2px solid #e2e8f0; padding-bottom: 20px; margin-bottom: 30px;">
                        <h2 style="margin: 0; font-weight: 800; color: #2d3748;">Monthly Financial Summary</h2>
                        <p style="margin: 5px 0 0 0; color: #718096; font-weight: 600; text-transform: uppercase; letter-spacing: 1px;">
                            ${monthName} ${year} | Basis: ${this.viewBasis.toUpperCase()}
                        </p>
                    </div>

                    <!-- Main Summary Table (Revenue to Profit) -->
                    <table style="width: 100%; border-collapse: collapse; background: white; border-radius: 12px; overflow: hidden; box-shadow: var(--shadow-sm); border: 1px solid #e2e8f0;">
                        <thead>
                            <tr style="background: #1a202c; color: white;">
                                <th style="text-align: left; padding: 15px; font-size: 0.9em; letter-spacing: 1px;">DESCRIPTION</th>
                                <th style="text-align: right; padding: 15px; font-size: 0.9em; letter-spacing: 1px;">AMOUNT (RS.)</th>
                            </tr>
                        </thead>
                        <tbody>
                            <!-- REVENUE SECTION -->
                            <tr style="background: #f8fafc;">
                                <td colspan="2" style="padding: 10px 15px; font-weight: 800; font-size: 0.75em; color: #4A90E2; border-bottom: 1px solid #e2e8f0;">I. REVENUE (MONTHLY SALES)</td>
                            </tr>
                            <tr>
                                <td style="padding: 12px 15px; border-bottom: 1px solid #edf2f7;">Total Cash Sales</td>
                                <td style="text-align: right; padding: 12px 15px; border-bottom: 1px solid #edf2f7;">Rs. ${cashSales.toLocaleString()}</td>
                            </tr>
                            <tr style="${isCash ? 'display:none;' : ''}">
                                <td style="padding: 12px 15px; border-bottom: 1px solid #edf2f7;">Total Credit Sales (Khata)</td>
                                <td style="text-align: right; padding: 12px 15px; border-bottom: 1px solid #edf2f7;">Rs. ${summary.creditPending.toLocaleString()}</td>
                            </tr>
                            <tr style="background: #ebf8ff; font-weight: 800; border-bottom: 2px solid #2b6cb0;">
                                <td style="padding: 15px;">TOTAL GROSS REVENUE (${isCash ? 'CASH BASIS' : 'TOTAL POSITION'})</td>
                                <td style="text-align: right; padding: 15px; color: #2b6cb0; font-size: 1.1em;">Rs. ${totalRevenue.toLocaleString()}</td>
                            </tr>

                            <!-- EXPENSES SECTION -->
                            <tr style="background: #f8fafc;">
                                <td colspan="2" style="padding: 20px 15px 10px 15px; font-weight: 800; font-size: 0.75em; color: #F44336; border-bottom: 1px solid #e2e8f0;">II. OPERATING EXPENSES</td>
                            </tr>
                            <tr>
                                <td style="padding: 12px 15px; border-bottom: 1px solid #edf2f7;">Routine Purchases (Inventory Bills)</td>
                                <td style="text-align: right; padding: 12px 15px; border-bottom: 1px solid #edf2f7;">Rs. ${inventoryCost.toLocaleString()}</td>
                            </tr>
                            <tr>
                                <td style="padding: 12px 15px; border-bottom: 1px solid #edf2f7;">Routine Expenses (Daily Running)</td>
                                <td style="text-align: right; padding: 12px 15px; border-bottom: 1px solid #edf2f7;">Rs. ${routineCost.toLocaleString()}</td>
                            </tr>
                            <tr>
                                <td style="padding: 12px 15px; border-bottom: 1px solid #edf2f7;">Monthly Fixed Ledger (Rent/Staff)</td>
                                <td style="text-align: right; padding: 12px 15px; border-bottom: 1px solid #edf2f7;">Rs. ${monthlyLedgerCost.toLocaleString()}</td>
                            </tr>
                            <tr style="background: #fff5f5; font-weight: 800; border-bottom: 2px solid #c53030;">
                                <td style="padding: 15px;">TOTAL MONTHLY EXPENSES</td>
                                <td style="text-align: right; padding: 15px; color: #c53030; font-size: 1.1em;">Rs. ${totalExpenses.toLocaleString()}</td>
                            </tr>

                            <!-- ADJUSTMENT / PROFIT SECTION -->
                            <tr style="background: ${netProfit >= 0 ? '#166534' : '#b91c1c'}; color: white; font-weight: 900; border-top: 3px solid #1a202c;">
                                <td style="padding: 20px; font-size: 1.25em;">NET ${netProfit >= 0 ? 'PROFIT' : 'LOSS'} (ADJUSTED)</td>
                                <td style="text-align: right; padding: 20px; font-size: 1.4em;">
                                    Rs. ${Math.abs(netProfit).toLocaleString()}
                                </td>
                            </tr>
                        </tbody>
                    </table>

                    <!-- Month-End Settlement Breakdown (Recoverables vs Payables) -->
                    <div style="background: #1a202c; border-radius: 12px; padding: 25px; color: white; margin-top: 30px; box-shadow: var(--shadow-lg);">
                        <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 20px;">
                            <h3 style="margin: 0; font-size: 1em; text-transform: uppercase; color: #fbbf24; letter-spacing: 1px;">Settlement Summary (Recoverables)</h3>
                        </div>

                        <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px;">
                            <div>
                                <div style="font-size: 0.7em; color: #38a169; font-weight: 800;">[+] UNPAID KHATA</div>
                                <div style="font-size: 1.4em; font-weight: 900; margin-top: 5px; color: #c6f6d5;">Rs. ${summary.creditPending.toLocaleString()}</div>
                            </div>
                            <div>
                                <div style="font-size: 0.7em; color: #e53e3e; font-weight: 800;">[-] REMAINING BILLS</div>
                                <div style="font-size: 1.4em; font-weight: 900; margin-top: 5px; color: #fed7d7;">Rs. ${(summary.inventoryBills - summary.inventoryPaid + (totalFixedBill - totalFixedPaid)).toLocaleString()}</div>
                            </div>
                            <div style="background: #2d3748; padding: 12px; border-radius: 8px; text-align: center;">
                                <div style="font-size: 0.7em; color: #fbbf24; font-weight: 800;">NET SETTLEMENT</div>
                                <div style="font-size: 1.4em; font-weight: 900; color: #f6e05e;">Rs. ${(summary.creditPending - (summary.inventoryBills - summary.inventoryPaid + (totalFixedBill - totalFixedPaid))).toLocaleString()}</div>
                            </div>
                        </div>
                    </div>

                    <div style="margin-top: 25px; border-top: 1px solid #e2e8f0; padding-top: 15px; font-size: 0.8em; color: #718096; text-align: center;">
                        <p>Certified Professional Statement | Generated by Dairy POS & ERP</p>
                    </div>
                </div>
            `;

            container.innerHTML = html;
        } catch (error) {
            console.error("Error generating simplified financial statement:", error);
            container.innerHTML = `<p style="padding:40px; color:red; text-align:center;">⚠️ Failed to load statement: ${error.message}</p>`;
        }
    },

    async aggregateSummaryMonthData(month, year) {
        let totalSales = 0;
        let cashCollected = 0;
        let creditPending = 0;
        let inventoryBills = 0;
        let inventoryPaid = 0;
        let dailyExpenses = 0;

        const daysInMonth = new Date(year, month, 0).getDate();

        for (let d = 1; d <= daysInMonth; d++) {
            const date = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

            // 1. Sales
            const sales = StorageManager.getSalesByDate(date) || [];
            sales.forEach(s => {
                totalSales += s.totalAmount;
                if (s.paymentType === 'cash') cashCollected += s.totalAmount;
                else creditPending += s.totalAmount;
            });

            // 2. Inventory Purchases
            const inventoryData = StorageManager.getData('dairy_inventory') || [];
            inventoryData.forEach(dayInv => {
                if (dayInv.date === date && dayInv.purchases) {
                    dayInv.purchases.forEach(p => {
                        const bill = p.totalCost || 0;
                        const payments = p.paymentHistory || [{ date: dayInv.date, amount: (p.paidAmt !== undefined ? p.paidAmt : bill) }];
                        inventoryBills += bill;
                        inventoryPaid += payments.reduce((sum, pay) => sum + pay.amount, 0);
                    });
                }
            });

            // 3. Routine Expenses
            const routine = ExpensesManager.getExpensesByDateRange(date, date) || [];
            dailyExpenses += routine.reduce((sum, e) => sum + e.amount, 0);
        }

        return {
            totalSales, cashCollected, creditPending,
            inventoryBills, inventoryPaid,
            dailyExpenses
        };
    },

    getFixedCosts(month, year) {
        if (typeof MonthlyExpensesManager !== 'undefined') {
            return MonthlyExpensesManager.getExpensesForMonth(parseInt(month), parseInt(year));
        }
        return [];
    },

    importFixedCosts() {
        const tabBtn = document.querySelector('.tab-btn[data-tab="monthlyExpenses"]');
        if (tabBtn) {
            tabBtn.click();
            showToast('Ready to record Monthly Fixed Costs (Rent/Salaries).', 'info');
        }
    },

    exportPDF() {
        showToast('Preparing professional financial export...', 'info');
        window.print();
    }
};

FinancialStatementManager.initialize();
