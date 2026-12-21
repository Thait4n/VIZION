(function () {
    const config = {
        fftSize: 2048,
        analyserSmoothing: 0.72,
        bands: { bass: [30, 150], mid: [150, 2000], high: [2000, 8000] },
        attack: 14,
        release: 3.5,
        softness: 0.7,
        pulseCooldownMs: 180,
        pulseDecay: 4.5
    };
    const presets = {
        hiver: { detail: 3, baseAmp: 0.04, maxAmp: 0.11, noiseFreq: 1.3, noiseSpeed: 0.22, rotation: 0.04, pulseScale: 0.02 },
        ete: { detail: 3, baseAmp: 0.05, maxAmp: 0.10, noiseFreq: 1.5, noiseSpeed: 0.26, rotation: 0.06, pulseScale: 0.03 },
        rap: { detail: 3, baseAmp: 0.06, maxAmp: 0.09, noiseFreq: 1.9, noiseSpeed: 0.3, rotation: 0.07, pulseScale: 0.03 }
    };
    const emptyValues = {
        raw: { bass: 0, mid: 0, high: 0 },
        bass: 0,
        mid: 0,
        high: 0,
        pulse: 0
    };
    const records = new WeakMap();
    const volumePreferences = new WeakMap();
    const debugEnabled = new URLSearchParams(window.location.search).get('debug') === '1';
    let audioContext = null;
    let debugElement = null;

    function createRecord(audioElement) {
        const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextConstructor) {
            throw new Error('Web Audio API indisponible dans ce navigateur.');
        }
        if (!audioContext) audioContext = new AudioContextConstructor();

        const analyser = audioContext.createAnalyser();
        analyser.fftSize = config.fftSize;
        analyser.smoothingTimeConstant = config.analyserSmoothing;
        const source = audioContext.createMediaElementSource(audioElement);
        const gain = audioContext.createGain();
        gain.gain.value = volumePreferences.get(audioElement) ?? 1;
        source.connect(analyser);
        analyser.connect(gain);
        gain.connect(audioContext.destination);

        const record = {
            analyser,
            source,
            gain,
            frequencyData: new Uint8Array(analyser.frequencyBinCount),
            raw: { bass: 0, mid: 0, high: 0 },
            values: { bass: 0, mid: 0, high: 0, pulse: 0 },
            references: { bass: 0.025, mid: 0.025, high: 0.025 },
            slowRawBass: 0,
            lastPulseAt: -Infinity
        };
        records.set(audioElement, record);
        return record;
    }

    function clamp(value, min, max) {
        return Math.max(min, Math.min(max, value));
    }

    function follow(current, target, deltaTime, attack, release) {
        const speed = target > current ? attack : release;
        return current + (target - current) * (1 - Math.exp(-speed * deltaTime));
    }

    function bandEnergy(data, sampleRate, fftSize, range) {
        const hzPerBin = sampleRate / fftSize;
        const firstBin = Math.max(1, Math.floor(range[0] / hzPerBin));
        const lastBin = Math.min(data.length - 1, Math.ceil(range[1] / hzPerBin));
        if (lastBin < firstBin) return 0;

        let sum = 0;
        for (let bin = firstBin; bin <= lastBin; bin++) sum += data[bin];
        return sum / ((lastBin - firstBin + 1) * 255);
    }

    function renderDebug(values, fps) {
        if (!debugEnabled) return;
        if (!debugElement) {
            debugElement = document.createElement('pre');
            debugElement.setAttribute('aria-label', 'Audio visualizer debug values');
            Object.assign(debugElement.style, {
                position: 'fixed',
                right: '8px',
                bottom: '8px',
                zIndex: '20000',
                margin: '0',
                padding: '8px',
                color: '#F4F1EA',
                background: 'rgba(0,0,0,.85)',
                border: '1px solid #FF6C00',
                font: '11px/1.45 monospace',
                pointerEvents: 'none'
            });
            document.body.appendChild(debugElement);
        }
        const raw = values.raw;
        debugElement.textContent = [
            `RAW  B:${raw.bass.toFixed(2)} M:${raw.mid.toFixed(2)} H:${raw.high.toFixed(2)}`,
            `SMTH B:${values.bass.toFixed(2)} M:${values.mid.toFixed(2)} H:${values.high.toFixed(2)}`,
            `PULSE:${values.pulse.toFixed(2)} FPS:${Math.round(fps)}`
        ].join('\n');
    }

    function connect(audioElement) {
        if (!audioElement) return false;
        try {
            if (!records.has(audioElement)) createRecord(audioElement);
            return true;
        } catch (error) {
            console.error('Impossible de connecter le moteur audio partagé.', error);
            return false;
        }
    }

    function resume() {
        if (!audioContext || audioContext.state !== 'suspended') return Promise.resolve();
        return audioContext.resume();
    }

    function setVolume(audioElement, volume) {
        if (!audioElement || !Number.isFinite(volume)) return;
        const normalizedVolume = clamp(volume, 0, 1);
        volumePreferences.set(audioElement, normalizedVolume);
        const record = records.get(audioElement);
        if (record) record.gain.gain.setTargetAtTime(normalizedVolume, audioContext.currentTime, 0.015);
    }

    function reset(audioElement) {
        const record = records.get(audioElement);
        if (!record) return;
        record.raw = { bass: 0, mid: 0, high: 0 };
        record.values = { bass: 0, mid: 0, high: 0, pulse: 0 };
        record.references = { bass: 0.025, mid: 0.025, high: 0.025 };
        record.slowRawBass = 0;
        record.lastPulseAt = -Infinity;
    }

    function latest(audioElement) {
        const record = records.get(audioElement);
        return record ? { raw: record.raw, ...record.values } : emptyValues;
    }

    function update(audioElement, deltaTime) {
        const record = records.get(audioElement);
        if (!record) return emptyValues;

        const dt = clamp(deltaTime || 1 / 60, 1 / 240, 0.1);
        if (!audioElement.paused && audioContext.state === 'running') {
            record.analyser.getByteFrequencyData(record.frequencyData);
            record.raw = {
                bass: bandEnergy(record.frequencyData, audioContext.sampleRate, config.fftSize, config.bands.bass),
                mid: bandEnergy(record.frequencyData, audioContext.sampleRate, config.fftSize, config.bands.mid),
                high: bandEnergy(record.frequencyData, audioContext.sampleRate, config.fftSize, config.bands.high)
            };
        } else {
            record.raw = { bass: 0, mid: 0, high: 0 };
        }

        const normalized = {};
        for (const band of ['bass', 'mid', 'high']) {
            record.references[band] = Math.max(
                follow(record.references[band], record.raw[band], dt, 1.2, 0.12),
                0.025
            );
            normalized[band] = Math.pow(clamp(record.raw[band] / record.references[band], 0, 1), config.softness);
            record.values[band] = follow(
                record.values[band],
                normalized[band],
                dt,
                config.attack,
                config.release
            );
        }

        record.slowRawBass = follow(record.slowRawBass, record.raw.bass, dt, 1.8, 1.8);
        record.values.pulse *= Math.exp(-config.pulseDecay * dt);
        const now = performance.now();
        const bassRise = record.raw.bass - record.slowRawBass;
        if (record.slowRawBass > 0.04 && bassRise > Math.max(0.05, record.references.bass * 0.12)
            && now - record.lastPulseAt >= config.pulseCooldownMs) {
            record.values.pulse = clamp(bassRise * 4, 0.35, 1);
            record.lastPulseAt = now;
        }

        return { raw: record.raw, ...record.values };
    }

    window.VizionAudioEngine = {
        config,
        presets,
        connect,
        resume,
        setVolume,
        reset,
        update,
        latest,
        renderDebug
    };
})();
