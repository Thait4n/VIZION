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
let epVisualizerActive = false;
let epVisualizerInitialized = false;
let epVisualizerFallbackActive = false;
let epVisualizerMouseX = 0;
let epVisualizerMouseY = 0;
let epVisualizerAudioContext = null;
let epVisualizerAnalyser = null;
let epVisualizerFrequencyData = null;
let epVisualizerBands = { bass: 0.08, mid: 0.06, high: 0.08, kick: 0 };
let epVisualizerPreviousBass = 0;
let epVisualizerFullscreenListenerReady = false;
let epVisualizerPseudoFullscreen = false;

const EP_SPHERE_VERTEX_SHADER = `
    uniform float uTime;
    uniform float uBass;
    uniform float uMid;
    uniform float uHigh;
    uniform float uKick;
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
        float time = uTime * (0.012 + uMid * 0.018);
        float broadNoise = snoise(direction * 2.8 + vec3(0.0, time, time * 0.7));
        float turbulence = abs(snoise(direction * (4.4 + uMid * 0.5) + vec3(time * 0.8, 0.0, -time)));
        float ridges = pow(
            1.0 - abs(snoise(direction * (3.8 + uHigh * 0.8) + vec3(-time, time * 0.6, 0.0))),
            5.0
        );
        float breath = 0.92 + 0.08 * sin(uTime * 0.2);
        float displacement = (
            (0.10 + uBass * 0.08 + uKick * 0.05) * broadNoise
            + (0.05 + uMid * 0.06) * turbulence
            + (0.14 + uBass * 0.16 + uHigh * 0.04 + uKick * 0.12) * ridges
        ) * breath;
        vec3 displaced = position + normal * displacement;
        vPeak = clamp(
            ridges * (1.0 + uHigh * 0.4 + uKick * 0.08)
            + turbulence * 0.25
            + max(broadNoise, 0.0) * 0.2,
            0.0,
            1.0
        );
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
        epVisualizerRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        epVisualizerRenderer.setClearColor(0x000000, 1);
        epVisualizerRenderer.setSize(container.clientWidth, container.clientHeight);
        epVisualizerRenderer.outputEncoding = THREE.sRGBEncoding;
        container.appendChild(epVisualizerRenderer.domElement);

        const geometry = new THREE.IcosahedronGeometry(1, 5);
        const material = new THREE.ShaderMaterial({
            uniforms: {
                uTime: { value: 0 },
                uBass: { value: epVisualizerBands.bass },
                uMid: { value: epVisualizerBands.mid },
                uHigh: { value: epVisualizerBands.high },
                uKick: { value: 0 },
                uAccent: { value: new THREE.Color(EP_DATA[currentEPKey].color) }
            },
            vertexShader: EP_SPHERE_VERTEX_SHADER,
            fragmentShader: EP_SPHERE_FRAGMENT_SHADER,
            wireframe: true,
            toneMapped: false
        });
        epVisualizerSphere = new THREE.Mesh(geometry, material);
        epVisualizerScene.add(epVisualizerSphere);

        const dustPositions = new Float32Array(420 * 3);
        for (let i = 0; i < 420; i++) {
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
                size: 0.012,
                transparent: true,
                opacity: 0.42,
                depthWrite: false,
                sizeAttenuation: true
            })
        );
        epVisualizerScene.add(epVisualizerDust);

        epVisualizerComposer = new THREE.EffectComposer(epVisualizerRenderer);
        epVisualizerComposer.addPass(new THREE.RenderPass(epVisualizerScene, epVisualizerCamera));
        epVisualizerComposer.addPass(new THREE.UnrealBloomPass(
            new THREE.Vector2(container.clientWidth, container.clientHeight),
            0.52,
            0.45,
            0.2
        ));

        container.addEventListener('pointermove', updateEPVisualizerParallax);
        container.addEventListener('pointerleave', resetEPVisualizerParallax);
        window.addEventListener('resize', resizeEPVisualizer);
        document.addEventListener('visibilitychange', handleEPVisualizerVisibility);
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
    if (active && epVisualizerInitialized && !document.hidden && !epVisualizerFrameId) {
        epVisualizerFrameId = requestAnimationFrame(renderEPVisualizer);
    }
    if (active && epVisualizerFallbackActive && !document.hidden && !vizzAnimId) {
        startVizzLoop();
    }
}

function renderEPVisualizer() {
    epVisualizerFrameId = null;
    if (!epVisualizerActive || document.hidden || !epVisualizerComposer) return;

    const deltaTime = Math.min(epVisualizerClock.getDelta(), 0.05);
    const elapsed = epVisualizerClock.elapsedTime;
    const uniforms = epVisualizerSphere.material.uniforms;
    uniforms.uTime.value = elapsed;
    updateEPVisualizerAudioBands(deltaTime);
    uniforms.uBass.value = epVisualizerBands.bass;
    uniforms.uMid.value = epVisualizerBands.mid;
    uniforms.uHigh.value = epVisualizerBands.high;
    uniforms.uKick.value = epVisualizerBands.kick;
    epVisualizerSphere.rotation.x += (epVisualizerMouseY * 0.045 - epVisualizerSphere.rotation.x) * 0.035;
    epVisualizerSphere.rotation.y += (elapsed * 0.015 + epVisualizerMouseX * 0.055 - epVisualizerSphere.rotation.y) * 0.035;
    epVisualizerDust.rotation.y = elapsed * 0.006;
    epVisualizerComposer.render();
    epVisualizerFrameId = requestAnimationFrame(renderEPVisualizer);
}

function connectEPVisualizerAudio(audioElement) {
    try {
        const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextConstructor) {
            throw new Error('Web Audio API indisponible dans ce navigateur.');
        }

        if (!epVisualizerAudioContext) {
            epVisualizerAudioContext = new AudioContextConstructor();
            epVisualizerAnalyser = epVisualizerAudioContext.createAnalyser();
            epVisualizerAnalyser.fftSize = 2048;
            epVisualizerAnalyser.smoothingTimeConstant = 0.72;
            epVisualizerFrequencyData = new Uint8Array(epVisualizerAnalyser.frequencyBinCount);
            const source = epVisualizerAudioContext.createMediaElementSource(audioElement);
            source.connect(epVisualizerAnalyser);
            epVisualizerAnalyser.connect(epVisualizerAudioContext.destination);
        }

        if (epVisualizerAudioContext.state === 'suspended') {
            epVisualizerAudioContext.resume().catch(error => {
                console.error('Impossible de reprendre l’AudioContext du visualiseur.', error);
                updateEPVisualizerStatus('AUDIO_REACT // ERREUR');
            });
        }
        updateEPVisualizerStatus('AUDIO_REACT // LIVE');
    } catch (error) {
        console.error('Impossible de connecter l’analyse audio du visualiseur.', error);
        updateEPVisualizerStatus('AUDIO_REACT // INDISPONIBLE');
    }
}

function updateEPVisualizerAudioBands(deltaTime) {
    if (!epVisualizerAnalyser || !epAudio || epAudio.paused) {
        epVisualizerBands.bass = smoothEPVisualizerBand(epVisualizerBands.bass, 0.08, deltaTime, 0.9, 1.5);
        epVisualizerBands.mid = smoothEPVisualizerBand(epVisualizerBands.mid, 0.06, deltaTime, 1.0, 1.7);
        epVisualizerBands.high = smoothEPVisualizerBand(epVisualizerBands.high, 0.08, deltaTime, 0.9, 1.5);
        epVisualizerBands.kick = smoothEPVisualizerBand(epVisualizerBands.kick, 0, deltaTime, 1.6, 2.6);
        epVisualizerPreviousBass = 0;
        return;
    }

    epVisualizerAnalyser.getByteFrequencyData(epVisualizerFrequencyData);
    const binWidth = epVisualizerAudioContext.sampleRate / epVisualizerAnalyser.fftSize;
    const bass = getEPFrequencyBandLevel(0, 120, binWidth);
    const mid = getEPFrequencyBandLevel(120, 2000, binWidth);
    const high = getEPFrequencyBandLevel(2000, epVisualizerAudioContext.sampleRate / 2, binWidth);
    const kick = Math.min(0.45, Math.max(0, bass - epVisualizerPreviousBass) * 2.5);
    epVisualizerPreviousBass = bass;

    epVisualizerBands.bass = smoothEPVisualizerBand(
        epVisualizerBands.bass,
        Math.min(1, Math.sqrt(bass) * 0.95),
        deltaTime,
        2.0,
        3.0
    );
    epVisualizerBands.mid = smoothEPVisualizerBand(
        epVisualizerBands.mid,
        Math.min(1, Math.sqrt(mid) * 0.75),
        deltaTime,
        2.4,
        3.4
    );
    epVisualizerBands.high = smoothEPVisualizerBand(
        epVisualizerBands.high,
        Math.min(1, Math.sqrt(high) * 0.85),
        deltaTime,
        2.0,
        3.0
    );
    epVisualizerBands.kick = smoothEPVisualizerBand(epVisualizerBands.kick, kick, deltaTime, 1.6, 2.6);
}

function smoothEPVisualizerBand(current, target, deltaTime, attackTime, releaseTime) {
    const timeConstant = target > current ? attackTime : releaseTime;
    const smoothing = 1 - Math.exp(-deltaTime / timeConstant);
    return current + (target - current) * smoothing;
}

function getEPFrequencyBandLevel(minFrequency, maxFrequency, binWidth) {
    const start = Math.max(0, Math.floor(minFrequency / binWidth));
    const end = Math.min(epVisualizerFrequencyData.length, Math.ceil(maxFrequency / binWidth));
    if (end <= start) return 0;

    let sum = 0;
    let peak = 0;
    for (let index = start; index < end; index++) {
        const level = epVisualizerFrequencyData[index] / 255;
        sum += level;
        peak = Math.max(peak, level);
    }
    const average = sum / (end - start);
    return average * 0.75 + peak * 0.25;
}

function setEPVisualizerAccent(color) {
    if (epVisualizerSphere) epVisualizerSphere.material.uniforms.uAccent.value.set(color);
    if (epVisualizerDust) epVisualizerDust.material.color.set(color);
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
