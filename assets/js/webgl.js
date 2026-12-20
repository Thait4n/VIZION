        /* =========================================================
           3. SCÈNE 3D WEBGL HERO (THREE.JS)
           ========================================================= */
        let scene, camera, renderer, mesh, wireframeMode = true;
        let mouseX = 0, mouseY = 0;
        let heroWebGLActive = true;
        let heroWebGLFrameId = null;
        let heroWebGLClock = null;
        let heroWebGLElapsed = 0;

        function initHeroWebGL() {
            const container = document.getElementById('hero-webgl-container');
            if (!container) return;

            scene = new THREE.Scene();
            camera = new THREE.PerspectiveCamera(60, container.clientWidth / container.clientHeight, 0.1, 1000);
            camera.position.z = 4.2;

            renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
            renderer.setSize(container.clientWidth, container.clientHeight);
            renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
            container.appendChild(renderer.domElement);
            heroWebGLClock = new THREE.Clock();

            // Forme géométrique brutaliste/organique (TorusKnot)
            const geometry = new THREE.TorusKnotGeometry(1.3, 0.42, 128, 16);
            const material = new THREE.MeshStandardMaterial({
                color: 0xFF6C00,
                wireframe: true,
                roughness: 0.25,
                metalness: 0.6
            });

            mesh = new THREE.Mesh(geometry, material);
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
                if (!document.hidden && heroWebGLActive && !heroWebGLFrameId) {
                    animateWebGL();
                }
            });

            animateWebGL();
        }

        function setHeroWebGLActive(active) {
            heroWebGLActive = active;
            if (active) resizeHeroWebGL();
            if (active && !document.hidden && renderer && !heroWebGLFrameId) {
                animateWebGL();
            }
        }

        function resizeHeroWebGL() {
            const container = document.getElementById('hero-webgl-container');
            if (!container || !container.clientWidth || !container.clientHeight || !camera || !renderer) return;

            camera.aspect = container.clientWidth / container.clientHeight;
            camera.updateProjectionMatrix();
            renderer.setSize(container.clientWidth, container.clientHeight);
        }

        function animateWebGL() {
            heroWebGLFrameId = null;
            if (!mesh || !renderer || !heroWebGLActive || document.hidden) return;

            heroWebGLElapsed += Math.min(heroWebGLClock.getDelta(), 0.05);
            const speed = wireframeMode ? 0.48 : 0.18;
            mesh.rotation.x = heroWebGLElapsed * speed + mouseY * 0.15;
            mesh.rotation.y = heroWebGLElapsed * speed + mouseX * 0.15;

            // Légère pulsation en mode RAW
            const scale = wireframeMode ? 1 + Math.sin(Date.now() * 0.004) * 0.05 : 1.05;
            mesh.scale.set(scale, scale, scale);

            renderer.render(scene, camera);
            heroWebGLFrameId = requestAnimationFrame(animateWebGL);
        }


