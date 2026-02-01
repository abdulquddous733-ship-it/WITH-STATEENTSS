const InvoiceManager = {
    initialized: false,

    initialize() {
        if (this.initialized) return;

        // Setup Date Filters (Current Month/Year)
        this.setupFilters();

        // Event Listeners
        const searchInput = document.getElementById('invoiceSearch');
        if (searchInput) {
            searchInput.addEventListener('input', () => this.renderModule());
        }

        const monthFilter = document.getElementById('invoiceFilterMonth');
        if (monthFilter) {
            monthFilter.addEventListener('change', () => this.renderModule());
        }

        const yearFilter = document.getElementById('invoiceFilterYear');
        if (yearFilter) {
            yearFilter.addEventListener('change', () => this.renderModule());
        }

        // Sync Listener
        document.addEventListener('data-synced', () => {
            const tab = document.getElementById('invoicesTab');
            if (tab && tab.classList.contains('active')) {
                this.renderModule();
            }
        });

        this.initialized = true;
        this.renderModule();
    },

    setupFilters() {
        const monthSelect = document.getElementById('invoiceFilterMonth');
        const yearSelect = document.getElementById('invoiceFilterYear');

        if (!monthSelect || !yearSelect) return;

        const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
        monthSelect.innerHTML = months.map((m, i) => `<option value="${i}">${m}</option>`).join('');

        const currentYear = new Date().getFullYear();
        let years = [];
        for (let i = currentYear - 2; i <= currentYear + 1; i++) {
            years.push(i);
        }
        yearSelect.innerHTML = years.map(y => `<option value="${y}">${y}</option>`).join('');

        // Set current month/year
        monthSelect.value = new Date().getMonth();
        yearSelect.value = new Date().getFullYear();
    },

    renderModule() {
        const searchEl = document.getElementById('invoiceSearch');
        const monthEl = document.getElementById('invoiceFilterMonth');
        const yearEl = document.getElementById('invoiceFilterYear');

        if (!searchEl || !monthEl || !yearEl) return;

        const search = searchEl.value.toLowerCase();
        const month = parseInt(monthEl.value);
        const year = parseInt(yearEl.value);

        const allSales = StorageManager.getData('dairy_sales') || [];

        // Filter Logic
        const filtered = allSales.filter(sale => {
            const saleDate = new Date(sale.date);
            const matchesDate = saleDate.getMonth() === month && saleDate.getFullYear() === year;

            // Search by Receipt Number or Customer ID (POS doesn't store Name directly in Sale usually)
            const matchesSearch = !search ||
                sale.receiptNumber.toLowerCase().includes(search) ||
                (sale.customerId && sale.customerId.toLowerCase().includes(search));

            return matchesDate && matchesSearch;
        }).sort((a, b) => new Date(b.date + ' ' + b.time) - new Date(a.date + ' ' + a.time));

        // Update Stats
        this.updateStats(filtered);

        // Render Table
        const tbody = document.getElementById('invoiceListBody');
        if (!tbody) return;

        if (filtered.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; padding: 40px; color: #94a3b8;">No transactions found for this period.</td></tr>';
            return;
        }

        tbody.innerHTML = filtered.map(sale => {
            const total = sale.totalAmount || 0;
            const status = (sale.unpaidAmount > 0) ? 'PARTIAL' : 'PAID';
            const customer = sale.customerId ? StorageManager.getCustomerById(sale.customerId) : null;
            const customerName = customer ? customer.name : '<span style="color:#cbd5e1">Walk-in</span>';

            return `
                <tr>
                    <td>
                        <div style="font-weight: 700; color: #1e293b;">${sale.receiptNumber}</div>
                        <div style="font-size: 0.75rem; color: #64748b;">${sale.time} | ${sale.date}</div>
                    </td>
                    <td>${customerName}</td>
                    <td>${sale.items ? sale.items.length : 0} Items</td>
                    <td style="font-weight: 800; color: #2f855a;">Rs. ${total.toLocaleString()}</td>
                    <td><span class="badge ${status === 'PAID' ? 'badge-success' : 'badge-warning'}">${status}</span></td>
                    <td>
                        <button class="btn-icon" onclick="POSManager.showReceiptById('${sale.id}')" title="View Receipt">📄</button>
                        <button class="btn-icon" onclick="InvoiceManager.deleteInvoice('${sale.id}')" style="margin-left:5px; color:#ef4444;" title="Delete">🗑️</button>
                    </td>
                </tr>
            `;
        }).join('');
    },

    updateStats(filtered) {
        const statsBar = document.getElementById('invoiceStatsBar');
        if (!statsBar) return;

        const totalAmt = filtered.reduce((sum, s) => sum + (s.totalAmount || 0), 0);
        const cashAmt = filtered.filter(s => s.paymentType === 'cash').reduce((sum, s) => sum + (s.totalAmount || 0), 0);
        const creditAmt = filtered.filter(s => s.paymentType === 'credit' || s.unpaidAmount > 0).reduce((sum, s) => sum + (s.unpaidAmount || 0), 0);

        statsBar.innerHTML = `
            <div class="stat-card">
                <span class="label">Total Volume</span>
                <span class="value">${filtered.length} Sales</span>
            </div>
            <div class="stat-card">
                <span class="label">Total Revenue</span>
                <span class="value" style="color: #2f855a;">Rs. ${totalAmt.toLocaleString()}</span>
            </div>
            <div class="stat-card">
                <span class="label">Cash Collected</span>
                <span class="value">Rs. ${cashAmt.toLocaleString()}</span>
            </div>
            <div class="stat-card">
                <span class="label">Credit Sales</span>
                <span class="value" style="color: #c53030;">Rs. ${creditAmt.toLocaleString()}</span>
            </div>
        `;
    },

    deleteInvoice(saleId) {
        const sale = StorageManager.getSaleById(saleId);
        if (sale && sale.locked) {
            showToast("This invoice is from a LOCKED month and cannot be deleted.", "error");
            return;
        }

        if (!confirm("Are you sure you want to delete this transaction? This will also revert stock.")) return;

        if (typeof POSManager !== 'undefined' && POSManager.deleteSale) {
            const success = POSManager.deleteSale(saleId);
            if (success) {
                setTimeout(() => this.renderModule(), 200);
            }
        }
    },

    exportToPDF() {
        const monthSelect = document.getElementById('invoiceFilterMonth');
        const yearSelect = document.getElementById('invoiceFilterYear');

        if (!monthSelect || !yearSelect) return;

        const monthName = monthSelect.options[monthSelect.selectedIndex].text;
        const year = yearSelect.value;
        const monthNum = parseInt(monthSelect.value);
        const yearNum = parseInt(year);

        const allSales = StorageManager.getData('dairy_sales') || [];
        const searchInput = document.getElementById('invoiceSearch');
        const search = searchInput ? searchInput.value.toLowerCase() : '';

        // Apply same filters as in renderModule
        const filtered = allSales.filter(sale => {
            const saleDate = new Date(sale.date);
            const matchesDate = saleDate.getMonth() === monthNum && saleDate.getFullYear() === yearNum;
            const matchesSearch = !search ||
                sale.receiptNumber.toLowerCase().includes(search) ||
                (sale.customerId && sale.customerId.toLowerCase().includes(search));
            return matchesDate && matchesSearch;
        }).sort((a, b) => new Date(b.date + ' ' + b.time) - new Date(a.date + ' ' + a.time));

        if (typeof PDFGenerator !== 'undefined' && PDFGenerator.generateTransactionReport) {
            PDFGenerator.generateTransactionReport(filtered, monthName, year);
        } else {
            alert("PDF Generator module not linked correctly. Please check js/pdf-generator.js");
        }
    }
};
