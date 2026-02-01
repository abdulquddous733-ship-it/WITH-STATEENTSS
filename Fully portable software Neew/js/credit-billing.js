const CreditBillingManager = {

    // Generate professional monthly invoice matching letterhead design
    generateMonthlyInvoice(customerId, year, month) {
        const customer = StorageManager.getCustomerById(customerId);
        if (!customer) {
            showToast('Customer not found', 'error');
            return;
        }

        const shopName = StorageManager.getShopName();

        // Get all credit sales for this customer in the specified month
        const sales = StorageManager.getData(StorageManager.KEYS.SALES) || [];
        const monthSales = sales.filter(sale => {
            if (sale.customerId !== customerId || sale.paymentType !== 'credit') return false;
            const saleDate = new Date(sale.date);
            return saleDate.getFullYear() === parseInt(year) &&
                saleDate.getMonth() + 1 === parseInt(month);
        });

        if (monthSales.length === 0) {
            showToast('No transactions found for this month', 'warning');
            return;
        }

        // Create PDF
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();

        // ============ PROFESSIONAL LETTERHEAD ============
        doc.setFillColor(26, 32, 44); // Dark theme color
        doc.rect(0, 0, 210, 45, 'F');

        doc.setFontSize(24);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(255, 255, 255);
        doc.text(shopName.toUpperCase(), 20, 25);

        doc.setFontSize(9);
        doc.setFont('helvetica', 'normal');
        doc.text('PREMIUM DAIRY & FRESH PRODUCTS', 20, 32);
        doc.text('MONTHLY STATEMENT / INVOICE', 20, 37);

        // Right side info
        doc.setFontSize(10);
        doc.text('DATE:', 150, 20);
        doc.text(StorageManager.formatDisplayDate(StorageManager.formatDate()), 190, 20, { align: 'right' });
        doc.text('PERIOD:', 150, 27);
        const monthName = new Date(year, month - 1).toLocaleString('default', { month: 'long' });
        doc.text(`${monthName} ${year}`, 190, 27, { align: 'right' });

        // ============ CUSTOMER DETAILS ============
        doc.setTextColor(0, 0, 0);
        doc.setFontSize(11);
        doc.setFont('helvetica', 'bold');
        doc.text('BILL TO:', 20, 60);

        doc.setFontSize(14);
        doc.text(customer.name, 20, 68);

        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.text(`Phone: ${customer.phone}`, 20, 75);
        if (customer.address) {
            doc.text(`Address: ${customer.address}`, 20, 80);
        }

        // ============ TRANSACTION TABLE ============
        const tableData = [];

        // Aggregation per day logic
        monthSales.sort((a, b) => new Date(a.date) - new Date(b.date));

        monthSales.forEach(sale => {
            let milkQty = 0;
            let yogurtQty = 0;
            let others = [];

            sale.items.forEach(item => {
                const name = (item.productName || item.name || '').toLowerCase();
                if (name.includes('milk')) milkQty += (item.quantityKG || item.quantity || 0);
                else if (name.includes('yogurt')) yogurtQty += (item.quantityKG || item.quantity || 0);
                else others.push(`${item.productName || item.name} (${item.quantity})`);
            });

            tableData.push([
                StorageManager.formatDisplayDate(sale.date),
                `#${sale.receiptNumber}`,
                milkQty > 0 ? `${milkQty.toFixed(1)} KG` : '-',
                yogurtQty > 0 ? `${yogurtQty.toFixed(1)} KG` : '-',
                others.length > 0 ? others.join(', ') : '-',
                `Rs. ${sale.totalAmount.toLocaleString()}`
            ]);
        });

        // Totals
        const subTotal = monthSales.reduce((sum, sale) => sum + sale.totalAmount, 0);
        const deliveryFee = customer.deliveryFee || 0;
        const totalDue = subTotal + deliveryFee;

        // Draw Table
        doc.autoTable({
            head: [['Date', 'Receipt', 'Milk', 'Yogurt', 'Misc Items', 'Bill Amount']],
            body: tableData,
            startY: 90,
            theme: 'striped',
            headStyles: { fillColor: [26, 32, 44], textColor: 255, fontStyle: 'bold', halign: 'center' },
            styles: { fontSize: 8, cellPadding: 3 },
            columnStyles: {
                0: { cellWidth: 35 },
                1: { cellWidth: 20 },
                2: { halign: 'center' },
                3: { halign: 'center' },
                5: { halign: 'right', fontStyle: 'bold' }
            }
        });

        const finalY = doc.lastAutoTable.finalY + 10;

        // Summary Section
        doc.setFillColor(248, 250, 252);
        doc.rect(130, finalY, 60, 35, 'F');
        doc.setDrawColor(226, 232, 240);
        doc.rect(130, finalY, 60, 35, 'S');

        doc.setFontSize(9);
        doc.text('Subtotal:', 135, finalY + 10);
        doc.text(`Rs. ${subTotal.toLocaleString()}`, 185, finalY + 10, { align: 'right' });

        doc.text('Delivery Fee:', 135, finalY + 18);
        doc.text(`Rs. ${deliveryFee.toLocaleString()}`, 185, finalY + 18, { align: 'right' });

        doc.setFontSize(11);
        doc.setFont('helvetica', 'bold');
        doc.text('TOTAL DUE:', 135, finalY + 28);
        doc.text(`Rs. ${totalDue.toLocaleString()}`, 185, finalY + 28, { align: 'right' });

        // Footer
        doc.setFontSize(8);
        doc.setTextColor(113, 128, 150);
        doc.setFont('helvetica', 'italic');
        doc.text('Thank you for your business! Please settle your dues by the 5th of next month.', 105, finalY + 50, { align: 'center' });

        // Save PDF
        const filename = `Invoice_${customer.name.replace(/\s+/g, '_')}_${monthName}.pdf`;
        doc.save(filename);
        showToast(`Professional Invoice generated for ${customer.name}`, 'success');
    },

    // New: Generate Excel-style clubbed monthly report for all credit customers
    generateFullCreditMonthlyReport(year, month) {
        const customers = StorageManager.getCustomers();
        const sales = StorageManager.getData(StorageManager.KEYS.SALES) || [];
        const monthName = new Date(year, month - 1).toLocaleString('default', { month: 'long' });

        const tableData = [];

        customers.forEach(cust => {
            const custSales = sales.filter(s =>
                s.customerId === cust.id &&
                s.paymentType === 'credit' &&
                new Date(s.date).getFullYear() === parseInt(year) &&
                new Date(s.date).getMonth() + 1 === parseInt(month)
            );

            if (custSales.length > 0) {
                const totalBill = custSales.reduce((sum, s) => sum + s.totalAmount, 0) + (cust.deliveryFee || 0);
                tableData.push([
                    cust.name,
                    cust.phone,
                    custSales.length, // Transactions
                    `Rs. ${totalBill.toLocaleString()}`
                ]);
            }
        });

        if (tableData.length === 0) {
            showToast('No credit sales data for this month', 'warning');
            return;
        }

        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();
        doc.setFontSize(16);
        doc.text(`${StorageManager.getShopName()} - Monthly Credit Summary`, 105, 15, { align: 'center' });
        doc.setFontSize(10);
        doc.text(`Period: ${monthName} ${year}`, 105, 22, { align: 'center' });

        doc.autoTable({
            head: [['Customer Name', 'Phone', 'Days / Trans.', 'Total Monthly Bill']],
            body: tableData,
            startY: 30,
            theme: 'grid',
            headStyles: { fillColor: [26, 32, 44] }
        });

        doc.save(`Credit_Summary_${monthName}_${year}.pdf`);
        showToast('Monthly Credit Report generated!', 'success');
    },

    generateCurrentMonthInvoice(customerId) {
        const now = new Date();
        this.generateMonthlyInvoice(customerId, now.getFullYear(), now.getMonth() + 1);
    }
};
