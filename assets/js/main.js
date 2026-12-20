        /* =========================================================
           INITIALISATION AU CHARGEMENT
           ========================================================= */
        window.onload = function () {
            document.getElementById('doomsday-title').textContent = DOOMSDAY_DROP_TITLE;
            initializeEPPlayer();
            initHeroWebGL();
            drawABWaveform();
            updateDoomsdayCountdown();
            setInterval(updateDoomsdayCountdown, 1000);
        };

