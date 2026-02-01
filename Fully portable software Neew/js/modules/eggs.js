// ===== Eggs Module - Bucket to Piece Conversion =====

const EggsModule = {
    // Add eggs purchase in crates
    addPurchase(date, data) {
        const {
            quantityBuckets, // internally using same var for Crates
            costPerBucket,
            vendor,
            conversionRate // Custom rate passed from UI
        } = data;

        const globalConfig = SettingsManager.getProductConfig('eggs');
        // Use custom rate if provided, otherwise fallback to global config
        const rate = conversionRate || globalConfig.conversionRate;

        // Convert to pieces
        const quantityPieces = quantityBuckets * rate;
        const costPerPiece = costPerBucket / rate;
        const totalCost = quantityBuckets * costPerBucket;

        // Handle Payment - Initialize as Unpaid (0)
        const finalPaid = 0;

        const purchase = {
            id: StorageManager.generateId('EGGS-PURCH'),
            product: 'eggs',
            productName: 'Eggs',
            date: date,
            time: StorageManager.formatTime(),
            vendor: vendor || 'Unknown',

            // Primary unit (Crates)
            quantityBuckets: quantityBuckets,
            costPerBucket: costPerBucket,

            // Secondary unit (Pieces)
            quantityPieces: quantityPieces,
            costPerPiece: costPerPiece,

            // Total
            totalCost: totalCost,
            paidAmt: finalPaid,
            paymentHistory: [{ date: date, amount: finalPaid }],

            // Conversion used
            conversionRate: rate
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

    // Get dual display (crates + pieces)
    getDualDisplay(pieces) {
        const config = SettingsManager.getProductConfig('eggs');
        const crates = Math.floor(pieces / config.conversionRate);
        const remainingPieces = pieces % config.conversionRate;

        return {
            crates: crates,
            pieces: pieces,
            remainingPieces: remainingPieces,
            display: `${crates} Crates + ${remainingPieces} Pieces (${pieces} total)`
        };
    },

    // Format for display
    formatStock(pieces) {
        const display = this.getDualDisplay(pieces);
        return {
            primary: `📦 ${display.crates} Crates`,
            secondary: `🥚 ${display.pieces} Pieces`,
            full: display.display
        };
    }
};
