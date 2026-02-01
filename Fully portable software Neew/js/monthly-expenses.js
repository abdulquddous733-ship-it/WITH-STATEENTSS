// ===== Monthly Expenses (Fixed Costs) Module =====

const MonthlyExpensesManager = {
    currentMonth: new Date().getMonth() + 1,
    currentYear: new Date().getFullYear(),

    initialize() {
        this.setupEventListeners();
        this.populateSelects();
        this.loadMonthlyLedger();
    },

    setupEventListeners() {
        document.getElementById('monthlyExpMonthSelect')?.addEventListener('change', (e) => {
            this.currentMonth = parseInt(e.target.value);
            this.loadMonthlyLedger();
        });

        document.getElementById('monthlyExpYearSelect')?.addEventListener('change', (e) => {
            this.currentYear = parseInt(e.target.value);
            this.loadMonthlyLedger();
        });

        document.getElementById('addMonthlyExpenseForm')?.addEventListener('submit', (e) => {
            e.preventDefault();
            this.saveExpense();
        });

        // Tab integration
        document.addEventListener('data-synced', (e) => {
            if (e.detail.key === 'monthly_expenses') this.loadMonthlyLedger();
        });
    },

    populateSelects() {
        const monthSelect = document.getElementById('monthlyExpMonthSelect');
        const yearSelect = document.getElementById('monthlyExpYearSelect');
        if (!monthSelect || !yearSelect) return;

        const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
        months.forEach((m, i) => {
            const opt = document.createElement('option');
            opt.value = i + 1;
            opt.textContent = m;
            if (i + 1 === this.currentMonth) opt.selected = true;
            monthSelect.appendChild(opt);
        });

        for (let y = 2024; y <= this.currentYear + 1; y++) {
            const opt = document.createElement('option');
            opt.value = y;
            opt.textContent = y;
            if (y === this.currentYear) opt.selected = true;
            yearSelect.appendChild(opt);
        }
    },

    saveExpense() {
        const category = document.getElementById('mthExpenseCategory').value;
        const description = document.getElementById('mthExpenseDescription').value;
        const total = parseFloat(document.getElementById('mthExpenseTotal').value) || 0;
        const paid = document.getElementById('mthExpensePaid').value === "" ? total : (parseFloat(document.getElementById('mthExpensePaid').value) || 0);

        const expense = {
            id: 'mth-' + Date.now(),
            month: this.currentMonth,
            year: this.currentYear,
            category,
            description,
            totalBill: total,
            amountPaid: paid,
            balance: total - paid,
            dateAdded: StorageManager.formatDate()
        };

        const allExpenses = StorageManager.getData('dairy_monthly_expenses') || [];
        allExpenses.push(expense);
        StorageManager.saveData('dairy_monthly_expenses', allExpenses);

        document.getElementById('addMonthlyExpenseForm').reset();
        showToast('Monthly expense added to ledger', 'success');
        this.loadMonthlyLedger();
    },

    loadMonthlyLedger() {
        const listBody = document.getElementById('monthlyExpListBody');
        const summaryBadge = document.getElementById('mthExpSummaryBadge');
        if (!listBody) return;

        const allExpenses = StorageManager.getData('dairy_monthly_expenses') || [];
        const filtered = allExpenses.filter(e => e.month === this.currentMonth && e.year === this.currentYear);

        let totalMonth = 0;
        let html = '';

        filtered.forEach(e => {
            totalMonth += e.totalBill;
            html += `
                <tr>
                    <td>${e.dateAdded}</td>
                    <td><span class="badge">${e.category}</span></td>
                    <td>${e.description}</td>
                    <td style="font-weight:bold;">Rs. ${e.totalBill.toLocaleString()}</td>
                    <td style="color:#2f855a;">Rs. ${e.amountPaid.toLocaleString()}</td>
                    <td style="color:${e.balance > 0 ? '#c53030' : '#718096'}; font-weight:bold;">Rs. ${e.balance.toLocaleString()}</td>
                    <td>
                        <button class="btn-danger btn-sm" onclick="MonthlyExpensesManager.deleteExpense('${e.id}')">Delete</button>
                    </td>
                </tr>
            `;
        });

        if (filtered.length === 0) {
            html = '<tr><td colspan="7" class="placeholder-text">No ledger entries for this month</td></tr>';
        }

        listBody.innerHTML = html;
        if (summaryBadge) summaryBadge.textContent = `Total Monthly Cost: Rs. ${totalMonth.toLocaleString()}`;
    },

    deleteExpense(id) {
        if (!confirm('Remove this expense from the monthly ledger?')) return;

        let allExpenses = StorageManager.getData('dairy_monthly_expenses') || [];
        allExpenses = allExpenses.filter(e => e.id !== id);
        StorageManager.saveData('dairy_monthly_expenses', allExpenses);
        showToast('Ledger entry removed', 'warning');
        this.loadMonthlyLedger();
    },

    getExpensesForMonth(month, year) {
        const all = StorageManager.getData('dairy_monthly_expenses') || [];
        return all.filter(e => e.month === month && e.year === year);
    }
};
