// ===== Milk Module - Mann/KG Conversion & Source Tracking =====

const MilkModule = {
    // Add milk purchase with source tracking
    addPurchase(date, data) {
        const {
            quantityMann,
            purchaseType, // "contractor" or "market"
            costPerMann,
            supplierId
        } = data;

        const config = SettingsManager.getProductConfig('milk');
        const supplier = StorageManager.getSupplierById(supplierId);

        // Convert to KG
        const quantityKG = quantityMann * config.conversionRate;
        const costPerKG = costPerMann / config.conversionRate;
        const totalCost = quantityMann * costPerMann;

        // Handle Payment - Initialize as Unpaid (0) so it can be settled in Expenses tab
        const finalPaid = 0;

        const purchase = {
            id: StorageManager.generateId('MILK-PURCH'),
            product: 'milk',
            productName: 'Fresh Milk',
            supplierId: supplierId,
            vendor: supplier ? supplier.name : 'Unknown Contractor',
            date: date,
            time: StorageManager.formatTime(),

            // Primary unit (Mann)
            quantityMann: quantityMann,
            costPerMann: costPerMann,

            // Secondary unit (KG)
            quantityKG: quantityKG,
            costPerKG: costPerKG,

            // Source tracking
            purchaseType: purchaseType,

            // Total
            totalCost: totalCost,
            paidAmt: finalPaid,
            paymentHistory: [{ date: date, amount: finalPaid }],

            // Conversion used
            conversionRate: config.conversionRate
        };

        // Save to inventory
        const inventory = StorageManager.getInventoryByDate(date);
        if (inventory) {
            if (!inventory.purchases) inventory.purchases = [];
            inventory.purchases.push(purchase);
            StorageManager.saveInventoryForDate(date, inventory);
        }

        return purchase;
    },

    // Get milk analytics for a date
    getAnalytics(date) {
        const inventory = StorageManager.getInventoryByDate(date);
        if (!inventory) return null;

        const milkPurchases = (inventory.purchases || []).filter(p => p.product === 'milk');

        const analytics = {
            contractor: {
                quantityKG: 0,
                totalCost: 0,
                avgCostPerKG: 0
            },
            market: {
                quantityKG: 0,
                totalCost: 0,
                avgCostPerKG: 0
            },
            total: {
                quantityKG: 0,
                totalCost: 0,
                weightedAvgCostPerKG: 0
            }
        };

        milkPurchases.forEach(purchase => {
            const type = purchase.purchaseType || 'contractor';

            analytics[type].quantityKG += purchase.quantityKG;
            analytics[type].totalCost += purchase.totalCost;

            analytics.total.quantityKG += purchase.quantityKG;
            analytics.total.totalCost += purchase.totalCost;
        });

        // Calculate averages
        if (analytics.contractor.quantityKG > 0) {
            analytics.contractor.avgCostPerKG = analytics.contractor.totalCost / analytics.contractor.quantityKG;
        }

        if (analytics.market.quantityKG > 0) {
            analytics.market.avgCostPerKG = analytics.market.totalCost / analytics.market.quantityKG;
        }

        if (analytics.total.quantityKG > 0) {
            analytics.total.weightedAvgCostPerKG = analytics.total.totalCost / analytics.total.quantityKG;
        }

        return analytics;
    },

    // Get weighted average milk cost for yogurt production
    getWeightedCost(date) {
        const analytics = this.getAnalytics(date);
        return analytics ? analytics.total.weightedAvgCostPerKG : 0;
    }
};
