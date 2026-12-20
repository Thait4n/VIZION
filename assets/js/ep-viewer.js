        /* =========================================================
           5. PAGES EP, VISUALISEUR VIZZ.FM, LIKES & COMMENTAIRES
           ========================================================= */
        let currentEPKey = 'hiver';
        let currentTrack = null;
        let epPlaying = false;
        let vizzAnimId = null;
        let epAudio = null;
        let isSeeking = false;
        const EP_VOLUME_STORAGE_KEY = 'vizion_ep_volume';

        function initializeEPPlayer() {
            epAudio = document.getElementById('ep-audio');
            const volumeControl = document.getElementById('ep-volume');
            const savedVolumeValue = localStorage.getItem(EP_VOLUME_STORAGE_KEY);
            const savedVolume = Number(savedVolumeValue);
            const initialVolume = savedVolumeValue !== null
                && Number.isFinite(savedVolume)
                && savedVolume >= 0
                && savedVolume <= 1
                ? savedVolume
                : 0.8;
            epAudio.volume = initialVolume;
            volumeControl.value = String(initialVolume);

            volumeControl.addEventListener('input', () => {
                epAudio.volume = Number(volumeControl.value);
                localStorage.setItem(EP_VOLUME_STORAGE_KEY, volumeControl.value);
            });
            const seekControl = document.getElementById('ep-seek');
            seekControl.addEventListener('pointerdown', () => {
                isSeeking = true;
            });
            seekControl.addEventListener('input', () => {
                isSeeking = true;
                updateEPTimeDisplay();
            });
            seekControl.addEventListener('change', seekEPToControlValue);
            seekControl.addEventListener('pointerup', () => {
                requestAnimationFrame(() => {
                    if (isSeeking) seekEPToControlValue();
                });
            });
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
            epAudio.addEventListener('timeupdate', updateEPTimeDisplay);
            updateEPCoverImages();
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

            // Mettre à jour la liste des tracks
            const list = document.getElementById('ep-tracklist');
            list.innerHTML = '';
            ep.tracks.forEach((track, index) => {
                const item = document.createElement('button');
                item.className = 'w-full text-left p-4 border-2 border-mk-paper/20 hover:border-mk-orange bg-[#141414] transition-all flex items-center justify-between gap-2';
                item.onclick = () => selectTrack(track, true);
                item.innerHTML = `
                    <div>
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
            const hasDuration = epAudio && Number.isFinite(epAudio.duration) && epAudio.duration > 0;
            seek.disabled = !hasDuration;
            const durationSeconds = hasDuration ? epAudio.duration : 0;
            const previewTime = isSeeking && durationSeconds
                ? (Number(seek.value) / 1000) * durationSeconds
                : epAudio?.currentTime || 0;
            const currentTime = formatPlaybackTime(previewTime);
            const duration = hasDuration
                ? formatPlaybackTime(durationSeconds)
                : currentTrack.duration;
            document.getElementById('ep-time-display').textContent = `${currentTime} / ${duration}`;
            if (!isSeeking) {
                seek.value = hasDuration
                    ? String(Math.round((epAudio.currentTime / durationSeconds) * 1000))
                    : '0';
            }
        }

        function seekEPToControlValue() {
            if (!epAudio || !Number.isFinite(epAudio.duration) || epAudio.duration <= 0) {
                isSeeking = false;
                return;
            }
            epAudio.currentTime = (Number(document.getElementById('ep-seek').value) / 1000) * epAudio.duration;
            isSeeking = false;
            updateEPTimeDisplay();
        }

        function formatPlaybackTime(seconds) {
            if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
            const minutes = Math.floor(seconds / 60);
            const remainder = Math.floor(seconds % 60);
            return `${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`;
        }

        function renderCurrentTrackTitle(title) {
            const element = document.getElementById('current-track-title');
            element.replaceChildren();
            title.split('_').forEach((part, index, parts) => {
                if (index > 0) element.appendChild(document.createTextNode('_'));
                element.appendChild(document.createTextNode(part));
                if (index < parts.length - 1) element.appendChild(document.createElement('wbr'));
            });
            element.title = title;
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
            connectEPVisualizerAudio(epAudio);
            epAudio.play().catch(error => {
                console.error('Lecture impossible depuis le timestamp:', error);
                setCommentStatus('Impossible de lancer la lecture.');
            });
            updateEPTimeDisplay();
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

        async function renderComments() {
            const list = document.getElementById('comments-list');
            list.replaceChildren();
            if (!currentTrack) return;
            if (!isSupabaseAvailable()) {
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
                list.replaceChildren();
                if (comments.length === 0) {
                    const empty = document.createElement('p');
                    empty.className = 'font-mono text-xs text-mk-paper/40 italic';
                    empty.textContent = "Aucun avis pour l'instant. Sois le premier à donner ton retour sur cette maquette.";
                    list.appendChild(empty);
                    setCommentStatus('');
                    return;
                }

                comments.forEach(comment => {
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
                    const content = document.createElement('p');
                    content.className = 'font-mono text-sm text-mk-paper/90';
                    appendTimestampText(content, comment.content);
                    card.append(header, content);
                    list.appendChild(card);
                });
                setCommentStatus('');
            } catch (error) {
                console.error('Erreur de chargement des commentaires:', error);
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

            try {
                const trackId = currentTrack.id;
                await window.MaketSupabase.addComment(trackId, pseudo, content);
                localStorage.setItem(COMMENT_AUTHOR_STORAGE_KEY, pseudo);
                authorInput.value = pseudo;
                textInput.value = '';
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


