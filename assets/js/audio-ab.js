        /* =========================================================
           4. MODULE A/B "42KM - Thatan" (UNMIXED vs MIXED)
           ========================================================= */
        let audioCtx = null;
        let isUnmixPlaying = false;
        let unmixOsc = null;
        let abAnimId = null;

        function setABMode(mode) {
            const btnUnmix = document.getElementById('btn-mode-unmix');
            const btnMixed = document.getElementById('btn-mode-mixed');
            const panelUnmix = document.getElementById('panel-unmix');
            const panelMixed = document.getElementById('panel-mixed');
            const label = document.getElementById('webgl-state-label');

            if (mode === 'unmix') {
                btnUnmix.className = 'px-5 py-2.5 font-condensed font-bold uppercase tracking-wider text-base bg-mk-orange text-mk-black transition-all';
                btnMixed.className = 'px-5 py-2.5 font-condensed font-bold uppercase tracking-wider text-base text-mk-paper hover:text-mk-orange transition-all';
                panelUnmix.classList.remove('hidden');
                panelMixed.classList.add('hidden');

                // La sculpture 3D passe en wireframe brut
                wireframeMode = true;
                if (mesh) {
                    mesh.material.wireframe = true;
                    mesh.material.color.setHex(0xFF6C00);
                }
                if (label) label.textContent = 'MODE 3D : RAW_WIREFRAME';
            } else {
                btnMixed.className = 'px-5 py-2.5 font-condensed font-bold uppercase tracking-wider text-base bg-mk-yellow text-mk-black transition-all';
                btnUnmix.className = 'px-5 py-2.5 font-condensed font-bold uppercase tracking-wider text-base text-mk-paper hover:text-mk-orange transition-all';
                panelMixed.classList.remove('hidden');
                panelUnmix.classList.add('hidden');

                // Arrêter l'audio unmix si en cours
                if (isUnmixPlaying) toggleUnmixAudio();

                const soundcloudPlayer = document.getElementById('soundcloud-player');
                if (soundcloudPlayer && !soundcloudPlayer.hasAttribute('src')) {
                    requestAnimationFrame(() => {
                        if (!panelMixed.classList.contains('hidden')) {
                            soundcloudPlayer.src = soundcloudPlayer.dataset.src;
                        }
                    });
                }

                // La sculpture 3D passe en solide lisse/brillant
                wireframeMode = false;
                if (mesh) {
                    mesh.material.wireframe = false;
                    mesh.material.color.setHex(0xFFD600);
                }
                if (label) label.textContent = 'MODE 3D : MIXED_SOLID';
            }
        }

        function toggleUnmixAudio() {
            const audioEl = document.getElementById('local-unmix-audio');
            const icon = document.getElementById('unmix-play-icon');
            const text = document.getElementById('unmix-play-text');

            if (!isUnmixPlaying) {
                isUnmixPlaying = true;
                icon.textContent = '■';
                text.textContent = 'Stop RAW';

                // Si un vrai fichier .wav est renseigné, on le joue
                if (audioEl.querySelector('source')) {
                    if (VizionAudioEngine.connect(audioEl)) {
                        VizionAudioEngine.resume().catch(error => {
                            console.error('Impossible de reprendre l’analyse audio de la démo.', error);
                        });
                    }
                    audioEl.play().catch(error => {
                        if (error.name === 'AbortError' && !isUnmixPlaying) return;
                        console.error('Impossible de lire le fichier audio de l’extrait brut.', error);
                        isUnmixPlaying = false;
                        icon.textContent = '▶';
                        text.textContent = 'Écouter le RAW';
                        cancelAnimationFrame(abAnimId);
                        drawABWaveform();
                    });
                } else {
                    // Sinon simulation audio Web Audio API (son brut lo-fi)
                    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
                    if (audioCtx.state === 'suspended') audioCtx.resume();
                    unmixOsc = audioCtx.createOscillator();
                    const gain = audioCtx.createGain();
                    unmixOsc.type = 'sawtooth';
                    unmixOsc.frequency.setValueAtTime(110, audioCtx.currentTime);
                    gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
                    unmixOsc.connect(gain);
                    gain.connect(audioCtx.destination);
                    unmixOsc.start();
                }
                drawABWaveform();
            } else {
                isUnmixPlaying = false;
                icon.textContent = '▶';
                text.textContent = 'Écouter le RAW';
                if (audioEl.querySelector('source')) audioEl.pause();
                if (unmixOsc) {
                    unmixOsc.stop();
                    unmixOsc = null;
                }
                cancelAnimationFrame(abAnimId);
            }
        }

        function drawABWaveform() {
            const canvas = document.getElementById('ab-waveform');
            if (!canvas) return;
            const ctx = canvas.getContext('2d');
            canvas.width = canvas.clientWidth;
            canvas.height = canvas.clientHeight;

            ctx.fillStyle = '#0D0D0D';
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            ctx.strokeStyle = '#FF6C00';
            ctx.lineWidth = 2;
            ctx.beginPath();
            const audioElement = document.getElementById('local-unmix-audio');
            const heroRendererActive = typeof heroWebGLActive !== 'undefined'
                && heroWebGLActive && heroWebGLInViewport && !document.hidden;
            const audioValues = isUnmixPlaying && !heroRendererActive
                ? VizionAudioEngine.update(audioElement, 1 / 60)
                : VizionAudioEngine.latest(audioElement);
            const energy = isUnmixPlaying
                ? audioValues.bass * 0.55 + audioValues.mid * 0.3 + audioValues.high * 0.15
                : 0;
            for (let x = 0; x < canvas.width; x += 6) {
                const amp = isUnmixPlaying ? 5 + energy * 28 : 4;
                const phase = x * 0.05 + performance.now() * 0.001;
                const y = canvas.height / 2 + Math.sin(phase) * amp;
                if (x === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }
            ctx.stroke();

            if (isUnmixPlaying) {
                abAnimId = requestAnimationFrame(drawABWaveform);
            }
        }


