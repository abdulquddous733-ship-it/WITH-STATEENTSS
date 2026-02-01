// ===== Yogurt Production Module - Kundayy Conversion & Milk Consumption =====

const YogurtModule = {
    // Record yogurt production
    produceYogurt(date, data) {
        const {
            milkUsedKG,
            kundayyProduced
        } = data;

        const yogurtConfig = SettingsManager.getProductConfig('yogurt');

        // Check milk availability
        const currentStock = InventoryManager.calculateCurrentStock(date);
        if (currentStock.milk < milkUsedKG) {
            throw new Error(`Insufficient milk stock. Available: ${currentStock.milk} KG`);
        }

        // Convert Kundayy to KG
        const yogurtKG = kundayyProduced * yogurtConfig.conversionRate;

        // Calculate Yield Factor (Milk Used / Yogurt Produced)
        // e.g., 80kg Milk / 50kg Yogurt = 1.6 Factor
        const yieldFactor = yogurtKG > 0 ? milkUsedKG / yogurtKG : 0;

        // Get milk cost and calculate Yogurt Cost
        const milkCost = MilkModule.getWeightedCost(date);
        // Cost of Yogurt = Milk Cost * Factor
        const yogurtCostPerKG = milkCost * yieldFactor;

        const production = {
            id: StorageManager.generateId('YOGURT-PROD'),
            product: 'yogurt',
            productName: 'Yogurt',
            date: date,
            time: StorageManager.formatTime(),

            // Input (Milk consumption)
            input: {
                product: 'milk',
                quantityKG: milkUsedKG,
                costPerKG: milkCost,
                totalCost: milkUsedKG * milkCost
            },

            // Output (Yogurt production)
            output: {
                product: 'yogurt',
                kundayy: kundayyProduced,
                quantityKG: yogurtKG,
                costPerKG: yogurtCostPerKG,
                totalValue: yogurtKG * yogurtCostPerKG,
                yieldFactor: yieldFactor
            },

            // Conversion used
            conversionRate: yogurtConfig.conversionRate
        };

        // Save production record
        const inventory = StorageManager.getInventoryByDate(date);
        if (inventory) {
            // Add to production array
            if (!inventory.production) {
                inventory.production = [];
            }
            inventory.production.push(production);

            // Create a "virtual purchase" to deduct milk
            const milkDeduction = {
                id: StorageManager.generateId('MILK-DEDUCT'),
                product: 'milk',
                productName: 'Milk (Used for Yogurt)',
                quantityKG: -milkUsedKG, // Negative to deduct
                costPerKG: milkCost,
                totalCost: 0,
                isDeduction: true,
                relatedProduction: production.id,
                time: StorageManager.formatTime()
            };
            if (!inventory.purchases) inventory.purchases = [];
            inventory.purchases.push(milkDeduction);

            StorageManager.saveInventoryForDate(date, inventory);
        }

        return production;
    },

    // Get production history
    getProductionHistory(date) {
        const inventory = StorageManager.getInventoryByDate(date);
        if (!inventory || !inventory.production) return [];

        return inventory.production.filter(p => p.product === 'yogurt');
    },

    // Calculate total yogurt produced
    getTotalProduced(date) {
        const history = this.getProductionHistory(date);
        return history.reduce((sum, p) => sum + p.output.quantityKG, 0);
    }
};
