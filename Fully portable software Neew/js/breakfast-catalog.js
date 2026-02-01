// ===== Breakfast Items Catalog Management =====

const BreakfastCatalogManager = {
    STORAGE_KEY: 'dairy_breakfast_items',

    // Initialize
    initialize() {
        this.setupModalEventListeners();
        this.loadBreakfastItems();
    },

    // Get breakfast items from localStorage
    getBreakfastItems() {
        const items = localStorage.getItem(this.STORAGE_KEY);
        return items ? JSON.parse(items) : [];
    },

    // Save breakfast items to localStorage
    saveBreakfastItems(items) {
        localStorage.setItem(this.STORAGE_KEY, JSON.stringify(items));
        // Also update the main products list
        this.syncWithProductsList();
    },

    // Sync breakfast items with main products list
    syncWithProductsList() {
        const breakfastItems = this.getBreakfastItems();
        const products = StorageManager.getProducts();

        // Remove old breakfast items from products
        const nonBreakfastProducts = products.filter(p => p.category !== 'breakfast');

        // Add current breakfast items
        breakfastItems.forEach(item => {
            nonBreakfastProducts.push({
                id: item.id,
                name: item.name,
                unit: 'piece',
                sellingPrice: item.sellingPrice,
                costPrice: item.sellingPrice * 0.7, // Default 30% margin
                category: 'breakfast'
            });
        });

        StorageManager.saveData('dairy_products', nonBreakfastProducts);
    },

    // Open the breakfast catalog modal
    openModal() {
        const modal = document.getElementById('breakfastCatalogModal');
        modal.classList.add('active');
        this.renderBreakfastItems();
    },

    // Close the modal
    closeModal() {
        const modal = document.getElementById('breakfastCatalogModal');
        modal.classList.remove('active');
    },

    // Render breakfast items list
    renderBreakfastItems() {
        const items = this.getBreakfastItems();
        const container = document.getElementById('breakfastItemsList');

        if (items.length === 0) {
            container.innerHTML = '<p class="placeholder-text">No breakfast items yet. Add your first item above.</p>';
            return;
        }

        let html = `
            <table style="width: 100%; border-collapse: collapse;">
                <thead>
                    <tr style="background-color: #f5f5f5; text-align: left;">
                        <th style="padding: 8px; border-bottom: 2px solid #ddd;">Item Name</th>
                        <th style="padding: 8px; border-bottom: 2px solid #ddd;">Company</th>
                        <th style="padding: 8px; border-bottom: 2px solid #ddd;">Selling Price</th>
                        <th style="padding: 8px; border-bottom: 2px solid #ddd; text-align: center;">Action</th>
                    </tr>
                </thead>
                <tbody>
        `;

        items.forEach(item => {
            html += `
                <tr style="border-bottom: 1px solid #eee;">
                    <td style="padding: 8px;">${item.name}</td>
                    <td style="padding: 8px;">${item.company || 'N/A'}</td>
                    <td style="padding: 8px;">Rs. ${item.sellingPrice.toFixed(2)} / piece</td>
                    <td style="padding: 8px; text-align: center;">
                        <button class="btn-icon delete-btn" onclick="BreakfastCatalogManager.deleteItem('${item.id}')" title="Delete Item">🗑️</button>
                    </td>
                </tr>
            `;
        });

        html += '</tbody></table>';
        container.innerHTML = html;
    },

    // Add new breakfast item
    addItem(name, sellingPrice, company) {
        const items = this.getBreakfastItems();

        // Check for duplicates
        if (items.some(item => item.name.toLowerCase() === name.toLowerCase())) {
            showToast('Item already exists in catalog', 'warning');
            return false;
        }

        const newItem = {
            id: `breakfast-${Date.now()}`,
            name: name,
            company: company || '',
            sellingPrice: parseFloat(sellingPrice),
            createdAt: new Date().toISOString()
        };

        items.push(newItem);
        this.saveBreakfastItems(items);
        this.renderBreakfastItems();
        showToast(`${name} from ${company || 'supplier'} added to breakfast catalog`, 'success');

        // Reload inventory to update dropdowns
        if (typeof InventoryManager !== 'undefined' && InventoryManager.loadInventory) {
            InventoryManager.loadInventory();
        }

        return true;
    },

    // Delete breakfast item
    deleteItem(itemId) {
        if (!confirm('Are you sure you want to delete this item from your catalog?')) {
            return;
        }

        const items = this.getBreakfastItems();
        const filtered = items.filter(item => item.id !== itemId);

        this.saveBreakfastItems(filtered);
        this.renderBreakfastItems();
        showToast('Item deleted from catalog', 'success');

        // Reload inventory to update dropdowns
        if (typeof InventoryManager !== 'undefined' && InventoryManager.loadInventory) {
            InventoryManager.loadInventory();
        }
    },

    // Setup modal event listeners
    setupModalEventListeners() {
        // Modal close buttons
        const modal = document.getElementById('breakfastCatalogModal');
        const closeButtons = modal.querySelectorAll('.modal-close');

        closeButtons.forEach(btn => {
            btn.addEventListener('click', () => this.closeModal());
        });

        // Close on outside click
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                this.closeModal();
            }
        });

        // Real-time Cost Calculation
        const qtyInput = document.getElementById('newBreakfastQuantity');
        const billInput = document.getElementById('newBreakfastTotalBill');
        const costDisplay = document.getElementById('costCalculationDisplay');
        const costSpan = document.getElementById('calcCostPerPiece');

        const calculateCost = () => {
            const qty = parseFloat(qtyInput.value) || 0;
            const bill = parseFloat(billInput.value) || 0;

            if (qty > 0 && bill > 0) {
                const cost = bill / qty;
                costSpan.textContent = cost.toFixed(2);
                costDisplay.style.display = 'block';
            } else {
                costDisplay.style.display = 'none';
            }
        };

        if (qtyInput && billInput) {
            qtyInput.addEventListener('input', calculateCost);
            billInput.addEventListener('input', calculateCost);
        }

        // Add item form submission
        const addForm = document.getElementById('addBreakfastItemForm');
        if (addForm) {
            addForm.addEventListener('submit', (e) => {
                e.preventDefault();
                const name = document.getElementById('newBreakfastItemName').value.trim();
                const company = document.getElementById('newBreakfastItemCompany').value.trim();
                const quantity = parseFloat(document.getElementById('newBreakfastQuantity').value);
                const totalBill = parseFloat(document.getElementById('newBreakfastTotalBill').value);
                const sellingPrice = parseFloat(document.getElementById('newBreakfastItemPrice').value);

                if (name && quantity > 0 && totalBill > 0 && sellingPrice > 0) {
                    const costPrice = totalBill / quantity;

                    // 1. Update/Add to Catalog
                    this.addItem(name, sellingPrice, company);

                    // 2. Add Stock Purchase Record
                    if (typeof InventoryManager !== 'undefined') {
                        InventoryManager.addBreakfastStockPurchase({
                            name, company, quantity, totalBill, costPrice
                        });
                    }

                    addForm.reset();
                    costDisplay.style.display = 'none';
                } else {
                    showToast('Please fill all fields correctly', 'error');
                }
            });
        }
    },

    // Load initial breakfast items
    loadBreakfastItems() {
        // Initialize with some default items if empty
        const items = this.getBreakfastItems();
        if (items.length === 0) {
            const defaultItems = [
                { id: 'breakfast-bread', name: 'Bread', sellingPrice: 60 },
                { id: 'breakfast-rusk', name: 'Rusk', sellingPrice: 50 }
            ];
            this.saveBreakfastItems(defaultItems);
        } else {
            // Just sync existing items
            this.syncWithProductsList();
        }
    }
};

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    BreakfastCatalogManager.initialize();
});
