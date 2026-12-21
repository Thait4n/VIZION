        /* =========================================================
           5. PAGES EP, VISUALISEUR VIZZ.FM, LIKES & COMMENTAIRES
           ========================================================= */
        let currentEPKey = 'hiver';
        let currentTrack = null;
        let epPlaying = false;
        let vizzAnimId = null;
        let epAudio = null;
        let isSeeking = false;
        let currentTrackPeaks = null;
        let currentTrackComments = [];
        let commentsSortMode = 'recent';
        let commentTimestampSeconds = 0;
        let commentTimestampEnabled = true;
        let commentTimestampPinned = false;
        let activeWaveformCommentId = null;
        let activeWaveformCommentTimer = null;
        const EP_VOLUME_STORAGE_KEY = 'vizion_ep_volume';

        function initializeEPPlayer() {
            epAudio = document.getElementById('ep-audio');
            const volumeControl = document.getElementById('ep-volume');
            if (navigator.audioSession) {
                navigator.audioSession.type = 'playback';
            }
            const savedVolumeValue = localStorage.getItem(EP_VOLUME_STORAGE_KEY);
            const savedVolume = Number(savedVolumeValue);
            const initialVolume = savedVolumeValue !== null
                && Number.isFinite(savedVolume)
                && savedVolume >= 0
                && savedVolume <= 1
                ? savedVolume
                : 0.8;
            epAudio.volume = 1;
            volumeControl.value = String(initialVolume);
            VizionAudioEngine.setVolume(epAudio, initialVolume);

            volumeControl.addEventListener('input', () => {
                const volume = Number(volumeControl.value);
                VizionAudioEngine.setVolume(epAudio, volume);
                localStorage.setItem(EP_VOLUME_STORAGE_KEY, volumeControl.value);
            });
            const seekControl = document.getElementById('ep-seek');
            seekControl.addEventListener('pointerdown', event => {
                event.preventDefault();
                isSeeking = true;
                seekControl.setPointerCapture?.(event.pointerId);
                seekEPFromPointerEvent(event);
            });
            seekControl.addEventListener('pointermove', event => {
                if (!isSeeking) return;
                event.preventDefault();
                seekEPFromPointerEvent(event);
            });
            seekControl.addEventListener('input', () => {
                isSeeking = true;
                if (currentTrackPeaks && epAudio && Number.isFinite(epAudio.duration) && epAudio.duration > 0) {
                    const targetTime = (Number(seekControl.value) / 1000) * epAudio.duration;
                    if (Math.abs(epAudio.currentTime - targetTime) > 0.05) {
                        epAudio.currentTime = targetTime;
                    }
                }
                handleEPTimeUpdate();
            });
            seekControl.addEventListener('change', () => {
                seekEPToControlValue();
            });
            seekControl.addEventListener('pointerup', event => {
                seekEPFromPointerEvent(event);
                seekEPToControlValue();
                seekControl.releasePointerCapture?.(event.pointerId);
            });
            seekControl.addEventListener('pointercancel', event => {
                isSeeking = false;
                seekControl.releasePointerCapture?.(event.pointerId);
            });
            initializeEPWaveform();
            initializeCommentTimestampControls();
            document.getElementById('comments-sort').addEventListener('click', toggleCommentsSort);
            updateCommentsSortButton();
            epAudio.addEventListener('play', () => {
                epPlaying = true;
                updateEPPlayButton();
                if (epVisualizerAudioConnected) updateEPVisualizerStatus('AUDIO_REACT // LIVE');
            });
            epAudio.addEventListener('pause', () => {
                epPlaying = !epAudio.paused;
                updateEPPlayButton();
                if (epVisualizerAudioConnected) updateEPVisualizerStatus('AUDIO_REACT // PAUSE');
            });
            epAudio.addEventListener('ended', () => {
                epPlaying = false;
                updateEPPlayButton();
                if (epVisualizerAudioConnected) updateEPVisualizerStatus('AUDIO_REACT // FIN');
            });
            epAudio.addEventListener('loadedmetadata', updateEPTimeDisplay);
            epAudio.addEventListener('timeupdate', handleEPTimeUpdate);
            epAudio.addEventListener('durationchange', () => {
                drawEPWaveform();
                renderWaveformMarkers(currentTrackComments);
            });
            updateEPCoverImages();
            updateEPTrackCounts();
        }

        function updateEPTrackCounts() {
            document.querySelectorAll('[data-ep-track-count]').forEach(element => {
                const ep = EP_DATA[element.dataset.epTrackCount];
                if (!ep || !Array.isArray(ep.tracks)) {
                    console.error(`Données introuvables pour le compteur de tracks : ${element.dataset.epTrackCount}`);
                    return;
                }
                const count = ep.tracks.length;
                element.textContent = `${count} ${count === 1 ? 'maquette brute' : 'maquettes brutes'}`;
            });
        }

        function updateEPCoverImages() {
            document.querySelectorAll('[data-ep-cover]').forEach(image => {
                const epKey = image.dataset.epCover;
                const coverUrl = EP_DATA[epKey].coverUrl;
                if (!coverUrl) return;

                image.addEventListener('error', () => {
                    console.error(`Pochette introuvable pour ${epKey} : ${coverUrl}`);
                    image.classList.add('hidden');
                }, { once: true });
                image.src = coverUrl;
                image.classList.remove('hidden');
            });
        }

        function openEP(epKey) {
            currentEPKey = epKey;
            const ep = EP_DATA[epKey];
            switchView('ep');
            document.getElementById('view-ep').style.setProperty('--ep-accent', ep.color);
            const visualizerAccent = epKey === 'ete' ? '#FFD600' : ep.color;
            document.getElementById('view-ep').style.setProperty('--ep-visualizer-accent', visualizerAccent);

            document.getElementById('ep-header-title').textContent = ep.title;
            document.getElementById('ep-header-title').style.color = ep.color;
            document.getElementById('ep-mood-tag').textContent = ep.tag;
            ['hiver', 'ete', 'rap'].forEach(key => {
                document.getElementById(`tab-${key}`).setAttribute('aria-pressed', String(key === epKey));
            });

            // Mettre à jour la liste des tracks
            const list = document.getElementById('ep-tracklist');
            list.innerHTML = '';
            ep.tracks.forEach((track, index) => {
                const item = document.createElement('button');
                item.className = 'w-full text-left p-4 border-2 border-mk-paper/20 hover:border-mk-orange bg-[#141414] transition-all';
                item.onclick = () => selectTrack(track, true);
                item.innerHTML = `
                    <span class="font-mono text-xs text-mk-paper/60">${index + 1}</span>
                    <div class="min-w-0">
                        <div class="font-mono text-[10px] ep-accent-text">${track.status}</div>
                        <div class="font-condensed font-bold text-lg uppercase text-mk-paper">${index + 1}. ${track.title}</div>
                    </div>
                    <span class="font-mono text-xs text-mk-paper/60">${track.duration}</span>
                `;
                list.appendChild(item);
            });
            const fullscreenTrackSelect = document.getElementById('fullscreen-track-select');
            fullscreenTrackSelect.replaceChildren();
            ep.tracks.forEach(track => {
                const option = document.createElement('option');
                option.value = track.id;
                option.textContent = track.title;
                fullscreenTrackSelect.appendChild(option);
            });

            // Sélectionner la première track par défaut
            selectTrack(ep.tracks[0]);
            initializeEPVisualizer();
            setEPVisualizerAccent(visualizerAccent);
            setEPVisualizerPreset(epKey);
        }

        function selectTrack(track, autoplay = false) {
            currentTrack = track;
            epPlaying = false;
            isSeeking = false;
            commentTimestampSeconds = 0;
            commentTimestampEnabled = true;
            commentTimestampPinned = false;
            activeWaveformCommentId = null;
            if (activeWaveformCommentTimer) clearTimeout(activeWaveformCommentTimer);
            document.getElementById('active-waveform-comment').classList.add('hidden');
            updateCommentTimestampUI();
            currentTrackComments = [];
            renderWaveformMarkers(currentTrackComments);
            loadTrackPeaks(track);
            updateEPPlayButton();
            const seek = document.getElementById('ep-seek');
            seek.value = '0';
            seek.disabled = true;
            const fullscreenTrackSelect = document.getElementById('fullscreen-track-select');
            if (fullscreenTrackSelect) fullscreenTrackSelect.value = track.id;
            if (epAudio) {
                epAudio.pause();
                VizionAudioEngine.reset(epAudio);
                if (epAudio.src) epAudio.currentTime = 0;
                if (track.audioUrl) {
                    epAudio.src = track.audioUrl;
                } else {
                    epAudio.removeAttribute('src');
                }
                epAudio.load();
                updateEPVisualizerStatus(epVisualizerAudioConnected ? 'AUDIO_REACT // PAUSE' : 'AUDIO_REACT // PRÊT');
                if (autoplay && track.audioUrl) {
                    connectEPVisualizerAudio(epAudio);
                    epAudio.play().catch(error => {
                        if (error.name === 'AbortError' && currentTrack !== track) return;
                        console.error(`Impossible de lire le fichier audio : ${track.audioUrl}`, error);
                        updateEPVisualizerStatus('AUDIO_REACT // ERREUR');
                    });
                }
            }
            renderCurrentTrackTitle(track.title);
            document.getElementById('current-track-status').textContent = track.status;
            updateEPTimeDisplay();
            updateMediaSession(track);
            
            updateLikeUI();
            renderComments();
            subscribeToCurrentTrack();
        }

        function selectFullscreenEPTrack() {
            const trackId = document.getElementById('fullscreen-track-select').value;
            const track = EP_DATA[currentEPKey].tracks.find(item => item.id === trackId);
            if (!track) {
                console.error(`Morceau introuvable pour l’EP ${currentEPKey} : ${trackId}`);
                return;
            }
            selectTrack(track, true);
        }

        function toggleEPPlayback() {
            if (!currentTrack) return;
            if (currentTrack.audioUrl) {
                if (!epAudio) {
                    console.error('Le lecteur audio EP n’a pas été initialisé.');
                    return;
                }
                if (epAudio.paused) {
                    VizionAudioEngine.resume().catch(error => {
                        console.error('Impossible de reprendre l’AudioContext du lecteur.', error);
                    });
                    connectEPVisualizerAudio(epAudio);
                    epAudio.play().catch(error => {
                        console.error(`Impossible de lire le fichier audio : ${currentTrack.audioUrl}`, error);
                        epPlaying = false;
                        updateEPPlayButton();
                        updateEPVisualizerStatus('AUDIO_REACT // ERREUR');
                    });
                } else {
                    epAudio.pause();
                }
                return;
            }

            epPlaying = !epPlaying;
            updateEPPlayButton();
        }

        function updateEPPlayButton() {
            const button = document.getElementById('ep-play-btn');
            if (button) {
                button.textContent = epPlaying ? '■' : '▶';
                button.setAttribute('aria-label', epPlaying ? 'Mettre en pause' : 'Lire le morceau');
            }
        }

        function updateEPTimeDisplay() {
            if (!currentTrack) return;
            const seek = document.getElementById('ep-seek');
            const durationSeconds = getEPDuration();
            const hasDuration = durationSeconds > 0;
            seek.disabled = !hasDuration;
            const previewTime = isSeeking && durationSeconds
                ? (Number(seek.value) / 1000) * durationSeconds
                : epAudio?.currentTime || 0;
            const currentTime = formatPlaybackTime(previewTime);
            const duration = hasDuration
                ? formatPlaybackTime(durationSeconds)
                : currentTrack.duration;
            document.getElementById('ep-time-display').textContent = `${currentTime} / ${duration}`;
            seek.setAttribute('aria-valuetext', `${currentTime} / ${duration}`);
            if (!isSeeking) {
                seek.value = hasDuration
                    ? String(Math.round((epAudio.currentTime / durationSeconds) * 1000))
                    : '0';
            }
        }

        function seekEPToControlValue() {
            const duration = getEPDuration();
            if (!epAudio || duration <= 0) {
                isSeeking = false;
                return;
            }
            epAudio.currentTime = (Number(document.getElementById('ep-seek').value) / 1000) * duration;
            isSeeking = false;
            handleEPTimeUpdate();
        }

        function seekEPFromPointerEvent(event, target = document.getElementById('ep-seek')) {
            const duration = getEPDuration();
            if (!epAudio || duration <= 0) return;
            const seekControl = document.getElementById('ep-seek');
            const bounds = target.getBoundingClientRect();
            if (!bounds.width) return;
            const ratio = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
            seekControl.value = String(Math.round(ratio * 1000));
            epAudio.currentTime = ratio * duration;
            handleEPTimeUpdate();
        }

        function updateMediaSession(track) {
            if (!('mediaSession' in navigator) || !track) return;
            const ep = EP_DATA[currentEPKey];
            navigator.mediaSession.metadata = new MediaMetadata({
                title: track.title,
                artist: 'Thatan',
                album: ep.title,
                artwork: ep.coverUrl ? [{ src: ep.coverUrl, sizes: '512x512', type: 'image/png' }] : []
            });
            navigator.mediaSession.setActionHandler('play', () => toggleEPPlayback());
            navigator.mediaSession.setActionHandler('pause', () => toggleEPPlayback());
            navigator.mediaSession.setActionHandler('seekbackward', event => {
                if (!epAudio) return;
                epAudio.currentTime = Math.max(0, epAudio.currentTime - (event.seekOffset || 10));
            });
            navigator.mediaSession.setActionHandler('seekforward', event => {
                if (!epAudio) return;
                epAudio.currentTime = Math.min(epAudio.duration || Infinity, epAudio.currentTime + (event.seekOffset || 10));
            });
        }

        function formatPlaybackTime(seconds) {
            if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
            const minutes = Math.floor(seconds / 60);
            const remainder = Math.floor(seconds % 60);
            return `${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`;
        }

        function formatTimecode(seconds) {
            const totalSeconds = Math.max(0, Math.floor(seconds));
            const minutes = Math.floor(totalSeconds / 60);
            return `${minutes}:${String(totalSeconds % 60).padStart(2, '0')}`;
        }

        function getCommentTimestamp(comment) {
            if (comment.timestamp_seconds === null || comment.timestamp_seconds === undefined
                || comment.timestamp_seconds === '') return null;
            const timestamp = Number(comment.timestamp_seconds);
            return Number.isFinite(timestamp) && timestamp >= 0 ? timestamp : null;
        }

        function getEPDuration() {
            if (currentTrackPeaks?.duration) return currentTrackPeaks.duration;
            if (epAudio && Number.isFinite(epAudio.duration) && epAudio.duration > 0) return epAudio.duration;
            const durationMatch = /^(\d+):([0-5]\d)$/.exec(currentTrack?.duration || '');
            return durationMatch ? Number(durationMatch[1]) * 60 + Number(durationMatch[2]) : 0;
        }

        function initializeEPWaveform() {
            const canvas = document.getElementById('ep-waveform');
            const container = document.getElementById('ep-waveform-container');
            if (!canvas || !container) return;
            container.style.touchAction = 'pan-y';
            container.addEventListener('pointerdown', event => {
                if (event.target !== container && event.target !== canvas) return;
                isSeeking = true;
                container.setPointerCapture?.(event.pointerId);
                seekEPFromPointerEvent(event, container);
            });
            container.addEventListener('pointermove', event => {
                if (!isSeeking || event.target !== container) return;
                seekEPFromPointerEvent(event, container);
            });
            container.addEventListener('pointerup', event => {
                if (!isSeeking || event.target !== container) return;
                seekEPFromPointerEvent(event, container);
                seekEPToControlValue();
                container.releasePointerCapture?.(event.pointerId);
            });
            container.addEventListener('pointercancel', event => {
                if (!isSeeking || event.target !== container) return;
                isSeeking = false;
                container.releasePointerCapture?.(event.pointerId);
            });
            container.addEventListener('pointermove', updateEPWaveformTooltip);
            container.addEventListener('pointerleave', () => {
                document.getElementById('ep-waveform-tooltip').classList.add('hidden');
            });
            window.addEventListener('resize', () => {
                drawEPWaveform();
                renderWaveformMarkers(currentTrackComments);
            });
            if ('ResizeObserver' in window) {
                new ResizeObserver(() => {
                    drawEPWaveform();
                    renderWaveformMarkers(currentTrackComments);
                }).observe(container);
            }
        }

        async function loadTrackPeaks(track) {
            const canvas = document.getElementById('ep-waveform');
            const seek = document.getElementById('ep-seek');
            currentTrackPeaks = null;
            canvas.classList.add('hidden');
            seek.classList.remove('absolute', 'inset-0', 'z-20', 'h-full', 'opacity-0');
            seek.classList.add('w-full');
            seek.classList.remove('hidden');
            drawEPWaveform();
            renderWaveformMarkers(currentTrackComments);

            try {
                const response = await fetch(`assets/peaks/${encodeURIComponent(track.id)}.json`);
                if (!response.ok) {
                    if (response.status !== 404) console.error(`Chargement des données waveform impossible (${response.status}).`);
                    return;
                }
                const peaks = await response.json();
                if (!currentTrack || currentTrack.id !== track.id) return;
                if (!Number.isFinite(peaks.duration) || peaks.duration <= 0
                    || !Array.isArray(peaks.peaks) || peaks.peaks.length === 0
                    || peaks.peaks.some(value => !Number.isFinite(value) || value < 0 || value > 1)) {
                    throw new Error(`Données waveform invalides pour ${track.id}.`);
                }
                currentTrackPeaks = peaks;
                canvas.classList.remove('hidden');
                seek.classList.remove('w-full');
                seek.classList.add('absolute', 'inset-0', 'z-20', 'h-full', 'opacity-0', 'cursor-pointer');
                canvas.setAttribute('aria-valuemax', String(Math.floor(getEPDuration())));
                drawEPWaveform();
                renderWaveformMarkers(currentTrackComments);
            } catch (error) {
                console.error('Erreur de chargement des données waveform:', error);
            }
        }

        function drawEPWaveform() {
            const canvas = document.getElementById('ep-waveform');
            if (!canvas || !currentTrackPeaks || !canvas.clientWidth || !canvas.clientHeight) return;
            const ratio = Math.min(window.devicePixelRatio || 1, 2);
            const width = canvas.clientWidth;
            const height = canvas.clientHeight;
            canvas.width = Math.round(width * ratio);
            canvas.height = Math.round(height * ratio);
            const context = canvas.getContext('2d');
            context.setTransform(ratio, 0, 0, ratio, 0, 0);
            context.clearRect(0, 0, width, height);

            const duration = getEPDuration();
            const progress = duration > 0 ? Math.min(1, (epAudio?.currentTime || 0) / duration) : 0;
            const count = Math.min(currentTrackPeaks.peaks.length, Math.max(1, Math.floor(width / 3)));
            const gap = count > 1 ? 1 : 0;
            const barWidth = (width - gap * (count - 1)) / count;
            const accent = getComputedStyle(document.getElementById('view-ep'))
                .getPropertyValue('--ep-accent').trim() || '#FF6C00';

            for (let index = 0; index < count; index++) {
                const peakIndex = Math.floor(index * currentTrackPeaks.peaks.length / count);
                const peak = currentTrackPeaks.peaks[peakIndex];
                const barHeight = Math.max(2, peak * height * 0.88);
                const x = index * (barWidth + gap);
                const y = (height - barHeight) / 2;
                context.fillStyle = (index + 0.5) / count <= progress ? accent : '#555555';
                context.fillRect(x, y, barWidth, barHeight);
            }

            const playheadX = progress * width;
            context.fillStyle = '#F4F1EA';
            context.fillRect(Math.max(0, playheadX - 1), 0, 2, height);
        }

        function updateEPWaveformTooltip(event) {
            if (!currentTrackPeaks) return;
            const duration = getEPDuration();
            const bounds = event.currentTarget.getBoundingClientRect();
            const ratio = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
            const tooltip = document.getElementById('ep-waveform-tooltip');
            tooltip.textContent = formatTimecode(ratio * duration);
            tooltip.style.left = `${Math.max(0, Math.min(bounds.width - 48, ratio * bounds.width))}px`;
            tooltip.classList.remove('hidden');
        }

        function renderWaveformMarkers(comments) {
            const markers = document.getElementById('ep-waveform-markers');
            const container = document.getElementById('ep-waveform-container');
            const duration = getEPDuration();
            markers.replaceChildren();
            if (!duration || !container.clientWidth) return;

            const timedComments = comments.filter(comment => {
                const seconds = getCommentTimestamp(comment);
                return seconds !== null && seconds <= duration;
            }).sort((left, right) => Number(left.timestamp_seconds) - Number(right.timestamp_seconds));
            const minimumGap = 18 / container.clientWidth;
            const groups = [];
            for (const comment of timedComments) {
                const position = Number(comment.timestamp_seconds) / duration;
                const lastGroup = groups[groups.length - 1];
                if (lastGroup && position - lastGroup.position < minimumGap) {
                    lastGroup.comments.push(comment);
                    lastGroup.position = lastGroup.comments.reduce(
                        (sum, item) => sum + Number(item.timestamp_seconds) / duration,
                        0
                    ) / lastGroup.comments.length;
                } else {
                    groups.push({ position, comments: [comment] });
                }
            }

            groups.forEach(group => {
                const first = group.comments[0];
                const time = Number(first.timestamp_seconds);
                const marker = document.createElement('button');
                marker.type = 'button';
                marker.className = 'pointer-events-auto absolute top-1/2 z-10 flex h-5 min-w-5 -translate-x-1/2 -translate-y-1/2 items-center justify-center border border-mk-paper bg-mk-black px-1 font-mono text-[9px] font-bold text-mk-paper hover:bg-mk-orange hover:text-mk-black focus:outline focus:outline-2 focus:outline-mk-paper';
                marker.style.left = `${Math.max(0, Math.min(100, group.position * 100))}%`;
                marker.textContent = group.comments.length > 1
                    ? String(group.comments.length)
                    : String(first.pseudo || '?').slice(0, 1).toUpperCase();
                marker.setAttribute('aria-label', group.comments.length > 1
                    ? `${group.comments.length} commentaires autour de ${formatTimecode(time)}`
                    : `Commentaire de ${first.pseudo} à ${formatTimecode(time)}`);
                marker.title = group.comments.map(comment =>
                    `${comment.pseudo} @ ${formatTimecode(Number(comment.timestamp_seconds))}: ${comment.content}`
                ).join('\n');
                marker.addEventListener('pointerenter', () => showWaveformMarkerTooltip(group));
                marker.addEventListener('focus', () => showWaveformMarkerTooltip(group));
                marker.addEventListener('pointerleave', () => {
                    document.getElementById('ep-waveform-tooltip').classList.add('hidden');
                });
                marker.addEventListener('blur', () => {
                    document.getElementById('ep-waveform-tooltip').classList.add('hidden');
                });
                marker.addEventListener('click', () => {
                    showWaveformMarkerTooltip(group);
                    seekToTimestamp(time);
                });
                markers.appendChild(marker);
            });
        }

        function showWaveformMarkerTooltip(group) {
            const tooltip = document.getElementById('ep-waveform-tooltip');
            tooltip.replaceChildren();
            group.comments.forEach(comment => {
                const line = document.createElement('p');
                line.className = 'mb-1 last:mb-0';
                line.textContent = `${comment.pseudo} @ ${formatTimecode(Number(comment.timestamp_seconds))}: ${comment.content}`;
                tooltip.appendChild(line);
            });
            const container = document.getElementById('ep-waveform-container');
            tooltip.style.left = `${Math.min(
                Math.max(0, group.position * container.clientWidth),
                Math.max(0, container.clientWidth - 240)
            )}px`;
            tooltip.classList.remove('hidden');
        }

        function handleEPTimeUpdate() {
            updateEPTimeDisplay();
            if (commentTimestampEnabled && !commentTimestampPinned && epAudio) {
                commentTimestampSeconds = Math.floor(epAudio.currentTime);
                updateCommentTimestampUI();
            }
            drawEPWaveform();
            updateActiveWaveformComment();
        }

        function updateActiveWaveformComment() {
            if (!epAudio || epAudio.paused) return;
            const comment = currentTrackComments.find(item => {
                const seconds = getCommentTimestamp(item);
                return seconds !== null && Math.abs(epAudio.currentTime - seconds) < 0.8;
            });
            if (!comment || comment.id === activeWaveformCommentId) return;

            activeWaveformCommentId = comment.id;
            const panel = document.getElementById('active-waveform-comment');
            document.getElementById('active-waveform-comment-author').textContent =
                `${comment.pseudo} @ ${formatTimecode(Number(comment.timestamp_seconds))}`;
            document.getElementById('active-waveform-comment-content').textContent = comment.content;
            panel.classList.remove('is-fading');
            panel.classList.remove('hidden');
            if (activeWaveformCommentTimer) clearTimeout(activeWaveformCommentTimer);
            activeWaveformCommentTimer = setTimeout(() => {
                panel.classList.add('is-fading');
                activeWaveformCommentId = null;
                activeWaveformCommentTimer = setTimeout(() => panel.classList.add('hidden'), 350);
            }, 4000);
        }

        function initializeCommentTimestampControls() {
            const textInput = document.getElementById('comment-text');
            const pill = document.getElementById('comment-timestamp-pill');
            const input = document.getElementById('comment-timestamp-input');
            textInput.addEventListener('input', () => {
                if (commentTimestampPinned) return;
                commentTimestampPinned = true;
                commentTimestampSeconds = Math.floor(epAudio?.currentTime || 0);
                updateCommentTimestampUI();
            });
            pill.addEventListener('click', () => {
                commentTimestampPinned = true;
                input.value = formatTimecode(commentTimestampSeconds);
                pill.classList.add('hidden');
                input.classList.remove('hidden');
                input.focus();
                input.select();
            });
            input.addEventListener('keydown', event => {
                if (event.key === 'Enter') {
                    event.preventDefault();
                    commitCommentTimestamp();
                } else if (event.key === 'Escape') {
                    input.value = formatTimecode(commentTimestampSeconds);
                    pill.classList.remove('hidden');
                    input.classList.add('hidden');
                }
            });
            input.addEventListener('blur', commitCommentTimestamp);
            document.getElementById('comment-timestamp-clear').addEventListener('click', () => {
                commentTimestampEnabled = false;
                updateCommentTimestampUI();
            });
            document.getElementById('comment-timestamp-add').addEventListener('click', () => {
                commentTimestampEnabled = true;
                commentTimestampPinned = false;
                commentTimestampSeconds = Math.floor(epAudio?.currentTime || 0);
                updateCommentTimestampUI();
            });
        }

        function parseTimecode(value) {
            const match = /^(\d+):([0-5]\d)$/.exec(value.trim());
            if (!match) return null;
            const seconds = Number(match[1]) * 60 + Number(match[2]);
            return Number.isSafeInteger(seconds) ? seconds : null;
        }

        function commitCommentTimestamp() {
            const input = document.getElementById('comment-timestamp-input');
            if (input.classList.contains('hidden')) return;
            const parsed = parseTimecode(input.value);
            const duration = getEPDuration();
            if (parsed === null || (duration > 0 && parsed > duration)) {
                setCommentStatus('Entre un timecode valide, compris dans la durée du morceau.');
                input.value = formatTimecode(commentTimestampSeconds);
                input.classList.add('hidden');
                document.getElementById('comment-timestamp-pill').classList.remove('hidden');
                return;
            }
            commentTimestampSeconds = parsed;
            commentTimestampPinned = true;
            input.classList.add('hidden');
            document.getElementById('comment-timestamp-pill').classList.remove('hidden');
            updateCommentTimestampUI();
        }

        function updateCommentTimestampUI() {
            const pill = document.getElementById('comment-timestamp-pill');
            if (!pill) return;
            const enabled = commentTimestampEnabled;
            pill.classList.toggle('hidden', !enabled);
            document.getElementById('comment-timestamp-input').classList.add('hidden');
            document.getElementById('comment-timestamp-clear').classList.toggle('hidden', !enabled);
            document.getElementById('comment-timestamp-add').classList.toggle('hidden', enabled);
            pill.textContent = `@ ${formatTimecode(commentTimestampSeconds)}`;
            pill.setAttribute('aria-label', `Modifier le timecode ${formatTimecode(commentTimestampSeconds)}`);
        }

        function renderCurrentTrackTitle(title) {
            const element = document.getElementById('current-track-title');
            const visualizer = document.getElementById('ep-visualizer');
            element.replaceChildren();
            title.split('_').forEach((part, index, parts) => {
                if (index > 0) element.appendChild(document.createTextNode('_'));
                element.appendChild(document.createTextNode(part));
                if (index < parts.length - 1) element.appendChild(document.createElement('wbr'));
            });
            element.title = title;
            if (visualizer) visualizer.setAttribute('data-mobile-title', title);
            element.classList.toggle('ep-track-title--long', title.length > 32);
        }

        function startVizzLoop() {
            const canvas = document.getElementById('vizz-canvas');
            if (!canvas) return;
            const ctx = canvas.getContext('2d');
            let previousTime = performance.now();
            let elapsed = 0;

            function render() {
                vizzAnimId = null;
                if (!epVisualizerActive || !epVisualizerInViewport || document.hidden) return;

                const now = performance.now();
                const deltaTime = Math.min((now - previousTime) / 1000, 0.05);
                previousTime = now;
                elapsed += deltaTime;
                const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
                canvas.width = Math.round(canvas.clientWidth * pixelRatio);
                canvas.height = Math.round(canvas.clientHeight * pixelRatio);
                ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
                const cssWidth = canvas.clientWidth;
                const cssHeight = canvas.clientHeight;
                const cx = cssWidth / 2;
                const cy = cssHeight / 2;

                ctx.fillStyle = '#0D0D0D';
                ctx.fillRect(0, 0, cssWidth, cssHeight);

                const epColor = getComputedStyle(document.getElementById('view-ep'))
                    .getPropertyValue('--ep-visualizer-accent').trim()
                    || getComputedStyle(document.getElementById('view-ep'))
                        .getPropertyValue('--ep-accent').trim()
                    || EP_DATA[currentEPKey].color;
                const bars = 64;
                const radius = Math.min(cssWidth, cssHeight) * 0.22;
                const delta = Math.min(deltaTime || 1 / 60, 0.05);
                const audioValues = VizionAudioEngine.update(epAudio, delta);
                const bandValues = [audioValues.bass, audioValues.mid, audioValues.high];
                const motionScale = epVisualizerReducedMotion ? 0.08 : 1;

                for (let i = 0; i < bars; i++) {
                    const angle = (i / bars) * Math.PI * 2;
                    const band = bandValues[Math.floor(i / (bars / bandValues.length))];
                    const energy = 8 + band * 48 + Math.sin(i * 0.35 + elapsed * 0.2) * 3 * motionScale;

                    const x1 = cx + Math.cos(angle) * radius;
                    const y1 = cy + Math.sin(angle) * radius;
                    const x2 = cx + Math.cos(angle) * (radius + energy);
                    const y2 = cy + Math.sin(angle) * (radius + energy);

                    ctx.strokeStyle = i % 3 === 0 ? '#F4F1EA' : epColor;
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.moveTo(x1, y1);
                    ctx.lineTo(x2, y2);
                    ctx.stroke();
                }

                // Cercle central brutaliste
                ctx.beginPath();
                ctx.arc(cx, cy, radius * 0.85, 0, Math.PI * 2);
                ctx.strokeStyle = epColor;
                ctx.lineWidth = 2;
                ctx.stroke();

                VizionAudioEngine.renderDebug(audioValues, 1 / Math.max(delta, 0.001));
                vizzAnimId = requestAnimationFrame(render);
            }
            if (vizzAnimId) cancelAnimationFrame(vizzAnimId);
            render();
        }

        let currentLiked = false;
        let currentLikeCount = null;
        let currentCommentsChannelCleanup = null;
        let likeRequestInFlight = false;
        const COMMENT_AUTHOR_STORAGE_KEY = 'maket_comment_author';

        function setCommentStatus(message = '') {
            const status = document.getElementById('comments-status');
            if (!status) return;
            status.textContent = message;
            status.classList.toggle('hidden', !message);
        }

        function isSupabaseAvailable() {
            return Boolean(window.MaketSupabase && window.MaketSupabase.isConfigured());
        }

        async function updateLikeUI() {
            if (!currentTrack) return;
            const icon = document.getElementById('like-icon');
            const count = document.getElementById('like-count');
            if (!isSupabaseAvailable()) {
                icon.textContent = '♡';
                icon.style.color = '#F4F1EA';
                count.textContent = '—';
                setCommentStatus('Likes et avis momentanément indisponibles.');
                return;
            }

            icon.textContent = '♡';
            icon.style.color = '#F4F1EA';
            count.textContent = '—';
            try {
                const [stats, liked] = await Promise.all([
                    window.MaketSupabase.getStats(currentTrack.id),
                    window.MaketSupabase.hasLiked(currentTrack.id)
                ]);
                if (!currentTrack) return;
                currentLikeCount = Math.max(0, Number(stats.likes_count) || 0);
                currentLiked = liked;
                icon.textContent = liked ? '♥' : '♡';
                icon.style.color = liked
                    ? getComputedStyle(document.getElementById('view-ep')).getPropertyValue('--ep-accent').trim()
                    : '#F4F1EA';
                count.textContent = String(currentLikeCount);
                setCommentStatus('');
            } catch (error) {
                console.error('Erreur de chargement des likes:', error);
                setCommentStatus('Likes et avis momentanément indisponibles.');
            }
        }

        async function toggleLikeCurrentTrack() {
            if (!currentTrack || likeRequestInFlight) return;
            if (!isSupabaseAvailable()) {
                setCommentStatus('Likes et avis momentanément indisponibles.');
                return;
            }
            likeRequestInFlight = true;
            const previousLiked = currentLiked;
            const previousCount = currentLikeCount;
            currentLiked = !previousLiked;
            currentLikeCount = Math.max(0, (previousCount || 0) + (currentLiked ? 1 : -1));
            const icon = document.getElementById('like-icon');
            const count = document.getElementById('like-count');
            icon.textContent = currentLiked ? '♥' : '♡';
            icon.style.color = currentLiked
                ? getComputedStyle(document.getElementById('view-ep')).getPropertyValue('--ep-accent').trim()
                : '#F4F1EA';
            count.textContent = String(currentLikeCount);

            try {
                const trackId = currentTrack.id;
                const liked = await window.MaketSupabase.toggleLike(trackId);
                if (currentTrack.id !== trackId) return;
                currentLiked = liked;
                await refreshTrackStats();
            } catch (error) {
                currentLiked = previousLiked;
                currentLikeCount = previousCount;
                icon.textContent = previousLiked ? '♥' : '♡';
                icon.style.color = previousLiked
                    ? getComputedStyle(document.getElementById('view-ep')).getPropertyValue('--ep-accent').trim()
                    : '#F4F1EA';
                count.textContent = previousCount === null ? '—' : String(previousCount);
                console.error('Erreur lors du like:', error);
                setCommentStatus('Impossible de mettre à jour le like.');
            } finally {
                likeRequestInFlight = false;
            }
        }

        async function refreshTrackStats() {
            if (!currentTrack || !isSupabaseAvailable()) return;
            try {
                const stats = await window.MaketSupabase.getStats(currentTrack.id);
                if (!currentTrack) return;
                currentLikeCount = Math.max(0, Number(stats.likes_count) || 0);
                document.getElementById('like-count').textContent = String(currentLikeCount);
            } catch (error) {
                console.error('Erreur de rafraîchissement des compteurs:', error);
            }
        }

        function seekToTimestamp(seconds) {
            if (!epAudio || !Number.isFinite(epAudio.duration) || epAudio.duration <= 0) {
                setCommentStatus('Le morceau doit être chargé avant de rejoindre ce timestamp.');
                return;
            }
            epAudio.currentTime = Math.min(seconds, epAudio.duration);
            handleEPTimeUpdate();
            connectEPVisualizerAudio(epAudio);
            epAudio.play().catch(error => {
                console.error('Lecture impossible depuis le timestamp:', error);
                setCommentStatus('Impossible de lancer la lecture.');
            });
        }

        function appendTimestampText(parent, text) {
            const timestampRegex = /\b(\d{1,2}):(\d{2})\b/g;
            let cursor = 0;
            let match;
            while ((match = timestampRegex.exec(text)) !== null) {
                if (match.index > cursor) {
                    parent.appendChild(document.createTextNode(text.slice(cursor, match.index)));
                }
                const secondsValue = Number(match[1]) * 60 + Number(match[2]);
                if (Number(match[2]) < 60) {
                    const link = document.createElement('button');
                    link.type = 'button';
                    link.className = 'text-mk-orange underline decoration-mk-orange/50 underline-offset-2 hover:text-mk-yellow';
                    link.textContent = match[0];
                    link.addEventListener('click', () => seekToTimestamp(secondsValue));
                    parent.appendChild(link);
                } else {
                    parent.appendChild(document.createTextNode(match[0]));
                }
                cursor = match.index + match[0].length;
            }
            if (cursor < text.length) parent.appendChild(document.createTextNode(text.slice(cursor)));
        }

        function toggleCommentsSort() {
            commentsSortMode = commentsSortMode === 'recent' ? 'timecode' : 'recent';
            updateCommentsSortButton();
            if (currentTrack) renderComments();
        }

        function updateCommentsSortButton() {
            const button = document.getElementById('comments-sort');
            if (!button) return;
            button.textContent = commentsSortMode === 'recent' ? 'Par timecode' : 'Récents';
            button.setAttribute('aria-label', commentsSortMode === 'recent'
                ? 'Trier les commentaires par timecode'
                : 'Trier les commentaires par date récente');
        }

        async function renderComments() {
            const list = document.getElementById('comments-list');
            list.replaceChildren();
            if (!currentTrack) return;
            if (!isSupabaseAvailable()) {
                currentTrackComments = [];
                renderWaveformMarkers(currentTrackComments);
                const unavailable = document.createElement('p');
                unavailable.className = 'font-mono text-xs text-mk-paper/40 italic';
                unavailable.textContent = 'Likes et avis momentanément indisponibles.';
                list.appendChild(unavailable);
                setCommentStatus('Likes et avis momentanément indisponibles.');
                return;
            }

            const loading = document.createElement('p');
            loading.className = 'font-mono text-xs text-mk-paper/40 italic';
            loading.textContent = 'Chargement des avis...';
            list.appendChild(loading);
            try {
                const trackId = currentTrack.id;
                const comments = await window.MaketSupabase.getComments(trackId);
                if (!currentTrack || currentTrack.id !== trackId) return;
                currentTrackComments = comments;
                renderWaveformMarkers(comments);
                list.replaceChildren();
                if (comments.length === 0) {
                    const empty = document.createElement('p');
                    empty.className = 'font-mono text-xs text-mk-paper/40 italic';
                    empty.textContent = "Aucun avis pour l'instant. Sois le premier à donner ton retour sur cette maquette.";
                    list.appendChild(empty);
                    setCommentStatus('');
                    return;
                }

                const sortedComments = [...comments];
                if (commentsSortMode === 'timecode') {
                    sortedComments.sort((left, right) => {
                        const leftTime = getCommentTimestamp(left) ?? Number.POSITIVE_INFINITY;
                        const rightTime = getCommentTimestamp(right) ?? Number.POSITIVE_INFINITY;
                        return leftTime - rightTime;
                    });
                }

                sortedComments.forEach(comment => {
                    const card = document.createElement('div');
                    card.className = 'bg-mk-black border-l-2 border-mk-orange p-3';
                    const header = document.createElement('div');
                    header.className = 'flex justify-between text-[11px] font-mono text-mk-orange mb-1';
                    const pseudo = document.createElement('span');
                    pseudo.className = 'font-bold';
                    pseudo.textContent = comment.pseudo;
                    const date = document.createElement('span');
                    date.className = 'text-mk-paper/40';
                    date.textContent = comment.created_at
                        ? new Date(comment.created_at).toLocaleDateString('fr-FR')
                        : '';
                    header.append(pseudo, date);
                    const commentTimestamp = getCommentTimestamp(comment);
                    if (commentTimestamp !== null) {
                        const timestamp = commentTimestamp;
                        const timestampButton = document.createElement('button');
                        timestampButton.type = 'button';
                        timestampButton.className = 'mr-2 border border-mk-orange/60 px-1.5 py-0.5 font-mono text-[10px] text-mk-orange hover:bg-mk-orange hover:text-mk-black';
                        timestampButton.textContent = formatTimecode(timestamp);
                        timestampButton.setAttribute('aria-label', `Aller à ${formatTimecode(timestamp)}`);
                        timestampButton.addEventListener('click', () => seekToTimestamp(timestamp));
                        header.insertBefore(timestampButton, date);
                    }
                    const content = document.createElement('p');
                    content.className = 'font-mono text-sm text-mk-paper/90';
                    appendTimestampText(content, comment.content);
                    card.append(header, content);
                    list.appendChild(card);
                });
                setCommentStatus('');
            } catch (error) {
                console.error('Erreur de chargement des commentaires:', error);
                currentTrackComments = [];
                renderWaveformMarkers(currentTrackComments);
                list.replaceChildren();
                setCommentStatus('Likes et avis momentanément indisponibles.');
            }
        }

        async function submitComment(e) {
            e.preventDefault();
            if (!currentTrack) return;
            if (!isSupabaseAvailable()) {
                setCommentStatus('Likes et avis momentanément indisponibles.');
                return;
            }

            const authorInput = document.getElementById('comment-author');
            const textInput = document.getElementById('comment-text');
            const pseudo = authorInput.value.trim();
            const content = textInput.value.trim();
            if (pseudo.length < 2 || pseudo.length > 24) {
                setCommentStatus('Le pseudo doit contenir entre 2 et 24 caractères.');
                return;
            }
            if (content.length < 1 || content.length > 500) {
                setCommentStatus('Le message doit contenir entre 1 et 500 caractères.');
                return;
            }
            const timestampSeconds = commentTimestampEnabled ? commentTimestampSeconds : null;
            const duration = getEPDuration();
            if (timestampSeconds !== null && (!Number.isFinite(timestampSeconds)
                || timestampSeconds < 0 || (duration > 0 && timestampSeconds > duration))) {
                setCommentStatus('Le timecode doit être compris dans la durée du morceau.');
                return;
            }
            try {
                const trackId = currentTrack.id;
                await window.MaketSupabase.addComment(trackId, pseudo, content, timestampSeconds);
                localStorage.setItem(COMMENT_AUTHOR_STORAGE_KEY, pseudo);
                authorInput.value = pseudo;
                textInput.value = '';
                commentTimestampEnabled = true;
                commentTimestampPinned = false;
                commentTimestampSeconds = Math.floor(epAudio?.currentTime || 0);
                updateCommentTimestampUI();
                setCommentStatus('');
                await renderComments();
                await refreshTrackStats();
            } catch (error) {
                const message = String(error.message || '');
                const hint = String(error.hint || '');
                if (message.includes('comment_rejected') || hint.includes('modération')) {
                    setCommentStatus('Message refusé par la modération.');
                } else if (message.includes('rate_limited') || hint.includes('Doucement')) {
                    setCommentStatus('Doucement, attends un peu avant de reposter.');
                } else {
                    console.error('Erreur lors de l’envoi du commentaire:', error);
                    setCommentStatus('Impossible d’envoyer le commentaire pour le moment.');
                }
            }
        }

        function initializeCommentAuthor() {
            const authorInput = document.getElementById('comment-author');
            if (!authorInput) return;
            const savedAuthor = localStorage.getItem(COMMENT_AUTHOR_STORAGE_KEY);
            if (savedAuthor) authorInput.value = savedAuthor;
        }

        function subscribeToCurrentTrack() {
            if (currentCommentsChannelCleanup) {
                currentCommentsChannelCleanup();
                currentCommentsChannelCleanup = null;
            }
            if (!currentTrack || !isSupabaseAvailable()) return;
            currentCommentsChannelCleanup = window.MaketSupabase.subscribe(currentTrack.id, async event => {
                if (!currentTrack) return;
                if (event.type === 'comments') await renderComments();
                await refreshTrackStats();
                if (event.type === 'likes') {
                    try {
                        currentLiked = await window.MaketSupabase.hasLiked(currentTrack.id);
                        const icon = document.getElementById('like-icon');
                        icon.textContent = currentLiked ? '♥' : '♡';
                        icon.style.color = currentLiked
                            ? getComputedStyle(document.getElementById('view-ep')).getPropertyValue('--ep-accent').trim()
                            : '#F4F1EA';
                    } catch (error) {
                        console.error('Erreur de synchronisation du like:', error);
                    }
                }
            });
        }


