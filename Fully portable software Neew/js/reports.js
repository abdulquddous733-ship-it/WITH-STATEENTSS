// ===== Reports & Analytics Module (Unified Excel Duality) =====

const ReportsManager = {
    initialize() {
        this.setupEventListeners();
        this.loadDailySummary();
    },

    loadDailySummary() {
        const currentDate = CalendarManager.currentDate;
        const start = document.getElementById('reportStartDate');
        const end = document.getElementById('reportEndDate');
        if (start && !start.value) start.value = currentDate;
        if (end && !end.value) end.value = currentDate;

        this.generateReport(start.value, end.value);
    },

    generateReport(startDate, endDate) {
        const sales = StorageManager.getSalesByDateRange(startDate, endDate);
        this.renderUnifiedExcelSummary(startDate, sales);
        this.renderDetailedPerformanceSheet(startDate);
    },

    async renderUnifiedExcelSummary(date, sales) {
        const container = document.getElementById('unifiedReportContainer');
        if (!container || typeof BusinessLogicManager === 'undefined') return;

        // --- 📊 UNIFIED DATA FETCH (The Duality Engine) ---
        const stats = BusinessLogicManager.getDailyDuality(date);
        const rev = BusinessLogicManager.getRevenueMetrics(date);
        const inv = BusinessLogicManager.getInventoryFinancials(date);
        const exp = BusinessLogicManager.getOperatingExpenses(date);

        // --- 📄 RENDER EXCEL TABLE ---
        container.innerHTML = `
            <table class="excel-report-table" style="width:100%; border-collapse: collapse; font-family:'Segoe UI', Tahoma, sans-serif;">
                <thead>
                    <tr style="background: #f8fafc; border-bottom: 2px solid #e2e8f0;">
                        <th style="padding:15px; text-align:left; width:40%;">Performance Metric</th>
                        <th style="padding:15px; text-align:right; width:30%; background:#f1f5f9; color:#1e293b;">Total Position (Accrual)</th>
                        <th style="padding:15px; text-align:right; width:30%; background:#eff6ff; color:#1e40af;">Cash Basis (Liquidity)</th>
                    </tr>
                </thead>
                <tbody>
                    <!-- REVENUE SECTION -->
                    <tr>
                        <td style="padding:12px 15px; color:#64748b;">Cash Sales</td>
                        <td style="padding:12px 15px; text-align:right; font-weight:500;">${rev.cashSales.toLocaleString()}</td>
                        <td style="padding:12px 15px; text-align:right; font-weight:500;">${rev.cashSales.toLocaleString()}</td>
                    </tr>
                    <tr>
                        <td style="padding:12px 15px; color:#64748b;">Credit Sales</td>
                        <td style="padding:12px 15px; text-align:right; font-weight:500;">${rev.creditSales.toLocaleString()}</td>
                        <td style="padding:12px 15px; text-align:right; color:#cbd5e0;">-</td>
                    </tr>
                    <tr style="background:#dae4ff; font-weight:800; color:#1e3a8a;">
                        <td style="padding:15px; border-top:1px solid #c3dafe;">TOTAL GROSS REVENUE</td>
                        <td style="padding:15px; text-align:right; border-top:1px solid #c3dafe;">${stats.accrual.revenue.toLocaleString()}</td>
                        <td style="padding:15px; text-align:right; border-top:1px solid #c3dafe;">${stats.cash.revenue.toLocaleString()}</td>
                    </tr>

                    <!-- EXPENSES HEADER -->
                    <tr>
                        <td colspan="3" style="padding:20px 15px 10px 15px; font-weight:900; color:#dc2626; font-size:0.75em; letter-spacing:1px;">!! OPERATING EXPENSES</td>
                    </tr>

                    <!-- EXPENSES BODY -->
                    <tr class="clickable-row" onclick="switchTab('expenses')" title="Jump to Payments Ledger" style="cursor:pointer;">
                        <td style="padding:12px 15px; color:#64748b;">Inventory Bills (Milk/Stock)</td>
                        <td style="padding:12px 15px; text-align:right;">${inv.accrualBills.toLocaleString()}</td>
                        <td style="padding:12px 15px; text-align:right;">${inv.cashPayments.toLocaleString()}</td>
                    </tr>
                    <tr class="clickable-row" onclick="switchTab('expenses')" title="Jump to Routine Expenses" style="cursor:pointer;">
                        <td style="padding:12px 15px; color:#64748b;">Routine Expenses (Daily Running)</td>
                        <td style="padding:12px 15px; text-align:right;">${exp.routineTotal.toLocaleString()}</td>
                        <td style="padding:12px 15px; text-align:right;">${exp.routineTotal.toLocaleString()}</td>
                    </tr>
                    <tr class="clickable-row" onclick="switchTab('monthlyExpenses')" title="Jump to Monthly Fixed Costs" style="cursor:pointer;">
                        <td style="padding:12px 15px; color:#64748b;">Monthly Fixed Ledger (Rent/Staff)</td>
                        <td style="padding:12px 15px; text-align:right;">${exp.fixedAccrual.toLocaleString()}</td>
                        <td style="padding:12px 15px; text-align:right;">${exp.fixedCash.toLocaleString()}</td>
                    </tr>
                    
                    <tr style="background:#fee2e2; font-weight:800; color:#991b1b;">
                        <td style="padding:15px; border-top:1px solid #fecaca;">TOTAL EXPENSES</td>
                        <td style="padding:15px; text-align:right; border-top:1px solid #fecaca;">${stats.accrual.expenses.toLocaleString()}</td>
                        <td style="padding:15px; text-align:right; border-top:1px solid #fecaca;">${stats.cash.expenses.toLocaleString()}</td>
                    </tr>

                    <!-- FINAL ADJUSTED ROW -->
                    <tr style="background:#7f1d1d; color:white; font-weight:900;">
                        <td style="padding:18px 15px; font-size:1.1em; border-radius:0 0 0 8px;">(ADJUSTED) POSITION</td>
                        <td style="padding:18px 15px; text-align:right; font-size:1.1em;">Rs. ${stats.accrual.net.toLocaleString()}</td>
                        <td style="padding:18px 15px; text-align:right; font-size:1.1em; border-radius:0 0 8px 0;">Rs. ${stats.cash.net.toLocaleString()}</td>
                    </tr>
                </tbody>
            </table>
        `;

        // Update Global Metrics
        const metricInv = document.getElementById('metricRemainingInv');
        const metricPay = document.getElementById('metricTodayPayables');
        if (metricInv) metricInv.textContent = this.calculateRemainingInventoryValue(date).toLocaleString();
        if (metricPay) metricPay.textContent = inv.accrualBills.toLocaleString();
    },

    renderDetailedPerformanceSheet(date) {
        const container = document.getElementById('detailedSalesSummary');
        if (!container) return;
        const inventory = StorageManager.getInventoryByDate(date);
        const products = StorageManager.getProducts();
        if (!inventory) { container.innerHTML = '<p class="placeholder-text">No inventory data.</p>'; return; }

        let html = `
            <h3 style="margin: 30px 0 15px 0; color: #475569; font-size: 1.1em; border-left: 4px solid #3b82f6; padding-left: 12px;">Product-wise Audit Details</h3>
            <table class="report-table excel-style-grid">
                <thead>
                    <tr>
                        <th>Product</th><th>Stock In</th><th>Sold</th><th>Margin</th><th>Profit</th><th>Closing</th>
                    </tr>
                </thead>
                <tbody>`;
        products.forEach(p => {
            const closing = (inventory.closingStock && inventory.closingStock[p.id]) || 0;
            const soldNum = (inventory.salesCount && inventory.salesCount[p.id]) || 0;
            const purchQty = (inventory.purchases || []).filter(item => item.product === p.id || item.productName === p.name).reduce((sum, item) => sum + (item.quantity || item.quantityKG || 0), 0);
            const margin = p.sellingPrice - p.costPrice;
            const estProfit = soldNum * margin;

            html += `
                <tr>
                    <td style="font-weight:700;">${p.name}</td>
                    <td style="text-align:center;">${purchQty.toFixed(1)}</td>
                    <td style="text-align:center; font-weight:800;">${soldNum.toFixed(1)}</td>
                    <td style="text-align:center;">${margin.toFixed(0)}</td>
                    <td style="text-align:right; font-weight:700; color:#2f855a;">${estProfit.toLocaleString()}</td>
                    <td style="text-align:center;"><span class="badge ${closing <= 5 ? 'danger' : ''}">${closing.toFixed(1)}</span></td>
                </tr>`;
        });
        html += '</tbody></table>';
        container.innerHTML = html;
    },

    setupEventListeners() {
        document.getElementById('generateReportBtn')?.addEventListener('click', () => {
            const s = document.getElementById('reportStartDate')?.value;
            const e = document.getElementById('reportEndDate')?.value;
            if (s && e) this.generateReport(s, e);
        });
        document.addEventListener('data-synced', (e) => {
            const activeTab = document.querySelector('.tab-btn.active')?.dataset.tab;
            if (activeTab === 'reports' || ['inventory', 'sales', 'expenses'].includes(e.detail.key)) {
                this.loadDailySummary();
            }
        });
    },

    calculateRemainingInventoryValue(date) {
        const inventory = StorageManager.getInventoryByDate(date);
        if (!inventory || !inventory.closingStock) return 0;
        const products = StorageManager.getProducts();
        let total = 0;
        Object.keys(inventory.closingStock).forEach(pId => {
            const product = products.find(p => p.id === pId);
            if (product) total += (inventory.closingStock[pId] || 0) * (product.costPrice || 0);
        });
        return total;
    }
};

// End of Reports module
// (Initialization handled by app.js)
