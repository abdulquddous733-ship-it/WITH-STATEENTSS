// ===== Calendar Navigation Module =====

const CalendarManager = {
    currentDate: null,
    calendarDate: null, // For calendar modal view

    // Initialize calendar
    initialize() {
        this.currentDate = StorageManager.formatDate();
        this.calendarDate = new Date(this.currentDate);
        this.updateDateDisplay();
        this.setupEventListeners();
    },

    // Update date display across the app
    updateDateDisplay() {
        const formatted = StorageManager.formatDisplayDate(this.currentDate);
        const headerDisp = document.getElementById('dateDisplay');
        const dashDisp = document.getElementById('activeDateDisplay');

        if (headerDisp) headerDisp.textContent = formatted;
        if (dashDisp) dashDisp.textContent = formatted;

        this.updateDashboardStats();
    },

    // Refresh real-time KPIs in the dashboard bar
    updateDashboardStats() {
        if (typeof BusinessLogicManager === 'undefined') return;

        const stats = BusinessLogicManager.getDailyDuality(this.currentDate);
        const dashCash = document.getElementById('dashTodayCash');
        const dashPending = document.getElementById('dashPendingBills');

        if (dashCash) dashCash.textContent = `Rs. ${stats.cash.net.toLocaleString()}`;

        // Calculate total pending bills for today
        const inventory = StorageManager.getInventoryByDate(this.currentDate);
        let pending = 0;
        if (inventory && inventory.purchases) {
            pending = inventory.purchases.filter(p => (p.totalCost - (p.paidAmt || 0)) > 0).length;
        }
        if (dashPending) dashPending.textContent = pending;
    },

    // Navigate to specific date
    navigateToDate(dateStr) {
        this.currentDate = dateStr;
        this.updateDateDisplay();

        // Ensure inventory exists for this date
        let inventory = StorageManager.getInventoryByDate(dateStr);
        if (!inventory) {
            // Check if we should auto-rollover from previous day
            const prevDate = RolloverManager.getPreviousDate(dateStr);
            const prevInventory = StorageManager.getInventoryByDate(prevDate);

            if (prevInventory && prevInventory.isRolledOver) {
                // Previous day already rolled over, use its closing as opening
                inventory = {
                    date: dateStr,
                    openingStock: { ...prevInventory.closingStock },
                    purchases: [],
                    production: [],
                    closingStock: {},
                    isRolledOver: false,
                    dayEndTime: null
                };
                StorageManager.saveInventoryForDate(dateStr, inventory);
            } else {
                // Create fresh inventory
                inventory = StorageManager.createInventoryForDate(dateStr);
            }
        }

        // Refresh all tabs
        if (typeof InventoryManager !== 'undefined') InventoryManager.loadInventory();
        if (typeof POSManager !== 'undefined') POSManager.loadTransactions();
        if (typeof ReportsManager !== 'undefined') ReportsManager.loadDailySummary();

        // Notify all modules that the active date has changed
        document.dispatchEvent(new CustomEvent('data-synced', { detail: { key: 'calendar_date' } }));
    },

    // Navigate to previous day
    previousDay() {
        const date = new Date(this.currentDate);
        date.setDate(date.getDate() - 1);
        this.navigateToDate(StorageManager.formatDate(date));
    },

    // Navigate to next day
    nextDay() {
        const date = new Date(this.currentDate);
        date.setDate(date.getDate() + 1);
        const nextDate = StorageManager.formatDate(date);
        const today = StorageManager.formatDate();

        // Don't allow navigation beyond today
        if (nextDate > today) {
            showToast('Cannot navigate to future dates', 'warning');
            return;
        }

        this.navigateToDate(nextDate);
    },

    // Navigate to today
    goToToday() {
        this.navigateToDate(StorageManager.formatDate());
    },

    // Show calendar modal
    showCalendar() {
        this.renderCalendar();
        document.getElementById('calendarModal').classList.add('active');
    },

    // Hide calendar modal
    hideCalendar() {
        document.getElementById('calendarModal').classList.remove('active');
    },

    // Render calendar grid
    renderCalendar() {
        const year = this.calendarDate.getFullYear();
        const month = this.calendarDate.getMonth();

        const firstDay = new Date(year, month, 1);
        const lastDay = new Date(year, month + 1, 0);
        const daysInMonth = lastDay.getDate();
        const startingDayOfWeek = firstDay.getDay();

        const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
            'July', 'August', 'September', 'October', 'November', 'December'];

        let html = `
            <div class="calendar-header">
                <button class="calendar-nav" id="prevMonth">◀</button>
                <h3>${monthNames[month]} ${year}</h3>
                <button class="calendar-nav" id="nextMonth">▶</button>
            </div>
            <div class="calendar-grid">
                <div class="calendar-day-name">Sun</div>
                <div class="calendar-day-name">Mon</div>
                <div class="calendar-day-name">Tue</div>
                <div class="calendar-day-name">Wed</div>
                <div class="calendar-day-name">Thu</div>
                <div class="calendar-day-name">Fri</div>
                <div class="calendar-day-name">Sat</div>
        `;

        // Empty cells before first day
        for (let i = 0; i < startingDayOfWeek; i++) {
            html += '<div class="calendar-day empty"></div>';
        }

        // Days of month
        const today = StorageManager.formatDate();
        for (let day = 1; day <= daysInMonth; day++) {
            const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const isToday = dateStr === today;
            const isSelected = dateStr === this.currentDate;
            const isFuture = dateStr > today;
            const hasActivity = StorageManager.getInventoryByDate(dateStr) || StorageManager.getSalesByDate(dateStr).length > 0;

            let classes = 'calendar-day';
            if (isToday) classes += ' today';
            if (isSelected) classes += ' selected';
            if (isFuture) classes += ' future';
            if (hasActivity) classes += ' has-activity';

            html += `<div class="${classes}" data-date="${dateStr}">${day}</div>`;
        }

        html += '</div>';

        document.getElementById('calendarView').innerHTML = html;

        // Add event listeners
        document.querySelectorAll('.calendar-day:not(.empty):not(.future)').forEach(day => {
            day.addEventListener('click', () => {
                const date = day.dataset.date;
                this.navigateToDate(date);
                this.hideCalendar();
            });
        });

        document.getElementById('prevMonth').addEventListener('click', () => {
            this.calendarDate.setMonth(this.calendarDate.getMonth() - 1);
            this.renderCalendar();
        });

        document.getElementById('nextMonth').addEventListener('click', () => {
            this.calendarDate.setMonth(this.calendarDate.getMonth() + 1);
            this.renderCalendar();
        });
    },

    // Setup event listeners
    setupEventListeners() {
        const attachListener = (id, event, callback) => {
            const el = document.getElementById(id);
            if (el) el.addEventListener(event, callback);
        };

        attachListener('prevDay', 'click', () => this.previousDay());
        attachListener('nextDay', 'click', () => this.nextDay());
        attachListener('todayBtn', 'click', () => this.goToToday());
        attachListener('calendarBtn', 'click', () => this.showCalendar());

        // Close calendar modal
        document.querySelectorAll('#calendarModal .modal-close').forEach(btn => {
            btn.addEventListener('click', () => this.hideCalendar());
        });

        // Close on outside click
        document.getElementById('calendarModal').addEventListener('click', (e) => {
            if (e.target.id === 'calendarModal') {
                this.hideCalendar();
            }
        });

        // Auto-refresh dashboard stats when any data changes
        document.addEventListener('data-synced', () => {
            this.updateDashboardStats();
        });
    }
};
