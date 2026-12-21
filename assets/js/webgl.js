        /* =========================================================
           3. SCÈNE 3D WEBGL HERO (THREE.JS)
           ========================================================= */
        let scene, camera, renderer, mesh, wireframeMode = true;
        let mouseX = 0, mouseY = 0;
        let heroWebGLActive = true;
        let heroWebGLInViewport = true;
        let heroWebGLFrameId = null;
        let heroWebGLClock = null;
        let heroWebGLElapsed = 0;
        let heroAudioElement = null;
        const heroReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        function initHeroWebGL() {
            const container = document.getElementById('hero-webgl-container');
            if (!container) return;

            scene = new THREE.Scene();
            camera = new THREE.PerspectiveCamera(60, container.clientWidth / container.clientHeight, 0.1, 1000);
            camera.position.z = 4.2;

            renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
            renderer.setSize(container.clientWidth, container.clientHeight);
            renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.matchMedia('(max-width: 768px)').matches ? 1.5 : 2));
            container.appendChild(renderer.domElement);
            heroWebGLClock = new THREE.Clock();

            const geometry = new THREE.TorusKnotGeometry(1.3, 0.42, 128, 16);
            const material = new THREE.MeshStandardMaterial({
                color: 0xFF6C00,
                wireframe: true,
                roughness: 0.25,
                metalness: 0.6
            });

            mesh = new THREE.Mesh(geometry, material);
            mesh.position.set(0.35, 0, 0);
            scene.add(mesh);

            // Éclairage contrasté
            const ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
            scene.add(ambientLight);
            const pointLight = new THREE.PointLight(0xFFD600, 2.2, 20);
            pointLight.position.set(5, 5, 5);
            scene.add(pointLight);
            const redLight = new THREE.PointLight(0xE63946, 2.0, 20);
            redLight.position.set(-5, -4, 3);
            scene.add(redLight);

            // Interactions souris
            window.addEventListener('mousemove', (e) => {
                mouseX = (e.clientX / window.innerWidth - 0.5) * 2;
                mouseY = (e.clientY / window.innerHeight - 0.5) * 2;
            });

            window.addEventListener('resize', resizeHeroWebGL);

            document.addEventListener('visibilitychange', () => {
                if (!document.hidden && heroWebGLActive && heroWebGLInViewport && !heroWebGLFrameId) {
                    animateWebGL();
                }
            });
            heroAudioElement = document.getElementById('local-unmix-audio');
            if ('IntersectionObserver' in window) {
                const observer = new IntersectionObserver(entries => {
                    heroWebGLInViewport = entries[0].isIntersecting;
                    if (heroWebGLInViewport && heroWebGLActive && !document.hidden && !heroWebGLFrameId) {
                        animateWebGL();
                    }
                }, { threshold: 0.05 });
                observer.observe(container);
            }

            animateWebGL();
        }

        function setHeroWebGLActive(active) {
            heroWebGLActive = active;
            if (active) resizeHeroWebGL();
            if (!active && heroWebGLFrameId) {
                cancelAnimationFrame(heroWebGLFrameId);
                heroWebGLFrameId = null;
            }
            if (active && heroWebGLInViewport && !document.hidden && renderer && !heroWebGLFrameId) {
                animateWebGL();
            }
        }

        function resizeHeroWebGL() {
            const container = document.getElementById('hero-webgl-container');
            if (!container || !container.clientWidth || !container.clientHeight || !camera || !renderer) return;

            camera.aspect = container.clientWidth / container.clientHeight;
            camera.updateProjectionMatrix();
            renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.matchMedia('(max-width: 768px)').matches ? 1.5 : 2));
            renderer.setSize(container.clientWidth, container.clientHeight);
        }

        function animateWebGL() {
            heroWebGLFrameId = null;
            if (!mesh || !renderer || !heroWebGLActive || !heroWebGLInViewport || document.hidden) return;

            const deltaTime = Math.min(heroWebGLClock.getDelta(), 0.05);
            heroWebGLElapsed += deltaTime;
            const motionScale = heroReducedMotion ? 0.08 : 1;
            const audioValues = heroAudioElement
                ? VizionAudioEngine.update(heroAudioElement, deltaTime)
                : { bass: 0, mid: 0, high: 0, pulse: 0, raw: { bass: 0, mid: 0, high: 0 } };
            const speed = (wireframeMode ? 0.12 : 0.075) * motionScale;
            mesh.rotation.x = heroWebGLElapsed * speed + mouseY * 0.08 * motionScale;
            mesh.rotation.y = heroWebGLElapsed * speed + mouseX * 0.08 * motionScale;

            const energy = audioValues.bass * 0.55 + audioValues.mid * 0.3 + audioValues.high * 0.15;
            const scale = 0.86 + (wireframeMode ? 0 : 0.02)
                + Math.min(0.08, energy * 0.06 + audioValues.pulse * 0.03 * motionScale);
            mesh.scale.set(scale, scale, scale);

            renderer.render(scene, camera);
            VizionAudioEngine.renderDebug(audioValues, 1 / Math.max(deltaTime, 0.001));
            heroWebGLFrameId = requestAnimationFrame(animateWebGL);
        }


