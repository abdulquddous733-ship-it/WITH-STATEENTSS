// ===== Global Rate Sheet Manager =====
// Allows modifying selling prices for all products on the fly

const RatesManager = {
    initialize() {
        this.renderRateSheetModal();
        this.setupEventListeners();
    },

    setupEventListeners() {
        // Toggle Rate Sheet
        document.getElementById('openRatesBtn')?.addEventListener('click', () => {
            document.getElementById('ratesModal').style.display = 'block';
            this.loadCurrentRates();
        });

        document.getElementById('closeRatesModal')?.addEventListener('click', () => {
            document.getElementById('ratesModal').style.display = 'none';
        });

        document.getElementById('ratesForm')?.addEventListener('submit', (e) => {
            e.preventDefault();
            this.saveRates();
        });
    },

    renderRateSheetModal() {
        // Ensure modal exists in DOM
        if (!document.getElementById('ratesModal')) {
            const modalHtml = `
            <div id="ratesModal" class="modal">
                <div class="modal-content" style="max-width: 500px;">
                    <div class="modal-header">
                        <h3>📈 Global Price Rate Sheet</h3>
                        <button class="modal-close" id="closeRatesModal">&times;</button>
                    </div>
                    <form id="ratesForm">
                        <div id="ratesList" style="display:grid; gap:15px; margin-bottom:20px;"></div>
                        <div class="form-actions">
                            <button type="submit" class="btn-primary btn-block">Update All Prices</button>
                        </div>
                    </form>
                </div>
            </div>`;
            document.body.insertAdjacentHTML('beforeend', modalHtml);
        }
    },

    loadCurrentRates() {
        const container = document.getElementById('ratesList');
        if (!container) return;

        const products = StorageManager.getProducts();
        let html = '';

        products.forEach(p => {
            html += `
            <div class="rate-item" style="display:flex; justify-content:space-between; align-items:center; padding:10px; background:#f7fafc; border:1px solid #e2e8f0; border-radius:8px;">
                <div>
                    <div style="font-weight:bold; color:#2d3748;">${p.name}</div>
                    <div style="font-size:0.8em; color:#718096;">Current: Rs. ${p.sellingPrice} / ${p.unit}</div>
                </div>
                <div style="display:flex; align-items:center; gap:8px;">
                    <label style="font-size:0.8em; font-weight:bold;">New Price:</label>
                    <input type="number" name="rate_${p.id}" value="${p.sellingPrice}" step="0.01" min="0" 
                           style="width:100px; padding:5px; border:2px solid #4a90e2; border-radius:6px; font-weight:bold;">
                </div>
            </div>`;
        });

        container.innerHTML = html;
    },

    saveRates() {
        const products = StorageManager.getProducts();
        const inputs = document.querySelectorAll('#ratesForm input[type="number"]');
        let updatedCount = 0;

        inputs.forEach(inp => {
            const productId = inp.name.replace('rate_', '');
            const newPrice = parseFloat(inp.value);
            const product = products.find(p => p.id === productId);

            if (product && !isNaN(newPrice) && newPrice !== product.sellingPrice) {
                product.sellingPrice = newPrice;

                // Also update settings config if applicable (for milk/eggs special logic)
                if (typeof SettingsManager !== 'undefined') {
                    const config = SettingsManager.getProductConfig(productId);
                    if (config) {
                        config.sellingPrice = newPrice;
                        SettingsManager.updateProductConfig(productId, config);
                    }
                }
                updatedCount++;
            }
        });

        if (updatedCount > 0) {
            StorageManager.saveData('dairy_products', products);
            showToast(`Updated prices for ${updatedCount} products!`, 'success');
            document.getElementById('ratesModal').style.display = 'none';

            // Refresh POS if active
            if (typeof POSManager !== 'undefined') POSManager.renderProducts();
        } else {
            showToast('No changes made.', 'info');
        }
    }
};
