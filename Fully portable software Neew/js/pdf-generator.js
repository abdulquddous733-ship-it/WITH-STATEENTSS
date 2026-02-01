// ===== PDF Generator Module =====
// Additional PDF utilities and helpers

const PDFGenerator = {
    // Generate receipt PDF (alternative to print)
    generateReceiptPDF(sale) {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({
            format: [80, 200] // Thermal receipt size (80mm width)
        });

        const customer = sale.customerId ? StorageManager.getCustomerById(sale.customerId) : null;

        // Header
        doc.setFontSize(14);
        doc.text('🥛 Dairy POS', 40, 15, { align: 'center' });
        doc.setFontSize(8);
        doc.text('Fresh Products Daily', 40, 22, { align: 'center' });

        // Receipt info
        let yPos = 32;
        doc.setFontSize(7);
        doc.text(`Receipt: ${sale.receiptNumber}`, 5, yPos);
        yPos += 5;
        doc.text(`Date: ${sale.date} ${sale.time}`, 5, yPos);
        yPos += 5;
        doc.text(`Cashier: ${sale.cashier}`, 5, yPos);
        yPos += 5;

        if (customer) {
            doc.text(`Customer: ${customer.name}`, 5, yPos);
            yPos += 5;
        }

        // Divider
        yPos += 3;
        doc.line(5, yPos, 75, yPos);
        yPos += 5;

        // Items
        sale.items.forEach(item => {
            doc.text(item.productName, 5, yPos);
            yPos += 5;
            doc.text(`${item.quantity} x Rs.${item.price}`, 10, yPos);
            doc.text(`Rs. ${item.total.toFixed(0)}`, 75, yPos, { align: 'right' });
            yPos += 7;
        });

        // Divider
        yPos += 2;
        doc.line(5, yPos, 75, yPos);
        yPos += 6;

        // Total
        doc.setFontSize(10);
        doc.setFont(undefined, 'bold');
        doc.text('TOTAL', 5, yPos);
        doc.text(`Rs. ${sale.totalAmount.toFixed(0)}`, 75, yPos, { align: 'right' });
        yPos += 8;

        // Payment type
        doc.setFontSize(8);
        doc.setFont(undefined, 'normal');
        doc.text(`Payment: ${sale.paymentType.toUpperCase()}`, 5, yPos);
        yPos += 8;

        // Footer
        doc.setFontSize(7);
        doc.text('Thank you!', 40, yPos, { align: 'center' });

        // Save
        doc.save(`Receipt_${sale.receiptNumber}.pdf`);
    },

    // Generate stock report PDF
    generateStockReportPDF(date) {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();

        const currentStock = InventoryManager.calculateCurrentStock(date);
        const products = StorageManager.getProducts();

        // Header
        doc.setFontSize(18);
        doc.text('Stock Report', 105, 20, { align: 'center' });
        doc.setFontSize(12);
        doc.text(`Date: ${date}`, 105, 30, { align: 'center' });

        // Table
        let yPos = 50;
        doc.setFontSize(10);
        doc.setFont(undefined, 'bold');
        doc.text('Product', 20, yPos);
        doc.text('Quantity', 100, yPos);
        doc.text('Value', 150, yPos);

        yPos += 5;
        doc.line(20, yPos, 190, yPos);
        yPos += 8;

        doc.setFont(undefined, 'normal');
        let totalValue = 0;

        products.forEach(product => {
            const qty = currentStock[product.id] || 0;
            const value = qty * product.sellingPrice;
            totalValue += value;

            doc.text(product.name, 20, yPos);
            doc.text(`${qty.toFixed(1)} ${product.unit}`, 100, yPos);
            doc.text(`Rs. ${value.toFixed(0)}`, 150, yPos);
            yPos += 7;
        });

        // Total
        yPos += 5;
        doc.line(20, yPos, 190, yPos);
        yPos += 8;
        doc.setFont(undefined, 'bold');
        doc.text('Total Stock Value:', 20, yPos);
        doc.text(`Rs. ${totalValue.toFixed(0)}`, 150, yPos);

        doc.save(`Stock_Report_${date}.pdf`);
    },

    // NEW: Generate Category Payables PDF
    generateCategoryPayablesPDF(data, total) {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();

        doc.setFontSize(20);
        doc.text('Category-wise Payables Statement', 105, 20, { align: 'center' });
        doc.setFontSize(10);
        doc.text(`Generated on: ${new Date().toLocaleDateString()}`, 105, 28, { align: 'center' });

        let yPos = 45;
        doc.setFont(undefined, 'bold');
        doc.text('Category Name', 20, yPos);
        doc.text('Total Bill', 90, yPos, { align: 'right' });
        doc.text('Total Paid', 140, yPos, { align: 'right' });
        doc.text('Total Balance', 190, yPos, { align: 'right' });

        yPos += 4;
        doc.line(20, yPos, 190, yPos);
        yPos += 10;

        doc.setFont(undefined, 'normal');
        data.forEach(item => {
            doc.text(item.name, 20, yPos);
            doc.text(`Rs. ${item.bill.toLocaleString()}`, 90, yPos, { align: 'right' });
            doc.text(`Rs. ${item.paid.toLocaleString()}`, 140, yPos, { align: 'right' });
            if (item.balance > 0) doc.setTextColor(200, 0, 0);
            doc.text(`Rs. ${item.balance.toLocaleString()}`, 190, yPos, { align: 'right' });
            doc.setTextColor(0);
            yPos += 8;
        });

        yPos += 5;
        doc.line(20, yPos, 190, yPos);
        yPos += 10;
        doc.setFont(undefined, 'bold');
        doc.text('GRAND TOTAL PAYABLE:', 20, yPos);
        doc.setTextColor(200, 0, 0);
        doc.text(`Rs. ${total.toLocaleString()}`, 190, yPos, { align: 'right' });

        doc.save('Category_Payables_Statement.pdf');
    },

    // NEW: Generate Supplier Accounts PDF
    generateSupplierWisePDF(data, total) {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();

        doc.setFontSize(20);
        doc.text('Supplier-wise Payables Statement', 105, 20, { align: 'center' });
        doc.setFontSize(10);
        doc.text(`Generated on: ${new Date().toLocaleDateString()}`, 105, 28, { align: 'center' });

        let yPos = 45;
        doc.setFont(undefined, 'bold');
        doc.text('Supplier Name', 20, yPos);
        doc.text('Total Bill', 90, yPos, { align: 'right' });
        doc.text('Total Paid', 140, yPos, { align: 'right' });
        doc.text('Total Balance', 190, yPos, { align: 'right' });

        yPos += 4;
        doc.line(20, yPos, 190, yPos);
        yPos += 10;

        doc.setFont(undefined, 'normal');
        data.forEach(item => {
            doc.text(item.name, 20, yPos);
            doc.text(`Rs. ${item.bill.toLocaleString()}`, 90, yPos, { align: 'right' });
            doc.text(`Rs. ${item.paid.toLocaleString()}`, 140, yPos, { align: 'right' });
            if (item.balance > 0) doc.setTextColor(200, 0, 0);
            doc.text(`Rs. ${item.balance.toLocaleString()}`, 190, yPos, { align: 'right' });
            doc.setTextColor(0);
            yPos += 8;
        });

        yPos += 5;
        doc.line(20, yPos, 190, yPos);
        yPos += 10;
        doc.setFont(undefined, 'bold');
        doc.text('GRAND TOTAL PAYABLE:', 20, yPos);
        doc.setTextColor(200, 0, 0);
        doc.text(`Rs. ${total.toLocaleString()}`, 190, yPos, { align: 'right' });

        doc.save('Supplier_Payables_Statement.pdf');
    },

    // NEW: Generate Monthly Ledger PDF (With Filters)
    generateMonthlyLedgerPDF(filteredBills, month, year) {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();

        doc.setFontSize(20);
        doc.text('Monthly Supplier Ledger', 105, 20, { align: 'center' });
        doc.setFontSize(12);
        doc.text(`${month} ${year}`, 105, 28, { align: 'center' });

        let yPos = 45;
        doc.setFontSize(9);
        doc.setFont(undefined, 'bold');
        doc.text('Date', 20, yPos);
        doc.text('Supplier', 40, yPos);
        doc.text('Category', 85, yPos);
        doc.text('Bill Amt', 115, yPos, { align: 'right' });
        doc.text('Type', 135, yPos, { align: 'center' });
        doc.text('Paid Amt', 160, yPos, { align: 'right' });
        doc.text('Balance', 190, yPos, { align: 'right' });

        yPos += 4;
        doc.line(20, yPos, 190, yPos);
        yPos += 8;

        doc.setFont(undefined, 'normal');
        filteredBills.forEach(p => {
            const balance = p.totalCost - (p.paidAmt || 0);
            const type = p.paidAmt >= p.totalCost ? 'FULL' : (p.paidAmt > 0 ? 'PARTIAL' : '-');

            doc.text(p.date, 20, yPos);
            doc.text(p.vendor.substring(0, 15), 40, yPos);
            doc.text((p.category || 'General').substring(0, 10), 85, yPos);
            doc.text(p.totalCost.toFixed(0), 115, yPos, { align: 'right' });
            doc.text(type, 135, yPos, { align: 'center' });
            doc.text((p.paidAmt || 0).toFixed(0), 160, yPos, { align: 'right' });
            doc.text(balance.toFixed(0), 190, yPos, { align: 'right' });
            yPos += 7;

            if (yPos > 280) { doc.addPage(); yPos = 20; }
        });

        doc.save(`Monthly_Ledger_${month}_${year}.pdf`);
    },

    generateSupplierHistoryPDF(sid, bills) {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();
        const supplier = StorageManager.getSupplierById(sid) || { name: 'Unknown' };

        doc.setFontSize(18);
        doc.text(`Billing History: ${supplier.name}`, 105, 20, { align: 'center' });

        let yPos = 40;
        doc.setFontSize(10);
        doc.setFont(undefined, 'bold');
        doc.text('Date', 20, yPos);
        doc.text('Bill Amount', 70, yPos, { align: 'right' });
        doc.text('Paid', 110, yPos, { align: 'right' });
        doc.text('Balance', 150, yPos, { align: 'right' });
        doc.text('Status', 185, yPos, { align: 'center' });

        yPos += 4;
        doc.line(20, yPos, 190, yPos);
        yPos += 8;

        doc.setFont(undefined, 'normal');
        bills.forEach(p => {
            const balance = p.totalCost - (p.paidAmt || 0);
            const status = balance <= 0.5 ? 'PAID' : (p.paidAmt > 0 ? 'PARTIAL' : 'DUE');

            doc.text(p.date, 20, yPos);
            doc.text(`Rs. ${p.totalCost.toLocaleString()}`, 70, yPos, { align: 'right' });
            doc.text(`Rs. ${(p.paidAmt || 0).toLocaleString()}`, 110, yPos, { align: 'right' });
            doc.text(`Rs. ${balance.toLocaleString()}`, 150, yPos, { align: 'right' });
            doc.text(status, 185, yPos, { align: 'center' });
            yPos += 7;

            if (yPos > 280) { doc.addPage(); yPos = 20; }
        });

        doc.save(`${supplier.name}_History.pdf`);
    },

    generateTransactionReport(filtered, month, year) {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();

        // Header
        doc.setFontSize(22);
        doc.setTextColor(30, 41, 59);
        doc.text('Transaction Report', 105, 20, { align: 'center' });
        doc.setFontSize(12);
        doc.setTextColor(100, 116, 139);
        doc.text(`${month} ${year}`, 105, 28, { align: 'center' });

        // Stats Box
        const totalRev = filtered.reduce((sum, s) => sum + (s.totalAmount || 0), 0);
        const cashRev = filtered.filter(s => s.paymentType === 'cash').reduce((sum, s) => sum + (s.totalAmount || 0), 0);
        const creditRev = filtered.filter(s => s.paymentType === 'credit' || s.unpaidAmount > 0).reduce((sum, s) => sum + (s.unpaidAmount || 0), 0);

        doc.setFillColor(248, 250, 252);
        doc.rect(15, 35, 180, 25, 'F');
        doc.setFontSize(10);
        doc.setTextColor(30, 41, 59);
        doc.text(`Total Sales: ${filtered.length}`, 25, 45);
        doc.text(`Total Revenue: Rs. ${totalRev.toLocaleString()}`, 25, 52);
        doc.text(`Cash: Rs. ${cashRev.toLocaleString()}`, 105, 45);
        doc.text(`Credit: Rs. ${creditRev.toLocaleString()}`, 105, 52);

        // Table Header
        let yPos = 75;
        doc.setFont(undefined, 'bold');
        doc.text('Receipt #', 15, yPos);
        doc.text('Customer', 50, yPos);
        doc.text('Date', 100, yPos);
        doc.text('Amount', 150, yPos, { align: 'right' });
        doc.text('Status', 185, yPos, { align: 'center' });

        yPos += 3;
        doc.line(15, yPos, 195, yPos);
        yPos += 8;

        // Table Body
        doc.setFont(undefined, 'normal');
        filtered.forEach(sale => {
            const customer = sale.customerId ? StorageManager.getCustomerById(sale.customerId) : null;
            const customerName = (customer ? customer.name : 'Walk-in').substring(0, 18);
            const status = (sale.unpaidAmount > 0) ? 'PARTIAL' : 'PAID';

            doc.text(sale.receiptNumber, 15, yPos);
            doc.text(customerName, 50, yPos);
            doc.text(sale.date, 100, yPos);
            doc.text(`Rs. ${sale.totalAmount.toLocaleString()}`, 150, yPos, { align: 'right' });
            doc.text(status, 185, yPos, { align: 'center' });

            yPos += 8;
            if (yPos > 280) {
                doc.addPage();
                yPos = 20;
            }
        });

        doc.save(`Transactions_${month}_${year}.pdf`);
    },

    generateCustomerStatementPDF(customer, sales) {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();

        const settings = StorageManager.getData('dairy_settings') || {};
        const shopName = settings.shopName || "FAISAL MILK SHOP";
        const shopAddress = settings.shopAddress || "Clifton Main Ocean Tower, Karachi";
        const shopPhone = settings.shopPhone || "+92 300 1234567";

        // Draw Header Border/Line
        doc.setDrawColor(37, 99, 235);
        doc.setLineWidth(1.5);
        doc.line(15, 10, 195, 10);

        // SHOP INFO (Left)
        doc.setFontSize(22);
        doc.setTextColor(37, 99, 235);
        doc.setFont(undefined, 'bold');
        doc.text(shopName, 15, 25);

        doc.setFontSize(10);
        doc.setTextColor(100, 116, 139);
        doc.setFont(undefined, 'normal');
        doc.text(shopAddress, 15, 31);
        doc.text(`Phone: ${shopPhone}`, 15, 36);

        // Helper for Month Name Date
        const formatFullDate = (dateStr) => {
            const d = new Date(dateStr);
            const months = ["JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE", "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"];
            return `${months[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
        };

        // CUSTOMER INFO (Right)
        doc.setFontSize(14);
        doc.setTextColor(30, 41, 59);
        doc.setFont(undefined, 'bold');
        doc.text('BILL TO:', 195, 25, { align: 'right' });

        doc.setFontSize(16);
        doc.text(customer.name, 195, 32, { align: 'right' });

        doc.setFontSize(10);
        doc.setTextColor(100, 116, 139);
        doc.setFont(undefined, 'normal');
        doc.text(`Phone: ${customer.phone || 'N/A'}`, 195, 38, { align: 'right' });
        if (customer.address) doc.text(customer.address, 195, 43, { align: 'right', maxWidth: 80 });

        // Statement Title
        doc.setFillColor(241, 245, 249);
        doc.rect(15, 50, 180, 12, 'F');
        doc.setFontSize(12);
        doc.setTextColor(30, 41, 59);
        doc.setFont(undefined, 'bold');
        doc.text(`MONTHLY ACCOUNT STATEMENT`, 105, 58, { align: 'center' });

        // Table Header
        let yPos = 75;
        doc.setFillColor(30, 41, 59);
        doc.rect(15, yPos - 5, 180, 10, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(9);
        doc.text('DATE', 18, yPos + 1);
        doc.text('STATUS', 80, yPos + 1);
        doc.text('BILL AMOUNT', 125, yPos + 1, { align: 'right' });
        doc.text('PAID', 155, yPos + 1, { align: 'right' });
        doc.text('BALANCE', 190, yPos + 1, { align: 'right' });

        yPos += 12;

        // Table Body
        doc.setTextColor(30, 41, 59);
        doc.setFont(undefined, 'normal');

        let previousDues = 0;
        const rolloverEntry = sales.find(s => s.description && s.description.toLowerCase().includes('rollover'));
        if (rolloverEntry) {
            previousDues = rolloverEntry.totalAmount;
        }

        sales.filter(s => !s.description || !s.description.toLowerCase().includes('rollover')).forEach(sale => {
            let statusLabel = "PENDING";
            if (sale.unpaidAmount === 0) statusLabel = "FULL PAID";
            else if (sale.paidAmount > 0) statusLabel = "PARTIAL";

            doc.setFontSize(8);
            doc.text(formatFullDate(sale.date), 18, yPos);
            doc.text(statusLabel, 80, yPos);

            doc.setFontSize(9);
            doc.text(`Rs. ${sale.totalAmount.toLocaleString()}`, 125, yPos, { align: 'right' });
            doc.text(`Rs. ${(sale.paidAmount || 0).toLocaleString()}`, 155, yPos, { align: 'right' });
            doc.text(`Rs. ${sale.unpaidAmount.toLocaleString()}`, 190, yPos, { align: 'right' });

            doc.setDrawColor(241, 245, 249);
            doc.line(15, yPos + 3, 195, yPos + 3);

            yPos += 8;
            if (yPos > 240) {
                doc.addPage();
                yPos = 30;
            }
        });

        // Summary Footer
        yPos += 5;
        doc.setDrawColor(30, 41, 59);
        doc.line(110, yPos, 195, yPos);
        yPos += 8;

        doc.setFontSize(10);
        doc.setFont(undefined, 'normal');
        doc.text('Previous Month Dues:', 115, yPos);
        doc.text(`Rs. ${previousDues.toLocaleString()}`, 190, yPos, { align: 'right' });

        yPos += 7;
        doc.text('Delivery Fee:', 115, yPos);
        doc.text(`Rs. ${(customer.deliveryFee || 0).toLocaleString()}`, 190, yPos, { align: 'right' });

        yPos += 7;
        doc.text('Petrol Charges:', 115, yPos);
        doc.text(`Rs. ${(customer.petrolCharges || 0).toLocaleString()}`, 190, yPos, { align: 'right' });

        yPos += 8;
        doc.setFillColor(37, 99, 235);
        doc.rect(110, yPos - 5, 85, 10, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFont(undefined, 'bold');

        const finalBalance = (customer.balance || 0);
        doc.text('FINAL TOTAL BALANCE:', 115, yPos + 1.5);
        doc.text(`Rs. ${finalBalance.toLocaleString()}`, 190, yPos + 1.5, { align: 'right' });

        // Footer Note
        doc.setTextColor(156, 163, 175);
        doc.setFontSize(8);
        doc.setFont(undefined, 'normal');
        doc.text(`Note: This is a computer-generated statement. Please settle outstanding dues by the 5th of next month.`, 105, 285, { align: 'center' });

        doc.save(`Bill_${customer.name.replace(/\s+/g, '_')}_${new Date().toLocaleDateString()}.pdf`);
    },

    generateDailyCreditSalesPDF(date, sales) {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF({
            orientation: 'landscape',
            unit: 'mm',
            format: 'a4'
        });

        const settings = StorageManager.getData('dairy_settings') || {};
        const shopName = settings.shopName || "FAISAL MILK SHOP";

        // Header
        doc.setFontSize(22);
        doc.setTextColor(37, 99, 235);
        doc.setFont(undefined, 'bold');
        doc.text(shopName, 14, 20);

        doc.setFontSize(14);
        doc.setTextColor(30, 41, 59);
        doc.text(`DAILY CREDIT SALES LEDGER - ${date}`, 14, 30);

        // Prepare table data
        const categories = Array.from(new Set(sales.flatMap(s => (s.items || []).map(i => i.category || 'Other Items'))));
        // Prioritize Milk, Yogurt, Eggs
        const mainCats = ['Milk', 'Yogurt', 'Eggs'];
        const otherCats = categories.filter(c => !mainCats.some(m => c.toLowerCase().includes(m.toLowerCase())));
        const finalCats = [...mainCats, ...otherCats];

        const head = [
            ['Receipt', 'Customer', ...finalCats, 'Total Bill', 'Paid', 'Balance']
        ];

        const body = sales.map(s => {
            const row = [s.receiptNumber, s.customerName];

            // Map categories to columns
            finalCats.forEach(cat => {
                const item = (s.items || []).find(i => {
                    if (cat === 'Milk' && i.category?.toLowerCase().includes('milk')) return true;
                    if (cat === 'Yogurt' && i.category?.toLowerCase().includes('yogurt')) return true;
                    if (cat === 'Eggs' && i.category?.toLowerCase().includes('egg')) return true;
                    return i.category === cat;
                });
                row.push(item ? item.total.toLocaleString() : '-');
            });

            row.push(s.totalAmount.toLocaleString());
            row.push((s.paidAmount || 0).toLocaleString());
            row.push(s.unpaidAmount.toLocaleString());
            return row;
        });

        // Add Footer Row (Totals)
        const totals = ['TOTALS', '-'];
        finalCats.forEach(cat => {
            const catTotal = sales.reduce((sum, s) => {
                const item = (s.items || []).find(i => {
                    if (cat === 'Milk' && i.category?.toLowerCase().includes('milk')) return true;
                    if (cat === 'Yogurt' && i.category?.toLowerCase().includes('yogurt')) return true;
                    if (cat === 'Eggs' && i.category?.toLowerCase().includes('egg')) return true;
                    return i.category === cat;
                });
                return sum + (item ? item.total : 0);
            }, 0);
            totals.push(catTotal > 0 ? catTotal.toLocaleString() : '-');
        });
        totals.push(sales.reduce((sum, s) => sum + s.totalAmount, 0).toLocaleString());
        totals.push(sales.reduce((sum, s) => sum + (s.paidAmount || 0), 0).toLocaleString());
        totals.push(sales.reduce((sum, s) => sum + s.unpaidAmount, 0).toLocaleString());
        body.push(totals);

        doc.autoTable({
            head: head,
            body: body,
            startY: 40,
            theme: 'grid',
            styles: { fontSize: 8, cellPadding: 2 },
            headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: 'bold' },
            alternateRowStyles: { fillColor: [248, 250, 252] },
            didParseCell: function (data) {
                if (data.row.index === body.length - 1) {
                    data.cell.styles.fontStyle = 'bold';
                    data.cell.styles.fillColor = [226, 232, 240];
                }
            }
        });

        doc.save(`Daily_Credit_Ledger_${date}.pdf`);
    }
};
