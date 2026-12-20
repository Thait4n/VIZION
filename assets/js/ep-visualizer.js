/* =========================================================
   VISUALISEUR EP : SPHERE ORGANIQUE WIREFRAME
   ========================================================= */
let epVisualizerScene = null;
let epVisualizerCamera = null;
let epVisualizerRenderer = null;
let epVisualizerComposer = null;
let epVisualizerSphere = null;
let epVisualizerDust = null;
let epVisualizerFrameId = null;
let epVisualizerClock = null;
let epVisualizerElapsed = 0;
let epVisualizerActive = false;
let epVisualizerInViewport = true;
let epVisualizerInitialized = false;
let epVisualizerFallbackActive = false;
let epVisualizerMouseX = 0;
let epVisualizerMouseY = 0;
let epVisualizerAudioConnected = false;
let epVisualizerBands = { bass: 0, mid: 0, high: 0, pulse: 0, raw: { bass: 0, mid: 0, high: 0 } };
let epVisualizerFullscreenListenerReady = false;
let epVisualizerPseudoFullscreen = false;
let epVisualizerPreset = null;
const epVisualizerReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const EP_SPHERE_VERTEX_SHADER = `
    uniform float uTime;
    uniform float uEnergy;
    uniform float uPulse;
    uniform float uHigh;
    uniform float uBaseAmp;
    uniform float uMaxAmp;
    uniform float uNoiseFreq;
    uniform float uNoiseSpeed;
    varying float vPeak;

    vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
    vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
    vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
    vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

    float snoise(vec3 v) {
        const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
        const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
        vec3 i = floor(v + dot(v, C.yyy));
        vec3 x0 = v - i + dot(i, C.xxx);
        vec3 g = step(x0.yzx, x0.xyz);
        vec3 l = 1.0 - g;
        vec3 i1 = min(g.xyz, l.zxy);
        vec3 i2 = max(g.xyz, l.zxy);
        vec3 x1 = x0 - i1 + C.xxx;
        vec3 x2 = x0 - i2 + C.yyy;
        vec3 x3 = x0 - D.yyy;
        i = mod289(i);
        vec4 p = permute(permute(permute(
            i.z + vec4(0.0, i1.z, i2.z, 1.0))
            + i.y + vec4(0.0, i1.y, i2.y, 1.0))
            + i.x + vec4(0.0, i1.x, i2.x, 1.0));
        float n_ = 1.0 / 7.0;
        vec3 ns = n_ * D.wyz - D.xzx;
        vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
        vec4 x_ = floor(j * ns.z);
        vec4 y_ = floor(j - 7.0 * x_);
        vec4 x = x_ * ns.x + ns.yyyy;
        vec4 y = y_ * ns.x + ns.yyyy;
        vec4 h = 1.0 - abs(x) - abs(y);
        vec4 b0 = vec4(x.xy, y.xy);
        vec4 b1 = vec4(x.zw, y.zw);
        vec4 s0 = floor(b0) * 2.0 + 1.0;
        vec4 s1 = floor(b1) * 2.0 + 1.0;
        vec4 sh = -step(h, vec4(0.0));
        vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
        vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
        vec3 p0 = vec3(a0.xy, h.x);
        vec3 p1 = vec3(a0.zw, h.y);
        vec3 p2 = vec3(a1.xy, h.z);
        vec3 p3 = vec3(a1.zw, h.w);
        vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
        p0 *= norm.x;
        p1 *= norm.y;
        p2 *= norm.z;
        p3 *= norm.w;
        vec4 m = max(0.6 - vec4(
            dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
        m = m * m;
        return 42.0 * dot(m * m, vec4(
            dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
    }

    void main() {
        vec3 direction = normalize(position);
        float time = uTime * uNoiseSpeed;
        float noise = snoise(direction * uNoiseFreq + vec3(time, time * 0.7, -time * 0.5));
        float breath = 0.025 * sin(uTime * 0.12);
        float amplitude = min(0.12, uBaseAmp + uEnergy * uMaxAmp + breath);
        float displacement = noise * amplitude + uPulse * 0.03;
        vec3 displaced = position + normal * displacement;
        vPeak = clamp(0.5 + noise * (0.25 + uHigh * 0.2), 0.0, 1.0);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced, 1.0);
    }
`;

const EP_SPHERE_FRAGMENT_SHADER = `
    uniform vec3 uAccent;
    uniform float uHigh;
    varying float vPeak;
    void main() {
        vec3 ivory = vec3(1.0, 0.94, 0.91);
        float peak = smoothstep(0.24, 0.88, vPeak);
        vec3 color = mix(uAccent, ivory, peak);
        color = mix(color, vec3(1.0), pow(vPeak, 5.0) * uHigh * 0.45);
        float glow = 0.7 + vPeak * 1.5 + uHigh * 0.15;
        gl_FragColor = vec4(color * glow, 1.0);
    }
`;

function initializeEPVisualizer() {
    if (!epVisualizerFullscreenListenerReady) {
        document.addEventListener('fullscreenchange', handleEPVisualizerFullscreen);
        document.addEventListener('webkitfullscreenchange', handleEPVisualizerFullscreen);
        document.addEventListener('keydown', handleEPVisualizerFullscreenKeydown);
        epVisualizerFullscreenListenerReady = true;
    }
    if (epVisualizerInitialized) {
        setEPVisualizerActive(true);
        return;
    }

    const container = document.getElementById('ep-webgl-container');
    const fallbackCanvas = document.getElementById('vizz-canvas');
    if (!container || !fallbackCanvas) return;

    try {
        if (!window.THREE || !THREE.EffectComposer || !THREE.UnrealBloomPass) {
            throw new Error('Three.js ou ses modules de post-traitement ne sont pas disponibles.');
        }

        epVisualizerScene = new THREE.Scene();
        epVisualizerScene.background = new THREE.Color(0x000000);
        epVisualizerCamera = new THREE.PerspectiveCamera(
            56,
            container.clientWidth / Math.max(1, container.clientHeight),
            0.1,
            100
        );
        epVisualizerCamera.position.z = 3.55;

        epVisualizerRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
        epVisualizerRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSmallVisualizerScreen() ? 1.5 : 2));
        epVisualizerRenderer.setClearColor(0x000000, 1);
        epVisualizerRenderer.setSize(container.clientWidth, container.clientHeight);
        epVisualizerRenderer.outputEncoding = THREE.sRGBEncoding;
        container.appendChild(epVisualizerRenderer.domElement);

        epVisualizerPreset = VizionAudioEngine.presets[currentEPKey] || VizionAudioEngine.presets.hiver;
        const detail = isSmallVisualizerScreen() ? 2 : epVisualizerPreset.detail;
        const geometry = new THREE.IcosahedronGeometry(1, detail);
        const material = new THREE.ShaderMaterial({
            uniforms: {
                uTime: { value: 0 },
                uEnergy: { value: 0 },
                uPulse: { value: 0 },
                uHigh: { value: 0 },
                uBaseAmp: { value: epVisualizerPreset.baseAmp },
                uMaxAmp: { value: epVisualizerPreset.maxAmp },
                uNoiseFreq: { value: epVisualizerPreset.noiseFreq },
                uNoiseSpeed: { value: epVisualizerPreset.noiseSpeed },
                uAccent: { value: new THREE.Color(EP_DATA[currentEPKey].color) }
            },
            vertexShader: EP_SPHERE_VERTEX_SHADER,
            fragmentShader: EP_SPHERE_FRAGMENT_SHADER,
            wireframe: true,
            toneMapped: false
        });
        epVisualizerSphere = new THREE.Mesh(geometry, material);
        epVisualizerScene.add(epVisualizerSphere);

        const dustCount = isSmallVisualizerScreen() ? 120 : 280;
        const dustPositions = new Float32Array(dustCount * 3);
        for (let i = 0; i < dustCount; i++) {
            const theta = Math.random() * Math.PI * 2;
            const vertical = Math.random() * 2 - 1;
            const radius = 1.2 + Math.random() * 0.75;
            const horizontal = Math.sqrt(1 - vertical * vertical);
            dustPositions[i * 3] = radius * horizontal * Math.cos(theta);
            dustPositions[i * 3 + 1] = radius * vertical;
            dustPositions[i * 3 + 2] = radius * horizontal * Math.sin(theta);
        }
        const dustGeometry = new THREE.BufferGeometry();
        dustGeometry.setAttribute('position', new THREE.Float32BufferAttribute(dustPositions, 3));
        epVisualizerDust = new THREE.Points(
            dustGeometry,
            new THREE.PointsMaterial({
                color: EP_DATA[currentEPKey].color,
                size: isSmallVisualizerScreen() ? 0.009 : 0.012,
                transparent: true,
                opacity: 0.42,
                depthWrite: false,
                sizeAttenuation: true
            })
        );
        epVisualizerScene.add(epVisualizerDust);

        epVisualizerComposer = new THREE.EffectComposer(epVisualizerRenderer);
        epVisualizerComposer.addPass(new THREE.RenderPass(epVisualizerScene, epVisualizerCamera));
        if (!epVisualizerReducedMotion) {
            epVisualizerComposer.addPass(new THREE.UnrealBloomPass(
                new THREE.Vector2(container.clientWidth, container.clientHeight),
                0.16,
                0.2,
                0.45
            ));
        }

        container.addEventListener('pointermove', updateEPVisualizerParallax);
        container.addEventListener('pointerleave', resetEPVisualizerParallax);
        window.addEventListener('resize', resizeEPVisualizer);
        document.addEventListener('visibilitychange', handleEPVisualizerVisibility);
        if ('IntersectionObserver' in window) {
            const observer = new IntersectionObserver(entries => {
                epVisualizerInViewport = entries[0].isIntersecting;
                setEPVisualizerActive(epVisualizerActive);
            }, { threshold: 0.05 });
            observer.observe(document.getElementById('ep-visualizer'));
        }
        epVisualizerClock = new THREE.Clock();
        epVisualizerInitialized = true;
        fallbackCanvas.classList.add('hidden');
        setEPVisualizerActive(true);
    } catch (error) {
        console.error('Impossible d’initialiser le visualiseur 3D EP; affichage du visualiseur de secours.', error);
        container.replaceChildren();
        epVisualizerFallbackActive = true;
        fallbackCanvas.classList.remove('hidden');
        startVizzLoop();
    }
}

function setEPVisualizerActive(active) {
    epVisualizerActive = active;
    if (!active && epVisualizerFrameId) {
        cancelAnimationFrame(epVisualizerFrameId);
        epVisualizerFrameId = null;
    }
    if (!active && typeof vizzAnimId !== 'undefined' && vizzAnimId) {
        cancelAnimationFrame(vizzAnimId);
        vizzAnimId = null;
    }
    if (active && epVisualizerInViewport && epVisualizerInitialized && !document.hidden && !epVisualizerFrameId) {
        epVisualizerFrameId = requestAnimationFrame(renderEPVisualizer);
    }
    if (active && epVisualizerInViewport && epVisualizerFallbackActive && !document.hidden && !vizzAnimId) {
        startVizzLoop();
    }
}

function renderEPVisualizer() {
    epVisualizerFrameId = null;
    if (!epVisualizerActive || !epVisualizerInViewport || document.hidden || !epVisualizerComposer) return;

    const deltaTime = Math.min(epVisualizerClock.getDelta(), 0.05);
    epVisualizerElapsed += deltaTime;
    const elapsed = epVisualizerElapsed;
    const uniforms = epVisualizerSphere.material.uniforms;
    const motionScale = epVisualizerReducedMotion ? 0.08 : 1;
    uniforms.uTime.value = elapsed * motionScale;
    updateEPVisualizerAudioBands(deltaTime);
    uniforms.uEnergy.value = Math.min(1, epVisualizerBands.bass * 0.55 + epVisualizerBands.mid * 0.3 + epVisualizerBands.high * 0.15);
    uniforms.uPulse.value = epVisualizerBands.pulse;
    uniforms.uHigh.value = epVisualizerBands.high;
    const rotationEase = 1 - Math.exp(-3 * deltaTime);
    epVisualizerSphere.rotation.x += (epVisualizerMouseY * 0.045 * motionScale - epVisualizerSphere.rotation.x) * rotationEase;
    epVisualizerSphere.rotation.y += (epVisualizerPreset.rotation * motionScale * deltaTime
        + epVisualizerMouseX * 0.055 * motionScale - epVisualizerSphere.rotation.y) * rotationEase;
    const scale = 1 + uniforms.uEnergy.value * 0.025
        + epVisualizerBands.pulse * epVisualizerPreset.pulseScale * motionScale;
    epVisualizerSphere.scale.setScalar(scale);
    epVisualizerDust.rotation.y = elapsed * 0.006 * motionScale;
    epVisualizerComposer.render();
    VizionAudioEngine.renderDebug(epVisualizerBands, 1 / Math.max(deltaTime, 0.001));
    epVisualizerFrameId = requestAnimationFrame(renderEPVisualizer);
}

function connectEPVisualizerAudio(audioElement) {
    epVisualizerAudioConnected = VizionAudioEngine.connect(audioElement);
    if (!epVisualizerAudioConnected) {
        updateEPVisualizerStatus('AUDIO_REACT // INDISPONIBLE');
        return false;
    }
    VizionAudioEngine.resume().catch(error => {
        console.error('Impossible de reprendre l’AudioContext du visualiseur.', error);
        updateEPVisualizerStatus('AUDIO_REACT // ERREUR');
    });
    updateEPVisualizerStatus('AUDIO_REACT // LIVE');
    return true;
}

function updateEPVisualizerAudioBands(deltaTime) {
    epVisualizerBands = epAudio
        ? VizionAudioEngine.update(epAudio, deltaTime)
        : { ...VizionAudioEngine.update(null, deltaTime), raw: { bass: 0, mid: 0, high: 0 } };
}

function setEPVisualizerAccent(color) {
    if (epVisualizerSphere) epVisualizerSphere.material.uniforms.uAccent.value.set(color);
    if (epVisualizerDust) epVisualizerDust.material.color.set(color);
}

function setEPVisualizerPreset(epKey) {
    if (!VizionAudioEngine.presets[epKey]) return;
    epVisualizerPreset = VizionAudioEngine.presets[epKey];
    if (!epVisualizerSphere) return;
    const uniforms = epVisualizerSphere.material.uniforms;
    uniforms.uBaseAmp.value = epVisualizerPreset.baseAmp;
    uniforms.uMaxAmp.value = epVisualizerPreset.maxAmp;
    uniforms.uNoiseFreq.value = epVisualizerPreset.noiseFreq;
    uniforms.uNoiseSpeed.value = epVisualizerPreset.noiseSpeed;
}

function isSmallVisualizerScreen() {
    return window.matchMedia('(max-width: 640px)').matches;
}

function updateEPVisualizerStatus(status) {
    const label = document.getElementById('visualizer-fps');
    if (label) label.textContent = status;
}

function toggleEPVisualizerFullscreen() {
    const visualizer = document.getElementById('ep-visualizer');
    if (!visualizer) return;

    const fullscreenElement = document.fullscreenElement || document.webkitFullscreenElement;
    if (fullscreenElement) {
        if (fullscreenElement !== visualizer) return;
        const exitFullscreen = document.exitFullscreen || document.webkitExitFullscreen;
        if (exitFullscreen) {
            Promise.resolve(exitFullscreen.call(document)).catch(error => {
                console.error('Impossible de quitter le plein écran du visualiseur.', error);
            });
        }
        return;
    }

    if (epVisualizerPseudoFullscreen) {
        setPseudoFullscreen(visualizer, false);
        return;
    }

    const requestFullscreen = visualizer.requestFullscreen || visualizer.webkitRequestFullscreen;
    if (!requestFullscreen) {
        setPseudoFullscreen(visualizer, true);
        return;
    }

    Promise.resolve(requestFullscreen.call(visualizer)).catch(error => {
        console.error('Impossible d’afficher le visualiseur en plein écran.', error);
        setPseudoFullscreen(visualizer, true);
    });
}

function setPseudoFullscreen(stage, enabled) {
    epVisualizerPseudoFullscreen = enabled;
    stage.classList.toggle('is-pseudo-fs', enabled);
    document.documentElement.classList.toggle('has-pseudo-fullscreen', enabled);
    handleEPVisualizerFullscreen();
}

function handleEPVisualizerFullscreenKeydown(event) {
    if (event.key === 'Escape' && epVisualizerPseudoFullscreen) {
        setPseudoFullscreen(document.getElementById('ep-visualizer'), false);
    }
}

function handleEPVisualizerFullscreen() {
    const stage = document.getElementById('ep-visualizer');
    const isFullscreen = document.fullscreenElement === stage
        || document.webkitFullscreenElement === stage
        || epVisualizerPseudoFullscreen;
    const button = document.getElementById('ep-fullscreen-btn');
    if (button) {
        button.textContent = isFullscreen ? '×' : '⛶';
        button.setAttribute('aria-label', isFullscreen ? 'Quitter le plein écran' : 'Passer en plein écran');
        button.title = isFullscreen ? 'Quitter le plein écran' : 'Plein écran';
    }
    requestAnimationFrame(resizeEPVisualizer);
}

function resizeEPVisualizer() {
    const container = document.getElementById('ep-webgl-container');
    if (!container || !container.clientWidth || !container.clientHeight
        || !epVisualizerRenderer || !epVisualizerCamera || !epVisualizerComposer) return;

    epVisualizerCamera.aspect = container.clientWidth / container.clientHeight;
    epVisualizerCamera.updateProjectionMatrix();
    epVisualizerRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    epVisualizerRenderer.setSize(container.clientWidth, container.clientHeight);
    epVisualizerComposer.setSize(container.clientWidth, container.clientHeight);
}

function updateEPVisualizerParallax(event) {
    const bounds = event.currentTarget.getBoundingClientRect();
    epVisualizerMouseX = ((event.clientX - bounds.left) / bounds.width - 0.5) * 2;
    epVisualizerMouseY = ((event.clientY - bounds.top) / bounds.height - 0.5) * 2;
}

function resetEPVisualizerParallax() {
    epVisualizerMouseX = 0;
    epVisualizerMouseY = 0;
}

function handleEPVisualizerVisibility() {
    if (document.hidden) {
        setEPVisualizerActive(false);
    } else if (document.getElementById('view-ep').classList.contains('active')) {
        setEPVisualizerActive(true);
    }
}
