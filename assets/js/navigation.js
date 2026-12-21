        /* =========================================================
           2. NAVIGATION ENTRE LES 3 VUES
           ========================================================= */
        function switchView(viewName) {
            closeMobileMenu();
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

        function openMobileMenu() {
            const menu = document.getElementById('mobile-menu');
            const toggle = document.getElementById('mobile-menu-toggle');
            if (!menu || !toggle) return;
            menu.classList.add('is-open');
            menu.setAttribute('aria-hidden', 'false');
            toggle.setAttribute('aria-expanded', 'true');
            document.body.classList.add('menu-open');
            if (typeof setEPVisualizerActive === 'function') setEPVisualizerActive(false);
            if (typeof setHeroWebGLActive === 'function') setHeroWebGLActive(false);
            const firstLink = menu.querySelector('button');
            if (firstLink) firstLink.focus();
        }

        function closeMobileMenu() {
            const menu = document.getElementById('mobile-menu');
            const toggle = document.getElementById('mobile-menu-toggle');
            if (!menu || !toggle) return;
            menu.classList.remove('is-open');
            menu.setAttribute('aria-hidden', 'true');
            toggle.setAttribute('aria-expanded', 'false');
            document.body.classList.remove('menu-open');
            if (typeof setHeroWebGLActive === 'function') {
                const homeActive = document.getElementById('view-home')?.classList.contains('active');
                setHeroWebGLActive(Boolean(homeActive));
            }
            if (typeof setEPVisualizerActive === 'function') {
                const epActive = document.getElementById('view-ep')?.classList.contains('active');
                setEPVisualizerActive(Boolean(epActive));
            }
        }

        function initializeMobileNavigation() {
            const toggle = document.getElementById('mobile-menu-toggle');
            const close = document.getElementById('mobile-menu-close');
            const menu = document.getElementById('mobile-menu');
            if (!toggle || !close || !menu) return;

            toggle.addEventListener('click', () => {
                menu.classList.contains('is-open') ? closeMobileMenu() : openMobileMenu();
            });
            close.addEventListener('click', closeMobileMenu);
            menu.addEventListener('click', event => {
                if (event.target === menu) closeMobileMenu();
            });
            document.addEventListener('keydown', event => {
                if (event.key === 'Escape' && menu.classList.contains('is-open')) {
                    closeMobileMenu();
                    toggle.focus();
                }
                if (event.key === 'Tab' && menu.classList.contains('is-open')) {
                    const focusable = Array.from(menu.querySelectorAll('button'));
                    if (!focusable.length) return;
                    const first = focusable[0];
                    const last = focusable[focusable.length - 1];
                    if (event.shiftKey && document.activeElement === first) {
                        event.preventDefault();
                        last.focus();
                    } else if (!event.shiftKey && document.activeElement === last) {
                        event.preventDefault();
                        first.focus();
                    }
                }
            });
        }


