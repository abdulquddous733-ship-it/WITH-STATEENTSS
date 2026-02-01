/**
 * Cash Book Manager
 * Handles Physical Cash & Bank Account recordings with Denomination Calculator.
 */

const CashBookManager = {
    currentAccount: 'physical', // 'physical' or 'bank'
    denominations: [
        { label: '5000 Notes', value: 5000, color: '#4338ca' },
        { label: '1000 Notes', value: 1000, color: '#1e40af' },
        { label: '500 Notes', value: 500, color: '#1d4ed8' },
        { label: '100 Notes', value: 100, color: '#1d4ed8' },
        { label: '50 Notes', value: 50, color: '#1d4ed8' },
        { label: '20 Notes', value: 20, color: '#1d4ed8' },
        { label: '10 Notes', value: 10, color: '#1d4ed8' },
        { label: '5 Coins', value: 5, color: '#475569' },
        { label: '2 Coins', value: 2, color: '#475569' },
        { label: '1 Coin', value: 1, color: '#475569' }
    ],

    initialize() {
        this.setupEventListeners();
        this.renderDenominationCalc();
    },

    setupEventListeners() {
        const sidebarItems = document.querySelectorAll('#cashBookTab .sidebar-item');
        sidebarItems.forEach(item => {
            item.addEventListener('click', () => {
                sidebarItems.forEach(i => i.classList.remove('active'));
                item.classList.add('active');
                this.currentAccount = item.dataset.account;
                this.renderCashBook();
            });
        });

        // Denomination inputs listener
        document.getElementById('denomInputs')?.addEventListener('input', (e) => {
            if (e.target.tagName === 'INPUT') {
                this.calculateDenominations();
            }
        });
    },

    renderDenominationCalc() {
        const container = document.getElementById('denomInputs');
        if (!container) return;

        const date = CalendarManager.currentDate;
        const savedData = StorageManager.getData(`denom_${date}`) || {};

        container.innerHTML = this.denominations.map(d => `
            <div style="display:flex; justify-content:space-between; align-items:center;">
                <span style="font-size:0.65rem; color:${d.color}; font-weight:700;">${d.label}:</span>
                <input type="number" data-val="${d.value}" value="${savedData[d.value] || ''}" 
                    style="width:50px; text-align:right; font-size:0.75rem; padding:2px 5px; border:1px solid #e2e8f0; border-radius:4px;" 
                    placeholder="0">
            </div>
        `).join('');

        this.calculateDenominations();
    },

    calculateDenominations() {
        const inputs = document.querySelectorAll('#denomInputs input');
        const date = CalendarManager.currentDate;
        let grandTotal = 0;
        const saveData = {};

        inputs.forEach(input => {
            const count = parseInt(input.value) || 0;
            const value = parseInt(input.dataset.val);
            grandTotal += (count * value);
            saveData[value] = input.value;
        });

        const totalEl = document.getElementById('calcGrandTotal');
        if (totalEl) totalEl.textContent = `Rs. ${grandTotal.toLocaleString()}`;

        StorageManager.saveData(`denom_${date}`, saveData);
    },

    renderCashBook() {
        const account = this.currentAccount;
        const date = CalendarManager.currentDate;

        // Update Title
        const titleEl = document.getElementById('cashBookAccountTitle');
        if (titleEl) titleEl.textContent = account === 'physical' ? '📖 Physical Cash Book' : '🏦 Bank Account Ledger';

        const entries = this.getEntries(account, date);
        const bf = this.getBroughtForward(account, date);

        let inflow = 0;
        let outflow = 0;
        let currentBalance = bf;

        const body = document.getElementById('cashBookEntriesBody');
        if (!body) return;

        // B/F Row
        let html = `
            <tr style="background:#f1f5f9; font-weight:700;">
                <td style="padding:12px 15px;">-</td>
                <td style="padding:12px 15px;">Brought Forward (Opening)</td>
                <td style="padding:12px 15px;">INITIAL</td>
                <td style="padding:12px 15px; text-align:right;">-</td>
                <td style="padding:12px 15px; text-align:right;">-</td>
                <td style="padding:12px 15px; text-align:right;">Rs. ${bf.toLocaleString()}</td>
            </tr>
        `;

        entries.forEach(e => {
            if (e.type === 'inflow') {
                inflow += e.amount;
                currentBalance += e.amount;
            } else {
                outflow += e.amount;
                currentBalance -= e.amount;
            }

            html += `
                <tr>
                    <td style="padding:12px 15px; color:#64748b; font-size:0.8rem;">${e.time || '00:00'}</td>
                    <td style="padding:12px 15px; font-weight:600;">${e.description}</td>
                    <td style="padding:12px 15px;"><span class="badge" style="background:#eef2ff; color:#4338ca;">${e.category || 'General'}</span></td>
                    <td style="padding:12px 15px; text-align:right; color:#10b981; font-weight:700;">${e.type === 'inflow' ? 'Rs. ' + e.amount.toLocaleString() : '-'}</td>
                    <td style="padding:12px 15px; text-align:right; color:#ef4444; font-weight:700;">${e.type === 'outflow' ? 'Rs. ' + e.amount.toLocaleString() : '-'}</td>
                    <td style="padding:12px 15px; text-align:right; font-weight:800;">Rs. ${currentBalance.toLocaleString()}</td>
                </tr>
            `;
        });

        body.innerHTML = html || '<tr><td colspan="6" style="padding:40px; text-align:center; color:#64748b;">No entries for this date.</td></tr>';

        // Update Stats
        document.getElementById('cbOpeningBalance').textContent = `Rs. ${bf.toLocaleString()}`;
        document.getElementById('cbTodayInflow').textContent = `Rs. ${inflow.toLocaleString()}`;
        document.getElementById('cbTodayOutflow').textContent = `Rs. ${outflow.toLocaleString()}`;
        document.getElementById('cbClosingBalance').textContent = `Rs. ${currentBalance.toLocaleString()}`;

        // Render labels/inputs for Denomination again if date changed
        this.renderDenominationCalc();
    },

    getEntries(account, date) {
        const all = StorageManager.getData('dairy_cashbook_entries') || [];
        // Auto-populate from Sales/Expenses if needed? Or keep it purely manual with specific links?
        // User said "where I can enter any amount", so manual primary.
        return all.filter(e => e.date === date && e.account === account);
    },

    getBroughtForward(account, date) {
        const key = `bf_${account}_${date}`;
        let bf = parseFloat(StorageManager.getData(key));

        if (isNaN(bf)) {
            // Try to get closing of previous day
            const prevDate = new Date(date);
            prevDate.setDate(prevDate.getDate() - 1);
            const prevIso = prevDate.toISOString().split('T')[0];

            // This would require a recursive or summarized look. For now, manual or 0.
            return 0;
        }
        return bf;
    },

    showAddEntryModal() {
        const type = prompt("Enter type (IN for inflow, OUT for outflow):", "IN")?.toUpperCase();
        if (!type || (type !== 'IN' && type !== 'OUT')) return;

        const amount = parseFloat(prompt("Enter Amount (Rs.):"));
        if (isNaN(amount) || amount <= 0) return;

        const desc = prompt("Enter Description:");
        const cat = prompt("Enter Category (e.g. Sales, Bank Transfer, Personal):", "General");

        const entry = {
            id: StorageManager.generateId('CB'),
            date: CalendarManager.currentDate,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            account: this.currentAccount,
            type: type === 'IN' ? 'inflow' : 'outflow',
            amount: amount,
            description: desc || 'Manual Entry',
            category: cat || 'General'
        };

        const all = StorageManager.getData('dairy_cashbook_entries') || [];
        all.push(entry);
        StorageManager.saveData('dairy_cashbook_entries', all);

        showToast("Entry Added", "success");
        this.renderCashBook();
    }
};
