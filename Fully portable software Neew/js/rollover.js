// ===== Automated Daily Rollover Module =====

const RolloverManager = {
    // Check if day needs rollover
    needsRollover(date) {
        const inventory = StorageManager.getInventoryByDate(date);
        return inventory && !inventory.isRolledOver && inventory.dayEndTime;
    },

    // Perform rollover from one date to next
    performRollover(fromDate, toDate) {
        const fromInventory = StorageManager.getInventoryByDate(fromDate);

        if (!fromInventory) {
            console.error('No inventory found for', fromDate);
            return false;
        }

        // Calculate closing stock for fromDate
        const closingStock = InventoryManager.calculateCurrentStock(fromDate);

        // Update fromDate inventory with closing stock and mark as rolled over
        fromInventory.closingStock = closingStock;
        fromInventory.isRolledOver = true;
        fromInventory.dayEndTime = fromInventory.dayEndTime || StorageManager.formatTime();
        StorageManager.saveInventoryForDate(fromDate, fromInventory);

        // Check if toDate inventory already exists
        let toInventory = StorageManager.getInventoryByDate(toDate);

        if (!toInventory) {
            // Create new inventory for toDate with opening = fromDate closing
            toInventory = {
                date: toDate,
                openingStock: { ...closingStock },
                purchases: [],
                production: [],
                closingStock: {},
                isRolledOver: false,
                dayEndTime: null
            };
        } else {
            // Update existing inventory's opening stock
            toInventory.openingStock = { ...closingStock };
        }

        StorageManager.saveInventoryForDate(toDate, toInventory);

        console.log(`✓ Rolled over from ${fromDate} to ${toDate}`);
        return true;
    },

    // End day and trigger rollover
    endDay(date) {
        const inventory = StorageManager.getInventoryByDate(date);

        if (!inventory) {
            showToast('No inventory data for this date', 'error');
            return false;
        }

        if (inventory.isRolledOver) {
            showToast('Day already ended and rolled over', 'warning');
            return false;
        }

        // Mark as day ended
        inventory.dayEndTime = StorageManager.formatTime();
        StorageManager.saveInventoryForDate(date, inventory);

        // Perform rollover to next day
        const nextDate = this.getNextDate(date);
        const success = this.performRollover(date, nextDate);

        if (success) {
            showToast(`Day ended successfully. Stock rolled over to ${nextDate}`, 'success');
            return true;
        } else {
            showToast('Error during rollover', 'error');
            return false;
        }
    },

    // Auto-check for midnight rollover
    autoCheckRollover() {
        const now = new Date();
        const hours = now.getHours();
        const minutes = now.getMinutes();

        // Check if it's 11:59 PM
        if (hours === 23 && minutes === 59) {
            const today = StorageManager.formatDate();
            const inventory = StorageManager.getInventoryByDate(today);

            if (inventory && !inventory.isRolledOver) {
                console.log('Auto-rollover triggered at 11:59 PM');
                this.endDay(today);
            }
        }
    },

    // Start auto-rollover checker (runs every minute)
    startAutoRollover() {
        // Check immediately
        this.autoCheckRollover();

        // Then check every minute
        setInterval(() => {
            this.autoCheckRollover();
        }, 60000); // 60 seconds
    },

    // Get next date
    getNextDate(dateStr) {
        const date = new Date(dateStr);
        date.setDate(date.getDate() + 1);
        return StorageManager.formatDate(date);
    },

    // Get previous date
    getPreviousDate(dateStr) {
        const date = new Date(dateStr);
        date.setDate(date.getDate() - 1);
        return StorageManager.formatDate(date);
    }
};
