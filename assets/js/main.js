        /* =========================================================
           INITIALISATION AU CHARGEMENT
           ========================================================= */
        window.onload = function () {
            initializeMobileNavigation();
            document.getElementById('doomsday-title').textContent = DOOMSDAY_DROP_TITLE;
            initializeEPPlayer();
            initializeCommentAuthor();
            initHeroWebGL();
            drawABWaveform();
            updateDoomsdayCountdown();
            setInterval(updateDoomsdayCountdown, 1000);
            if (window.MaketSupabase && window.MaketSupabase.isConfigured()) {
                window.MaketSupabase.ensureSession().catch(error => {
                    console.error('Impossible d’ouvrir une session anonyme:', error);
                    setCommentStatus('Likes et avis momentanément indisponibles.');
                });
            }
        };

