        /* =========================================================
           6. COMPTE À REBOURS "MODE DOOMSDAY"
           ========================================================= */
        function updateDoomsdayCountdown() {
            const target = new Date(DOOMSDAY_TARGET_DATE).getTime();
            const now = Date.now();
            const diff = Math.max(0, target - now);

            const days = Math.floor(diff / (1000 * 60 * 60 * 24));
            const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
            const minutes = Math.floor((diff / (1000 * 60)) % 60);
            const seconds = Math.floor((diff / 1000) % 60);

            document.getElementById('cd-days').textContent = String(days).padStart(2, '0');
            document.getElementById('cd-hours').textContent = String(hours).padStart(2, '0');
            document.getElementById('cd-minutes').textContent = String(minutes).padStart(2, '0');
            document.getElementById('cd-seconds').textContent = String(seconds).padStart(2, '0');
        }

        function updateDoomsdayFromUI() {
            const val = document.getElementById('admin-date-input').value;
            if (val) {
                DOOMSDAY_TARGET_DATE = val;
                updateDoomsdayCountdown();
            }
        }


