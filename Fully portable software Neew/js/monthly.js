const MonthlySummaryManager = {
    currentMonth: new Date().getMonth() + 1,
    currentYear: new Date().getFullYear(),
    viewBasis: 'total', // 'total', 'cash', 'monthlyExpenses', 'summary'
    viewMode: 'compact',

    initialize() {
        this.setupEventListeners();
        this.populateSelects();
        this.renderMonthlySummary();
    },

    setupEventListeners() {
        document.getElementById('monthlySummaryMonth')?.addEventListener('change', (e) => {
            this.currentMonth = parseInt(e.target.value);
            this.renderMonthlySummary();
        });

        document.getElementById('monthlySummaryYear')?.addEventListener('change', (e) => {
            this.currentYear = parseInt(e.target.value);
            this.renderMonthlySummary();
        });

        const basisItems = document.querySelectorAll('#monthlyBasisControls .sidebar-item');
        basisItems.forEach(item => {
            item.addEventListener('click', () => {
                basisItems.forEach(i => i.classList.remove('active'));
                item.classList.add('active');
                this.viewBasis = item.dataset.basis;
                this.renderMonthlySummary();
            });
        });

        document.getElementById('monthlyViewMode')?.addEventListener('change', (e) => {
            this.viewMode = e.target.value;
            this.renderMonthlySummary();
        });

        document.getElementById('downloadMonthlyPDF')?.addEventListener('click', () => {
            this.exportToPDF();
        });
    },

    populateSelects() {
        const monthSelect = document.getElementById('monthlySummaryMonth');
        const yearSelect = document.getElementById('monthlySummaryYear');
        if (!monthSelect || !yearSelect) return;

        const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
        monthSelect.innerHTML = months.map((m, i) => `<option value="${i + 1}" ${i + 1 === this.currentMonth ? 'selected' : ''}>${m}</option>`).join('');

        yearSelect.innerHTML = '';
        for (let y = 2024; y <= new Date().getFullYear() + 1; y++) {
            yearSelect.innerHTML += `<option value="${y}" ${y === this.currentYear ? 'selected' : ''}>${y}</option>`;
        }
    },

    async renderMonthlySummary() {
        const year = this.currentYear;
        const month = this.currentMonth;
        const daysInMonth = new Date(year, month, 0).getDate();

        const header = document.getElementById('monthlySummaryHeader');
        const body = document.getElementById('monthlySummaryBody');
        const footer = document.getElementById('monthlySummaryFooter');
        if (!header || !body) return;

        body.innerHTML = '<tr><td colspan="32" style="padding:40px; text-align:center;">Calculating full monthly breakdown...</td></tr>';

        try {
            const fullMonthData = [];
            let allExpCategories = new Set();

            for (let d = 1; d <= daysInMonth; d++) {
                const date = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
                const data = await this.aggregateDayData(date);
                fullMonthData.push(data);

                // Track all expense categories found in this month
                data.monthlyExpenses.forEach(me => allExpCategories.add(me.category || 'General'));
            }

            this.renderDashboard(fullMonthData);

            // 1. Render Header
            let headerHtml = `<th style="padding: 12px; background: #f1f5f9; position: sticky; left: 0; z-index: 35; border-right: 1px solid #e2e8f0;">Description</th>`;
            if (this.viewMode === 'horizontal') {
                for (let d = 1; d <= daysInMonth; d++) {
                    headerHtml += `<th style="min-width: 50px; text-align: center; background:#f8fafc; border: 1px solid #e2e8f0; font-size: 0.7em; padding: 5px;">${d}</th>`;
                }
            }
            headerHtml += `<th style="min-width: 120px; text-align: right; background: #f1f5f9; font-weight: 800; border-left: 1px solid #e2e8f0;">Total (Rs.)</th>`;
            header.innerHTML = headerHtml;

            // 2. Determine Rows Based on Basis
            let rows = [];
            if (this.viewBasis === 'total') {
                rows = [
                    { label: 'Net Cash Sales', valPath: 'sales.netCash' },
                    { label: 'Credit Sales', valPath: 'sales.credit' },
                    { label: 'TOTAL NET REVENUE', valPath: 'sales.netGross', bold: true, color: '#1e293b' },
                    { label: 'Supplier Bills (Accrual)', valPath: 'totals.bills' },
                    { label: 'Routine Expenses', valPath: 'totals.routine' },
                    { label: 'Fixed Monthly Costs', valPath: 'totals.monthlyExpenses' },
                    { label: 'Net Inventory Growth', valPath: 'stockChange' },
                    { label: 'NET BUSINESS MARGIN', valPath: 'profit', bold: true, highlight: true }
                ];
            } else if (this.viewBasis === 'cash') {
                rows = [
                    { label: 'Net Collected Cash', valPath: 'sales.netCash' },
                    { label: 'Credit Recovery', valPath: 'creditRecovery' },
                    { label: 'Payments to Suppliers', valPath: 'totals.paidTodaySuppliers' },
                    { label: 'Routine Exp (Cash)', valPath: 'totals.routine' },
                    { label: 'Fixed Costs Paid', valPath: 'totals.monthlyExpenses' },
                    { label: 'NET CASH FLOW', valPath: 'cashFlow', bold: true, highlight: true }
                ];
            } else if (this.viewBasis === 'monthlyExpenses') {
                Array.from(allExpCategories).sort().forEach(cat => {
                    rows.push({
                        label: cat.charAt(0).toUpperCase() + cat.slice(1),
                        type: 'category',
                        cat: cat
                    });
                });
                if (rows.length === 0) rows.push({ label: 'No Expenses Recorded', valPath: 'none' });
            } else if (this.viewBasis === 'summary') {
                rows = [
                    { label: 'Total Sales Revenue (Net)', valPath: 'sales.netGross', bold: true },
                    { label: 'Total Spend (Bills + Exp)', valPath: 'totals.combinedSpend' },
                    { label: 'Average Daily Profit', valPath: 'profit', isAvg: true },
                    { label: 'Consolidated Net Profit', valPath: 'profit', bold: true, highlight: true },
                    { label: 'Total Cash Inflow', valPath: 'cashInflow' },
                    { label: 'Actual Cash Surplus', valPath: 'cashFlow', bold: true, color: '#2563eb' }
                ];
            }

            // 3. Build Body HTML
            let bodyHtml = '';
            rows.forEach(row => {
                let rowHtml = `<td style="padding: 12px; background: white; border-bottom: 1px solid #f1f5f9; position: sticky; left: 0; z-index: 20; border-right: 1px solid #e2e8f0; font-weight: ${row.bold ? '800' : '500'}; color: ${row.color || 'inherit'};">${row.label}</td>`;
                let monthTotal = 0;

                fullMonthData.forEach((day, idx) => {
                    let val = 0;
                    if (row.type === 'category') {
                        val = (day.monthlyExpenses || [])
                            .filter(me => (me.category || 'General').toLowerCase() === row.cat.toLowerCase())
                            .reduce((sum, me) => sum + (me.amount || 0), 0);
                    } else {
                        val = this.getValueByPath(day, row.valPath);
                    }

                    monthTotal += val;

                    if (this.viewMode === 'horizontal') {
                        const display = val === 0 ? '-' : val.toLocaleString();
                        let style = `text-align: center; border: 1px solid #f1f5f9; font-size: 0.8em;`;
                        if (row.highlight) style += ` background: ${val >= 0 ? '#f0fdf4' : '#fef2f2'}; color: ${val >= 0 ? '#166534' : '#b91c1c'}; font-weight:700;`;
                        rowHtml += `<td style="${style}" onclick="MonthlySummaryManager.drillDownToDay('${year}-${String(month).padStart(2, '0')}-${String(idx + 1).padStart(2, '0')}')" title="Click to view full day report">${display}</td>`;
                    }
                });

                if (row.isAvg) monthTotal = monthTotal / daysInMonth;

                rowHtml += `<td style="padding: 12px; text-align: right; background: #f8fafc; font-weight: 900; border-bottom: 1px solid #f1f5f9; border-left: 1px solid #e2e8f0; color: ${row.color || 'inherit'};">Rs. ${monthTotal.toLocaleString()}</td>`;
                bodyHtml += `<tr>${rowHtml}</tr>`;
            });

            body.innerHTML = bodyHtml;

        } catch (error) {
            console.error("Monthly Summary Error:", error);
            body.innerHTML = `<tr><td colspan="32" style="padding:40px; color:red;">⚠️ Error: ${error.message}</td></tr>`;
        }
    },

    renderDashboard(fullMonthData) {
        const dashboard = document.getElementById('monthlyDashboardCards');
        if (!dashboard) return;

        let totalRevenue = 0, totalProfit = 0, totalCash = 0;
        fullMonthData.forEach(day => {
            totalRevenue += day.sales.netGross;
            totalProfit += day.profit;
            totalCash += day.cashFlow;
        });

        dashboard.innerHTML = `
            <div class="summary-card" style="border-left:6px solid #6366f1;">
                <label style="font-size:0.65rem; font-weight:800; text-transform:uppercase; color:#64748b;">Month Revenue</label>
                <div style="font-size:1.6rem; font-weight:900;">Rs. ${totalRevenue.toLocaleString()}</div>
            </div>
            <div class="summary-card" style="border-left:6px solid #10b981;">
                <label style="font-size:0.65rem; font-weight:800; text-transform:uppercase; color:#64748b;">Month Net Profit</label>
                <div style="font-size:1.6rem; font-weight:900; color:#10b981;">Rs. ${totalProfit.toLocaleString()}</div>
            </div>
            <div class="summary-card" style="border-left:6px solid #8b5cf6;">
                <label style="font-size:0.65rem; font-weight:800; text-transform:uppercase; color:#64748b;">Month Cash Flow</label>
                <div style="font-size:1.6rem; font-weight:900;">Rs. ${totalCash.toLocaleString()}</div>
            </div>
        `;
    },

    async aggregateDayData(date) {
        if (typeof DailyStatementManager === 'undefined') return {};
        const data = await DailyStatementManager.aggregateStatementData(date);

        const disc = data.sales.discount || 0;
        const tax = data.sales.tax || 0;
        data.sales.netCash = (data.sales.cash || 0) - disc + tax;
        data.sales.netGross = ((data.sales.cash || 0) + (data.sales.credit || 0)) - disc + tax;

        data.totals.monthlyExpenses = (data.monthlyExpenses || []).reduce((sum, e) => sum + (e.amount || 0), 0);
        data.stockChange = (data.stockWorth.closing || 0) - (data.stockWorth.opening || 0);

        data.totals.combinedSpend = (data.totals.bills || 0) + (data.totals.routine || 0) + data.totals.monthlyExpenses;
        data.profit = (data.sales.netGross + data.stockChange) - data.totals.combinedSpend;

        data.cashInflow = data.sales.netCash + (data.creditRecovery || 0);
        data.cashFlow = data.cashInflow - ((data.totals.paidTodaySuppliers || 0) + (data.totals.routine || 0) + data.totals.monthlyExpenses);

        return data;
    },

    getValueByPath(obj, path) {
        if (path === 'none') return 0;
        return path.split('.').reduce((acc, part) => acc && acc[part], obj) || 0;
    },

    drillDownToDay(date) {
        if (typeof DailyStatementManager !== 'undefined') {
            const input = document.getElementById('statementFilterDate');
            if (input) {
                input.value = date;
                DailyStatementManager.currentDate = date;
                DailyStatementManager.renderDailyStatement();
            }
        }
        document.querySelector('.tab-btn[data-tab="financialStatement"]')?.click();
    },

    exportToPDF() { window.print(); }
};

MonthlySummaryManager.initialize();
