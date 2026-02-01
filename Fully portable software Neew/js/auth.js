// ===== Authentication Module =====

const AuthManager = {
    // Login user
    login(username, password) {
        const user = StorageManager.getUserByUsername(username);

        if (!user) {
            return { success: false, message: 'User not found' };
        }

        if (user.password !== password) {
            return { success: false, message: 'Invalid password' };
        }

        if (!user.isActive) {
            return { success: false, message: 'Account is deactivated' };
        }

        // Store current user (without password)
        const userSession = {
            id: user.id,
            username: user.username,
            name: user.name,
            role: user.role,
            permissions: user.permissions
        };

        StorageManager.setCurrentUser(userSession);
        return { success: true, user: userSession };
    },

    // Logout user
    logout() {
        StorageManager.clearCurrentUser();
    },

    // Get current logged-in user
    getCurrentUser() {
        return StorageManager.getCurrentUser();
    },

    // Check if user is logged in
    isLoggedIn() {
        return this.getCurrentUser() !== null;
    },

    // Check if user has permission
    hasPermission(permission) {
        const user = this.getCurrentUser();
        if (!user) return false;
        if (user.role === 'admin') return true; // Admin has all permissions
        return user.permissions.includes(permission);
    },

    // Require login
    requireLogin() {
        if (!this.isLoggedIn()) {
            this.showLoginScreen();
            return false;
        }
        return true;
    },

    // Show login screen
    showLoginScreen() {
        document.getElementById('loginScreen').style.display = 'flex';
        document.getElementById('mainApp').style.display = 'none';
    },

    // Show main app
    showMainApp() {
        document.getElementById('loginScreen').style.display = 'none';
        document.getElementById('mainApp').style.display = 'flex';
    }
};
