/**
 * Annual Report Manager
 * Aggregates monthly data for the entire year.
 */

const AnnualReportManager = {
    currentYear: new Date().getFullYear(),

    initialize() {
        const yearSelect = document.getElementById('annualReportYear');
        if (yearSelect) {
            yearSelect.value = this.currentYear;
            yearSelect.addEventListener('change', (e) => {
                this.currentYear = parseInt(e.target.value);
                this.renderAnnualReport();
            });
        }
    },

    async renderAnnualReport() {
        const year = this.currentYear;
        const body = document.getElementById('annualReportBody');
        const header = document.getElementById('annualReportHeader');
        const footer = document.getElementById('annualReportFooter');

        if (!body) return;

        body.innerHTML = '<tr><td colspan="14" style="padding:40px; text-align:center;">Calculating annual performance...</td></tr>';

        const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

        // Header
        let headerHtml = `<th style="padding: 15px; text-align: left; background: #f1f5f9; border-bottom: 2px solid #e2e8f0; position: sticky; left: 0; z-index: 10;">Financial KPI</th>`;
        months.forEach(m => {
            headerHtml += `<th style="padding: 10px; text-align: center; background: #f8fafc; border-bottom: 2px solid #e2e8f0;">${m}</th>`;
        });
        headerHtml += `<th style="padding: 15px; text-align: right; background: #f1f5f9; border-bottom: 2px solid #e2e8f0; font-weight: 800;">Total</th>`;
        header.innerHTML = `<tr>${headerHtml}</tr>`;

        // Data Aggregation
        const yearData = [];
        for (let m = 1; m <= 12; m++) {
            const data = await this.aggregateMonthData(year, m);
            yearData.push(data);
        }

        // KPIs to track
        const kpis = [
            { label: 'Net Sales (Revenue)', key: 'revenue', color: '#1e293b' },
            { label: 'Supplier Costs', key: 'costs', color: '#ef4444' },
            { label: 'Operating Expenses', key: 'expenses', color: '#f59e0b' },
            { label: 'Net Profit / Margin', key: 'profit', color: '#10b981', bold: true },
            { label: 'Actual Cash Inflow', key: 'cashIn', color: '#3b82f6' },
            { label: 'Actual Cash Outflow', key: 'cashOut', color: '#6366f1' },
            { label: 'Net Cash Flow', key: 'netCash', color: '#8b5cf6', bold: true }
        ];

        let bodyHtml = '';
        kpis.forEach(kpi => {
            let rowTotal = 0;
            let rowHtml = `<td style="padding: 15px; background: white; border-bottom: 1px solid #f1f5f9; position: sticky; left: 0; font-weight: 700; color: ${kpi.color};">${kpi.label}</td>`;

            yearData.forEach(m => {
                const val = m[kpi.key] || 0;
                rowTotal += val;
                rowHtml += `<td style="text-align: center; border-bottom: 1px solid #f1f5f9; font-size: 0.85rem; font-weight: ${kpi.bold ? '700' : '400'}; color: ${kpi.color};">${val === 0 ? '-' : val.toLocaleString()}</td>`;
            });

            rowHtml += `<td style="padding: 15px; text-align: right; background: #f8fafc; font-weight: 900; border-bottom: 1px solid #f1f5f9; color: ${kpi.color};">Rs. ${rowTotal.toLocaleString()}</td>`;
            bodyHtml += `<tr>${rowHtml}</tr>`;
        });

        body.innerHTML = bodyHtml;

        // Render Dashboard Cards
        this.renderDashboard(yearData);
    },

    async aggregateMonthData(year, month) {
        if (typeof MonthlySummaryManager === 'undefined') return { revenue: 0, costs: 0, expenses: 0, profit: 0, cashIn: 0, cashOut: 0, netCash: 0 };

        const daysInMonth = new Date(year, month, 0).getDate();
        let totalRev = 0, totalCosts = 0, totalExp = 0, totalProfit = 0;
        let totalCashIn = 0, totalCashOut = 0;

        for (let d = 1; d <= daysInMonth; d++) {
            const date = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
            const data = await MonthlySummaryManager.aggregateDayData(date);

            totalRev += (data.sales.gross || 0);
            totalCosts += (data.totals.bills || 0);
            totalExp += (data.totals.routine || 0) + (data.totals.monthlyExpenses || 0);
            totalProfit += (data.profit || 0);

            const netCashInDay = (data.sales.cash || 0) + (data.creditRecovery || 0);
            const netCashOutDay = (data.totals.paidTodaySuppliers || 0) + (data.totals.routine || 0) + (data.totals.monthlyExpenses || 0);

            totalCashIn += netCashInDay;
            totalCashOut += netCashOutDay;
        }

        return {
            revenue: totalRev,
            costs: totalCosts,
            expenses: totalExp,
            profit: totalProfit,
            cashIn: totalCashIn,
            cashOut: totalCashOut,
            netCash: totalCashIn - totalCashOut
        };
    },

    renderDashboard(yearData) {
        const dashboard = document.getElementById('annualDashboardCards');
        if (!dashboard) return;

        let totalProfit = 0;
        let totalRevenue = 0;
        let totalCashFlow = 0;

        yearData.forEach(m => {
            totalProfit += m.profit;
            totalRevenue += m.revenue;
            totalCashFlow += m.netCash;
        });

        dashboard.innerHTML = `
            <div class="summary-card" style="border-left: 6px solid #6366f1;">
                <label style="font-size: 0.65rem; color: #64748b; font-weight: 800; text-transform: uppercase;">Annual Revenue</label>
                <div style="font-size: 1.6rem; font-weight: 900; color: var(--premium-slate);">Rs. ${totalRevenue.toLocaleString()}</div>
            </div>
            <div class="summary-card" style="border-left: 6px solid #10b981;">
                <label style="font-size: 0.65rem; color: #64748b; font-weight: 800; text-transform: uppercase;">Annual Net Profit</label>
                <div style="font-size: 1.6rem; font-weight: 900; color: #10b981;">Rs. ${totalProfit.toLocaleString()}</div>
            </div>
            <div class="summary-card" style="border-left: 6px solid #8b5cf6;">
                <label style="font-size: 0.65rem; color: #64748b; font-weight: 800; text-transform: uppercase;">Annual Net Cash Flow</label>
                <div style="font-size: 1.6rem; font-weight: 900; color: #8b5cf6;">Rs. ${totalCashFlow.toLocaleString()}</div>
            </div>
        `;
    }
};
