// ===== Business Logic & Intelligence Module (The "Engine") =====

const BusinessLogicManager = {
    // 📊 REVENUE & SALES
    getRevenueMetrics(date) {
        const sales = StorageManager.getSalesByDate(date) || [];
        const cashSales = sales.filter(s => s.paymentType === 'cash').reduce((sum, s) => sum + s.totalAmount, 0);
        const creditSales = sales.filter(s => s.paymentType === 'credit').reduce((sum, s) => sum + s.totalAmount, 0);

        return {
            cashSales,
            creditSales,
            totalRevenue: cashSales + creditSales
        };
    },

    // 💰 STOCK BILLS & PAYMENTS (Parallel Basis)
    getInventoryFinancials(date) {
        let accrualBills = 0; // Total debt committed today
        let cashPayments = 0;  // Total physical cash paid today

        const inventoryData = StorageManager.getData('dairy_inventory') || [];

        inventoryData.forEach(dayInv => {
            if (dayInv.purchases) {
                dayInv.purchases.forEach(p => {
                    // 1. Accrual: Bills created ON THIS DATE
                    if (dayInv.date === date) {
                        accrualBills += (p.totalCost || 0);
                    }

                    // 2. Cash: Actual payments made FROM THE DRAWER ON THIS DATE
                    const history = p.paymentHistory || [];
                    history.forEach(pay => {
                        if (pay.date === date) {
                            cashPayments += (pay.amount || 0);
                        }
                    });
                });
            }
        });

        return { accrualBills, cashPayments };
    },

    // 📉 OPERATING EXPENSES (Routine + Fixed)
    getOperatingExpenses(date) {
        // Routine
        let routineTotal = 0;
        if (typeof ExpensesManager !== 'undefined' && ExpensesManager.getExpensesByDateRange) {
            const routineExp = ExpensesManager.getExpensesByDateRange(date, date) || [];
            routineTotal = routineExp.reduce((sum, e) => sum + e.amount, 0);
        }

        // Fixed Monthly
        let fixedAccrual = 0;
        let fixedCash = 0;
        if (typeof MonthlyExpensesManager !== 'undefined') {
            const dateObj = new Date(date);
            const month = dateObj.getMonth() + 1;
            const year = dateObj.getFullYear();
            const fixed = MonthlyExpensesManager.getExpensesForMonth(month, year);

            fixed.forEach(f => {
                fixedAccrual += f.totalBill;
                if (f.paymentHistory) {
                    f.paymentHistory.forEach(fp => {
                        if (fp.date === date) fixedCash += fp.amount;
                    });
                }
            });
        }

        return {
            routineTotal,
            fixedAccrual,
            fixedCash,
            totalAccrualExp: routineTotal + fixedAccrual,
            totalCashExp: routineTotal + fixedCash
        };
    },

    // 🏆 FINAL PERFORMANCE WRAPPER (The Duality)
    getDailyDuality(date) {
        const rev = this.getRevenueMetrics(date);
        const inv = this.getInventoryFinancials(date);
        const exp = this.getOperatingExpenses(date);

        const totalPosition_Exp = inv.accrualBills + exp.routineTotal + exp.fixedAccrual;
        const cashFlow_Exp = inv.cashPayments + exp.routineTotal + exp.fixedCash;

        return {
            date,
            accrual: {
                revenue: rev.totalRevenue,
                expenses: totalPosition_Exp,
                net: rev.totalRevenue - totalPosition_Exp
            },
            cash: {
                revenue: rev.cashSales,
                expenses: cashFlow_Exp,
                net: rev.cashSales - cashFlow_Exp
            }
        };
    },

    // 📦 STOCK INTELLIGENCE
    getLastPurchasePrice(productId) {
        const inventoryData = StorageManager.getData('dairy_inventory') || [];
        // Sort inventory data by date descending to find most recent
        const sortedInv = [...inventoryData].sort((a, b) => b.date.localeCompare(a.date));

        for (const day of sortedInv) {
            if (day.purchases) {
                // Find most recent purchase of this product
                const purchase = day.purchases.slice().reverse().find(p => p.product === productId);
                if (purchase) {
                    return purchase.costPrice || purchase.costPerKG || purchase.costPerMann || 0;
                }
            }
        }
        return 0;
    }
};
