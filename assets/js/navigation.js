        /* =========================================================
           2. NAVIGATION ENTRE LES 3 VUES
           ========================================================= */
        function switchView(viewName) {
            document.querySelectorAll('.view-section').forEach(el => el.classList.remove('active'));
            document.getElementById(`view-${viewName}`).classList.add('active');

            document.querySelectorAll('.nav-link').forEach(btn => {
                btn.classList.remove('text-mk-orange', 'border-b-2', 'border-mk-orange');
                btn.classList.add('text-mk-paper');
            });
            const activeBtn = document.querySelector(`[data-nav="${viewName}"]`);
            if (activeBtn) {
                activeBtn.classList.add('text-mk-orange', 'border-b-2', 'border-mk-orange');
                activeBtn.classList.remove('text-mk-paper');
            }
            setHeroWebGLActive(viewName === 'home');
            setEPVisualizerActive(viewName === 'ep');
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }


