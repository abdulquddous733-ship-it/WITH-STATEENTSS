// ===== Monthly Billing Module =====

const BillingManager = {
    // Show billing modal
    showBillingModal() {
        const month = prompt('Enter month (1-12):', new Date().getMonth() + 1);
        const year = prompt('Enter year (YYYY):', new Date().getFullYear());

        if (!month || !year) return;

        const monthNum = parseInt(month);
        const yearNum = parseInt(year);

        if (monthNum < 1 || monthNum > 12 || yearNum < 2000) {
            showToast('Invalid month or year', 'error');
            return;
        }

        this.generateAllMonthlyBills(monthNum, yearNum);
    },

    // Generate all monthly bills
    generateAllMonthlyBills(month, year) {
        const customers = StorageManager.getCustomers();

        if (customers.length === 0) {
            showToast('No customers found', 'warning');
            return;
        }

        let billsGenerated = 0;
        const bills = [];

        customers.forEach(customer => {
            const purchases = this.getMonthlyPurchases(customer.id, month, year);

            if (Object.keys(purchases).length > 0) {
                const bill = this.generateCustomerMonthlyBill(customer, purchases, month, year);
                if (bill) {
                    bills.push({
                        customer: customer.name,
                        bill: bill
                    });
                    billsGenerated++;
                }
            }
        });

        if (billsGenerated === 0) {
            showToast('No credit transactions found for this month', 'warning');
        } else {
            showToast(`Generated ${billsGenerated} monthly bills`, 'success');
        }
    },

    // Get monthly purchases for a customer
    getMonthlyPurchases(customerId, month, year) {
        const monthStr = String(month).padStart(2, '0');
        const startDate = `${year}-${monthStr}-01`;

        // Get last day of month
        const lastDay = new Date(year, month, 0).getDate();
        const endDate = `${year}-${monthStr}-${lastDay}`;

        const sales = StorageManager.getSalesByDateRange(startDate, endDate)
            .filter(s => s.customerId === customerId && s.paymentType === 'credit');

        const consolidated = {};

        sales.forEach(sale => {
            sale.items.forEach(item => {
                if (!consolidated[item.product]) {
                    consolidated[item.product] = {
                        productName: item.productName,
                        quantity: 0,
                        price: item.price,
                        total: 0,
                        unit: item.unit
                    };
                }
                consolidated[item.product].quantity += item.quantity;
                consolidated[item.product].total += item.total;
            });
        });

        return consolidated;
    },

    // Generate customer monthly bill
    generateCustomerMonthlyBill(customer, purchases, month, year) {
        if (!customer || Object.keys(purchases).length === 0) {
            return null;
        }

        const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
            'July', 'August', 'September', 'October', 'November', 'December'];
        const monthName = monthNames[month - 1];

        // Calculate total
        let totalAmount = 0;
        const items = [];

        Object.values(purchases).forEach(item => {
            items.push(item);
            totalAmount += item.total;
        });

        // Generate PDF using jsPDF
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();

        // Header
        doc.setFontSize(20);
        doc.text(StorageManager.getShopName(), 105, 20, { align: 'center' });

        doc.setFontSize(12);
        doc.text('Monthly Invoice', 105, 30, { align: 'center' });

        // Invoice details
        doc.setFontSize(10);
        doc.text(`Invoice Date: ${StorageManager.formatDate()}`, 20, 45);
        doc.text(`Period: ${monthName} ${year}`, 20, 52);
        doc.text(`Invoice #: INV-${customer.id}-${year}${String(month).padStart(2, '0')}`, 20, 59);

        // Customer details
        doc.setFontSize(12);
        doc.text('Bill To:', 20, 75);
        doc.setFontSize(10);
        doc.text(customer.name, 20, 82);
        doc.text(`Phone: ${customer.phone}`, 20, 89);
        if (customer.address) {
            doc.text(`Address: ${customer.address}`, 20, 96);
        }

        // Items table
        let yPos = 115;

        // Table header
        doc.setFillColor(74, 144, 226);
        doc.rect(20, yPos, 170, 8, 'F');
        doc.setTextColor(255, 255, 255);
        doc.text('Product', 25, yPos + 5);
        doc.text('Quantity', 100, yPos + 5);
        doc.text('Price', 135, yPos + 5);
        doc.text('Total', 165, yPos + 5);

        doc.setTextColor(0, 0, 0);
        yPos += 12;

        // Table rows
        items.forEach(item => {
            if (yPos > 270) {
                doc.addPage();
                yPos = 20;
            }

            doc.text(item.productName, 25, yPos);
            doc.text(`${item.quantity.toFixed(1)} ${item.unit}`, 100, yPos);
            doc.text(`Rs. ${item.price.toFixed(0)}`, 135, yPos);
            doc.text(`Rs. ${item.total.toFixed(0)}`, 165, yPos);
            yPos += 7;
        });

        // Total
        yPos += 10;
        doc.setFontSize(12);
        doc.setFont(undefined, 'bold');
        doc.text(`Total Amount: Rs. ${totalAmount.toFixed(0)}`, 190, yPos, { align: 'right' });

        // Footer
        yPos += 20;
        doc.setFontSize(10);
        doc.setFont(undefined, 'normal');
        doc.text('Thank you for your business!', 105, yPos, { align: 'center' });
        doc.text('Please make payment at your earliest convenience.', 105, yPos + 7, { align: 'center' });

        // Save PDF
        const filename = `Invoice_${customer.name.replace(/\s+/g, '_')}_${monthName}_${year}.pdf`;
        doc.save(filename);

        return doc;
    }
};
