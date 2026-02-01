// ===== Enhanced Inventory Management with Custom Units =====

const EnhancedInventoryManager = {
    currentDate: null,

    // Initialize
    initialize() {
        this.setupEventListeners();
    },

    // Show product-specific purchase form
    showProductPurchaseForm(productId) {
        // Check for Custom Category Selection
        if (productId.startsWith('CAT:')) {
            const catId = productId.split(':')[1];
            // Switch to Category Tab and select this category
            const categoryTabBtn = document.querySelector('.tab-btn[data-tab="category"]');
            if (categoryTabBtn) categoryTabBtn.click();

            if (typeof CategoryManager !== 'undefined') {
                setTimeout(() => CategoryManager.selectCategory(catId), 100);
            }

            document.getElementById('purchaseProduct').value = ''; // Reset dropdown
            return;
        }

        // Check if it's the breakfast catalog trigger
        if (productId === 'breakfast-catalog') {
            // Open breakfast catalog modal
            if (typeof BreakfastCatalogManager !== 'undefined') {
                BreakfastCatalogManager.openModal();
            }
            // Reset dropdown
            document.getElementById('purchaseProduct').value = '';
            return;
        }

        // Check if it's a breakfast category item
        const product = StorageManager.getProductById(productId);

        if (product && product.category === 'breakfast') {
            // Show breakfast purchase form for individual items
            this.showBreakfastPurchaseForm();
            return;
        }

        const config = SettingsManager.getProductConfig(productId);

        // Hide default form
        document.getElementById('defaultPurchaseForm').style.display = 'none';

        // Clear all product-specific forms
        document.querySelectorAll('.product-specific-form').forEach(form => {
            form.style.display = 'none';
        });

        // Show appropriate form based on product
        if (productId === 'milk') {
            this.showMilkPurchaseForm();
        } else if (productId === 'yogurt') {
            this.showYogurtProductionForm();
        } else if (productId === 'eggs') {
            this.showEggsPurchaseForm();
        } else if (config) {
            // For other products with config (butter, cream, etc)
            document.getElementById('defaultPurchaseForm').style.display = 'block';
        } else {
            // Fallback for products without specific config
            document.getElementById('defaultPurchaseForm').style.display = 'block';
        }
    },

    // Show breakfast purchase form
    showBreakfastPurchaseForm() {
        document.getElementById('breakfastPurchaseForm').style.display = 'block';
    },

    // Add breakfast purchase (using total cost)
    addBreakfastPurchase() {
        const itemName = document.getElementById('breakfastItemName').value;
        const quantity = parseFloat(document.getElementById('breakfastQuantity').value);
        const totalCost = parseFloat(document.getElementById('breakfastTotalCost').value);
        const supplierId = document.getElementById('breakfastPurchaseSupplier').value;

        if (!itemName || !quantity || !totalCost) {
            showToast('Please fill all required fields', 'error');
            return;
        }

        // Calculate cost per piece
        const cost = totalCost / quantity;

        // Save
        const inventory = StorageManager.getInventoryByDate(this.currentDate);
        if (inventory) {
            if (!inventory.purchases) inventory.purchases = [];

            const supplier = StorageManager.getSupplierById(supplierId);
            const purchase = {
                id: StorageManager.generateId('BRK-PURCH'),
                product: 'breakfast',
                productName: itemName,
                supplierId: supplierId,
                vendor: supplier ? supplier.name : 'Unknown',
                date: this.currentDate,
                time: StorageManager.formatTime(),
                quantity: quantity,
                cost: cost,
                totalCost: totalCost,
                paidAmt: 0,
                paymentHistory: [{ date: this.currentDate, amount: 0 }]
            };

            inventory.purchases.push(purchase);
            StorageManager.saveInventoryForDate(this.currentDate, inventory);

            showToast(`${itemName} added successfully`, 'success');
            InventoryManager.loadInventory();
            document.getElementById('breakfastPurchaseFormElement').reset();
            const modal = document.getElementById('stockEntryModal');
            if (modal) modal.style.display = 'none';

            InventoryManager.populateSupplierDropdowns(); // Re-populate to sync

            // Trigger Price Modal with per-piece cost
            this.showPriceUpdateModal('breakfast', cost);
        }
    },

    // Show milk purchase form (Mann input)
    showMilkPurchaseForm() {
        const config = SettingsManager.getProductConfig('milk');
        const form = document.getElementById('milkPurchaseForm');

        // Update conversion rate display
        document.getElementById('milkConversionRate').textContent = config.conversionRate;

        form.style.display = 'block';
    },

    // Add milk purchase
    addMilkPurchase() {
        const quantityMann = parseFloat(document.getElementById('milkQuantityMann').value);
        const purchaseType = document.querySelector('input[name="milkPurchaseType"]:checked').value;
        const costPerMann = parseFloat(document.getElementById('milkCostPerMann').value);
        const supplierId = document.getElementById('milkPurchaseSupplier').value;

        if (!quantityMann || !costPerMann || !supplierId) {
            showToast('Please fill all fields and select a supplier', 'error');
            return;
        }

        try {
            const purchase = MilkModule.addPurchase(this.currentDate, {
                quantityMann,
                purchaseType,
                costPerMann,
                supplierId
            });

            showToast(`Milk purchase added: ${purchase.quantityKG.toFixed(2)} KG`, 'success');
            InventoryManager.loadInventory();
            document.getElementById('milkPurchaseFormElement').reset();
            const modal = document.getElementById('stockEntryModal');
            if (modal) modal.style.display = 'none';

            // Trigger Price Modal
            this.showPriceUpdateModal('milk', purchase.costPerKG);

        } catch (error) {
            showToast(error.message, 'error');
        }
    },

    // Show yogurt production form
    showYogurtProductionForm() {
        const config = SettingsManager.getProductConfig('yogurt');
        const form = document.getElementById('yogurtProductionForm');

        // Update conversion rate display
        document.getElementById('yogurtConversionRate').textContent = config.conversionRate;

        // Show available milk
        const currentStock = InventoryManager.calculateCurrentStock(this.currentDate);
        document.getElementById('availableMilk').textContent = (currentStock.milk || 0).toFixed(2);

        form.style.display = 'block';
    },

    // Add yogurt production
    addYogurtProduction() {
        let milkUsedVal = parseFloat(document.getElementById('yogurtMilkUsed').value);
        const kundayyProduced = parseFloat(document.getElementById('yogurtKundayy').value);

        // Handle Unit Selection (KG vs Mann)
        const selectedUnit = document.querySelector('input[name="yogurtMilkUnit"]:checked').value;
        const conversionRate = parseFloat(document.getElementById('milkConversionRateEdit').value) || 40;

        let milkUsedKG = milkUsedVal;
        if (selectedUnit === 'mann') {
            milkUsedKG = milkUsedVal * conversionRate;
        }

        if (!milkUsedKG || !kundayyProduced) {
            showToast('Please fill all fields', 'error');
            return;
        }

        try {
            const production = YogurtModule.produceYogurt(this.currentDate, {
                milkUsedKG,
                kundayyProduced
            });

            const yogurtKG = production.output.quantityKG;
            showToast(`Yogurt produced: ${kundayyProduced} Kundayy (${yogurtKG.toFixed(2)} KG)`, 'success');
            InventoryManager.loadInventory();
            document.getElementById('yogurtProductionFormElement').reset();
            const modal = document.getElementById('stockEntryModal');
            if (modal) modal.style.display = 'none';

            this.updateYogurtUnitLabels();

            // Trigger Price Modal
            this.showPriceUpdateModal('yogurt', production.output.costPerKG);

        } catch (error) {
            showToast(error.message, 'error');
        }
    },

    // Show eggs purchase form
    showEggsPurchaseForm() {
        const form = document.getElementById('eggsPurchaseForm');
        if (form) {
            // Explicitly set display
            form.style.display = 'block';
            // Initialize calculations when form is shown
            setTimeout(() => this.updateEggsCalculations(), 100);
            console.log('Eggs purchase form displayed');
        } else {
            console.error('Eggs purchase form not found in DOM');
        }
    },

    // Add eggs purchase (using total invoice)
    addEggsPurchase() {
        const quantityBuckets = parseFloat(document.getElementById('eggsQuantityBuckets').value);
        const totalInvoice = parseFloat(document.getElementById('eggsTotalInvoice').value);
        const supplierId = document.getElementById('eggsPurchaseSupplier').value;
        const conversionRate = parseFloat(document.getElementById('eggsConversionRateEdit').value) || 30;

        if (!quantityBuckets || !totalInvoice || !supplierId) {
            showToast('Please fill all fields and select a supplier', 'error');
            return;
        }

        // Calculate cost per bucket from total invoice
        const costPerBucket = totalInvoice / quantityBuckets;

        try {
            const pieces = quantityBuckets * conversionRate;
            const supplier = StorageManager.getSupplierById(supplierId);

            const purchase = {
                id: StorageManager.generateId('EGG-PURCH'),
                product: 'eggs',
                productName: 'Fresh Eggs',
                supplierId: supplierId,
                vendor: supplier ? supplier.name : 'Unknown',
                quantityPieces: pieces,
                quantityBuckets: quantityBuckets,
                costPerBucket: totalInvoice / quantityBuckets,
                totalCost: totalInvoice,
                paidAmt: 0,
                paymentHistory: [{ date: this.currentDate, amount: 0 }],
                time: StorageManager.formatTime()
            };

            const inventory = StorageManager.getInventoryByDate(this.currentDate);
            if (inventory) {
                if (!inventory.purchases) inventory.purchases = [];
                inventory.purchases.push(purchase);
                StorageManager.saveInventoryForDate(this.currentDate, inventory);
            }

            showToast(`Eggs added: ${quantityBuckets} crates (${purchase.quantityPieces} pieces)`, 'success');
            InventoryManager.loadInventory();
            document.getElementById('eggsPurchaseFormElement').reset();
            const modal = document.getElementById('stockEntryModal');
            if (modal) modal.style.display = 'none';

            // Reset conversion rate to default for next entry
            document.getElementById('eggsConversionRateEdit').value = '30';

            // Trigger the modal with cost per piece
            this.showPriceUpdateModal('eggs', purchase.costPerPiece);

        } catch (error) {
            showToast(error.message, 'error');
        }
    },

    // Setup event listeners
    setupEventListeners() {
        // Product selection change
        const purchaseProduct = document.getElementById('purchaseProduct');
        if (purchaseProduct) {
            purchaseProduct.addEventListener('change', (e) => {
                console.log('Dropdown changed to:', e.target.value);
                this.currentDate = CalendarManager.currentDate;
                this.showProductPurchaseForm(e.target.value);
            });
            console.log('EnhancedInventoryManager: Listener attached to #purchaseProduct');
        }

        // Milk form
        const milkForm = document.getElementById('milkPurchaseFormElement');
        if (milkForm) {
            milkForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.currentDate = CalendarManager.currentDate;
                this.addMilkPurchase();
            });
        } else {
            console.warn('Milk form not found during initialization');
        }

        // Yogurt form
        const yogurtForm = document.getElementById('yogurtProductionFormElement');
        if (yogurtForm) {
            yogurtForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.currentDate = CalendarManager.currentDate;
                this.addYogurtProduction();
            });
        } else {
            console.warn('Yogurt form not found during initialization');
        }

        // Eggs form
        const eggsForm = document.getElementById('eggsPurchaseFormElement');
        if (eggsForm) {
            eggsForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.currentDate = CalendarManager.currentDate;
                this.addEggsPurchase();
            });
        } else {
            console.warn('Eggs form not found during initialization');
        }

        // Breakfast form
        const breakfastForm = document.getElementById('breakfastPurchaseFormElement');
        if (breakfastForm) {
            breakfastForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.currentDate = CalendarManager.currentDate;
                this.addBreakfastPurchase();
            });

            // Auto-calculate breakfast with margin analysis and NULL SAFETY
            const bq = document.getElementById('breakfastQuantity');
            const btc = document.getElementById('breakfastTotalCost');
            const bsp = document.getElementById('breakfastSellingPrice');
            const bcpp = document.getElementById('breakfastCostPerPiece');
            const bt = document.getElementById('breakfastTotal');
            const bmd = document.getElementById('breakfastMarginDisplay');

            const calcBreakfast = () => {
                const quantity = parseFloat(bq.value);
                const totalCost = parseFloat(btc.value);
                const sellingPrice = parseFloat(bsp ? bsp.value : 0);

                // CRITICAL: Only calculate if BOTH quantity AND totalCost have positive values
                // This prevents divide-by-zero and null errors that cause UI freezing
                if (!quantity || !totalCost || quantity <= 0 || totalCost <= 0) {
                    // Reset displays to 0 without calculating
                    if (bcpp) bcpp.textContent = '0.00';
                    if (bt) bt.textContent = '0';
                    if (bmd) bmd.textContent = '';
                    return; // Exit early - don't attempt calculation
                }

                // Now safe to calculate - both fields have valid positive values
                const costPerPiece = totalCost / quantity;

                // Update cost per piece and total
                if (bcpp) bcpp.textContent = costPerPiece.toFixed(2);
                if (bt) bt.textContent = totalCost.toFixed(0);

                // Calculate margin if selling price entered
                if (bmd) {
                    if (sellingPrice > 0 && costPerPiece > 0) {
                        const margin = ((sellingPrice - costPerPiece) / costPerPiece * 100);
                        const profit = (sellingPrice - costPerPiece) * quantity;
                        bmd.textContent = `Margin: ${margin.toFixed(1)}% | Total Profit: Rs. ${profit.toFixed(0)}`;
                        bmd.style.color = margin > 0 ? '#28a745' : '#dc3545';
                    } else {
                        bmd.textContent = '';
                    }
                }
            };

            if (bq && btc) {
                bq.addEventListener('input', calcBreakfast);
                btc.addEventListener('input', calcBreakfast);
                if (bsp) bsp.addEventListener('input', calcBreakfast);
                console.log('Breakfast auto-calculations initialized with margin analysis');
            }
        }

        // Auto-calculate displays
        this.setupAutoCalculations();
    },

    // Setup auto-calculations for conversion displays
    setupAutoCalculations() {
        // Milk: Editable conversion rate
        const conversionRateEdit = document.getElementById('milkConversionRateEdit');
        if (conversionRateEdit) {
            conversionRateEdit.addEventListener('input', () => {
                const newRate = parseFloat(conversionRateEdit.value) || 40;
                document.getElementById('milkConversionRate').textContent = newRate.toFixed(0);
                this.updateMilkCalculations();
            });
        }

        // Milk: Mann -> KG
        const milkMannInput = document.getElementById('milkQuantityMann');
        const milkCostInput = document.getElementById('milkCostPerMann');
        if (milkMannInput && milkCostInput) {
            milkMannInput.addEventListener('input', () => this.updateMilkCalculations());
            milkCostInput.addEventListener('input', () => this.updateMilkCalculations());
            console.log('Milk auto-calculations initialized');
        }

        // Yogurt: Unit toggle (Mann vs KG)
        const yogurtUnitRadios = document.querySelectorAll('input[name="yogurtMilkUnit"]');
        yogurtUnitRadios.forEach(radio => {
            radio.addEventListener('change', () => {
                this.updateYogurtUnitLabels();
                this.updateYogurtCalculations();
            });
        });

        // Yogurt: Milk input
        const yogurtMilkInput = document.getElementById('yogurtMilkUsed');
        if (yogurtMilkInput) {
            yogurtMilkInput.addEventListener('input', () => this.updateYogurtCalculations());
        }

        // Yogurt: Kundayy -> KG
        const yogurtKundayyInput = document.getElementById('yogurtKundayy');
        if (yogurtKundayyInput) {
            yogurtKundayyInput.addEventListener('input', () => this.updateYogurtKundayyCalculations());
            console.log('Yogurt auto-calculations initialized');
        }

        // Eggs: Buckets/Crates -> Pieces (Total Invoice Entry)
        const eggsBucketsInput = document.getElementById('eggsQuantityBuckets');
        const eggsTotalInput = document.getElementById('eggsTotalInvoice');
        const eggsRateInput = document.getElementById('eggsConversionRateEdit');

        if (eggsBucketsInput && eggsTotalInput && eggsRateInput) {
            eggsBucketsInput.addEventListener('input', () => this.updateEggsCalculations());
            eggsTotalInput.addEventListener('input', () => this.updateEggsCalculations());
            eggsRateInput.addEventListener('input', () => {
                const rate = parseFloat(eggsRateInput.value) || 30;
                this.updateEggsCalculations();
            });
            console.log('Eggs auto-calculations initialized');
        }

        // Initialize Price Trigger Modal
        this.setupPriceTriggerModal();
    },

    setupPriceTriggerModal() {
        const modal = document.getElementById('priceTriggerModal');
        const closeBtn = modal.querySelector('.close-modal');
        const skipBtn = document.getElementById('ptSkipBtn');
        const updateBtn = document.getElementById('ptUpdateBtn');

        const closeModal = () => {
            modal.style.display = 'none';
        };

        if (closeBtn) closeBtn.onclick = closeModal;
        if (skipBtn) skipBtn.onclick = closeModal;

        if (updateBtn) {
            updateBtn.onclick = () => {
                try {
                    const newPrice = parseFloat(document.getElementById('ptSellingPrice').value);
                    const productId = updateBtn.dataset.productId;

                    if (newPrice && productId) {
                        const config = SettingsManager.getProductConfig(productId);
                        config.sellingPrice = newPrice;
                        SettingsManager.updateProductConfig(productId, config);

                        // REFRESH POS GRID IMMEDIATELY
                        if (typeof POSManager !== 'undefined') {
                            POSManager.loadPOS(); // Reloads products with new prices
                        }

                        showToast('Selling Price updated successfully', 'success');
                        closeModal();
                    }
                } catch (error) {
                    console.error('Price update error:', error);
                    showToast('Error updating price: ' + error.message, 'error');
                    closeModal(); // Ensure modal closes even on error
                }
            };
        }

        window.onclick = (event) => {
            if (event.target == modal) {
                closeModal();
            }
        };

        // Populate dropdown with specific items + Custom Categories
        this.populateEnhancedDropdown();
    },

    // Populate Dropdown with Filtered Items + Custom Categories
    populateEnhancedDropdown() {
        // Base items user requested
        const baseItems = [
            { id: 'milk', name: 'Fresh Milk', unit: 'Mann' },
            { id: 'yogurt', name: 'Yogurt', unit: 'Kundayy' },
            { id: 'eggs', name: 'Eggs', unit: 'Crates' }
        ];

        let options = '<option value="">Select Product...</option>';

        // Add Base Items
        baseItems.forEach(item => {
            options += `<option value="${item.id}">${item.name} (${item.unit})</option>`;
        });

        // Add Custom Categories (from CategoryManager/Storage)
        const customCats = StorageManager.getData('dairy_custom_categories') || [];
        if (customCats.length > 0) {
            options += '<optgroup label="Custom Categories">';
            customCats.forEach(cat => {
                // Use category ID as value, but handle in showProductPurchaseForm
                options += `<option value="CAT:${cat.id}">${cat.name}</option>`;
            });
            options += '</optgroup>';
        }

        // Add Breakfast Catalog Option (if needed, user said "remove for now" but let's keep it hidden if they change mind, or just omit)
        // options += '<option value="breakfast-catalog">🍞 Breakfast Items</option>';

        const dropdown = document.getElementById('purchaseProduct');
        if (dropdown) dropdown.innerHTML = options;
    },

    showPriceUpdateModal(productId, newCost) {
        const modal = document.getElementById('priceTriggerModal');
        const config = SettingsManager.getProductConfig(productId);

        document.getElementById('ptNewCost').textContent = newCost.toFixed(2);

        let unit = 'KG'; // Default
        if (productId === 'eggs') unit = 'Egg';
        // You might want fully dynamic unit names from config here

        document.getElementById('ptUnit').textContent = unit;
        document.getElementById('ptSellingPrice').value = config.sellingPrice;

        document.getElementById('ptUpdateBtn').dataset.productId = productId;

        modal.style.display = 'flex';
    },

    // Update yogurt form labels based on unit selection
    updateYogurtUnitLabels() {
        const selectedUnit = document.querySelector('input[name="yogurtMilkUnit"]:checked').value;
        const label = document.getElementById('yogurtMilkLabel');
        const convertedLabel = document.getElementById('yogurtConvertedLabel');
        const hint = document.getElementById('yogurtMilkHint');

        if (selectedUnit === 'mann') {
            label.textContent = 'Milk Used (Mann):';
            convertedLabel.textContent = '= KG:';
            hint.textContent = 'Will convert to KG and deduct from stock';
        } else {
            label.textContent = 'Milk Used (KG):';
            convertedLabel.textContent = '= Mann:';
            hint.textContent = 'This will be deducted from milk stock';
        }
    },

    // Update milk calculations
    updateMilkCalculations() {
        const mann = parseFloat(document.getElementById('milkQuantityMann').value) || 0;
        const costPerMann = parseFloat(document.getElementById('milkCostPerMann').value) || 0;
        const conversionRate = parseFloat(document.getElementById('milkConversionRateEdit').value) || 40;

        const kg = mann * conversionRate;
        const costPerKG = mann > 0 ? costPerMann / conversionRate : 0;
        const total = mann * costPerMann;

        document.getElementById('milkCalculatedKG').value = kg.toFixed(2);
        document.getElementById('milkCalculatedCostPerKG').value = costPerKG.toFixed(2);
        document.getElementById('milkCalculatedTotal').textContent = total.toFixed(0);
    },

    // Update yogurt milk calculations
    updateYogurtCalculations() {
        const milkUsed = parseFloat(document.getElementById('yogurtMilkUsed').value) || 0;
        const selectedUnit = document.querySelector('input[name="yogurtMilkUnit"]:checked').value;
        // Use the same conversion rate as defined in milk form, default to 40
        const conversionRate = parseFloat(document.getElementById('milkConversionRateEdit').value) || 40;

        let converted;
        if (selectedUnit === 'mann') {
            // Mann to KG
            converted = milkUsed * conversionRate;
        } else {
            // KG to Mann
            converted = milkUsed / conversionRate;
        }

        document.getElementById('yogurtMilkConverted').value = converted.toFixed(2);
        this.updateYieldDisplay();
    },

    // Update yogurt kundayy calculations
    updateYogurtKundayyCalculations() {
        const kundayy = parseFloat(document.getElementById('yogurtKundayy').value) || 0;
        const config = SettingsManager.getProductConfig('yogurt');

        const kg = kundayy * config.conversionRate;

        document.getElementById('yogurtCalculatedKG').value = kg.toFixed(2);
        this.updateYieldDisplay();
    },

    // Update Yield Factor Display
    updateYieldDisplay() {
        // Get Milk Used in KG
        let milkKG = 0;
        const milkInput = parseFloat(document.getElementById('yogurtMilkUsed').value) || 0;
        const unit = document.querySelector('input[name="yogurtMilkUnit"]:checked').value;
        const milkConversion = parseFloat(document.getElementById('milkConversionRateEdit').value) || 40;

        if (unit === 'mann') {
            milkKG = milkInput * milkConversion;
        } else {
            milkKG = milkInput;
        }

        // Get Yogurt Produced in KG
        const kundayy = parseFloat(document.getElementById('yogurtKundayy').value) || 0;
        const yogurtConfig = SettingsManager.getProductConfig('yogurt');
        const yogurtKG = kundayy * yogurtConfig.conversionRate;

        // Calculate Factor
        let factor = 0;
        if (yogurtKG > 0) {
            factor = milkKG / yogurtKG;
        }

        // Update UI
        const factorEl = document.getElementById('yogurtYieldFactor');
        const factorSmallEl = document.getElementById('yogurtYieldFactorSmall');

        if (factorEl) factorEl.textContent = factor.toFixed(2);
        if (factorSmallEl) factorSmallEl.textContent = factor.toFixed(2);
    },

    // Update eggs calculations (Total Invoice → Cost per Crate & Cost per Egg)
    updateEggsCalculations() {
        const buckets = parseFloat(document.getElementById('eggsQuantityBuckets').value) || 0;
        const totalInvoice = parseFloat(document.getElementById('eggsTotalInvoice').value) || 0;
        const rate = parseFloat(document.getElementById('eggsConversionRateEdit').value) || 30;

        // NULL SAFETY: Prevent divide-by-zero errors
        const pieces = buckets * rate;
        const costPerBucket = buckets > 0 ? totalInvoice / buckets : 0;
        const costPerPiece = pieces > 0 ? totalInvoice / pieces : 0;

        // Update UI - using textContent for spans
        const piecesEl = document.getElementById('eggsCalculatedPieces');
        const costPerBucketEl = document.getElementById('eggsCalculatedCostPerBucket');
        const costPerPieceEl = document.getElementById('eggsCalculatedCostPerPiece');

        if (piecesEl) piecesEl.textContent = pieces.toFixed(0);
        if (costPerBucketEl) costPerBucketEl.textContent = costPerBucket.toFixed(2);
        if (costPerPieceEl) costPerPieceEl.textContent = costPerPiece.toFixed(2);
    }
};
