        /* =========================================================
           5. PAGES EP, VISUALISEUR VIZZ.FM, LIKES & COMMENTAIRES
           ========================================================= */
        let currentEPKey = 'hiver';
        let currentTrack = null;
        let epPlaying = false;
        let vizzAnimId = null;
        let epAudio = null;

        function initializeEPPlayer() {
            epAudio = document.getElementById('ep-audio');
            epAudio.addEventListener('play', () => {
                epPlaying = true;
                updateEPPlayButton();
            });
            epAudio.addEventListener('pause', () => {
                epPlaying = false;
                updateEPPlayButton();
            });
            epAudio.addEventListener('ended', () => {
                epPlaying = false;
                updateEPPlayButton();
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

            document.getElementById('ep-header-title').textContent = ep.title;
            document.getElementById('ep-header-title').style.color = ep.color;
            document.getElementById('ep-mood-tag').textContent = ep.tag;

            // Mettre à jour la liste des tracks
            const list = document.getElementById('ep-tracklist');
            list.innerHTML = '';
            ep.tracks.forEach((track, index) => {
                const item = document.createElement('button');
                item.className = 'w-full text-left p-4 border-2 border-mk-paper/20 hover:border-mk-orange bg-[#141414] transition-all flex items-center justify-between gap-2';
                item.onclick = () => selectTrack(track);
                item.innerHTML = `
                    <div>
                        <div class="font-mono text-[10px] text-mk-orange">${track.status}</div>
                        <div class="font-condensed font-bold text-lg uppercase text-mk-paper">${index + 1}. ${track.title}</div>
                    </div>
                    <span class="font-mono text-xs text-mk-paper/60">${track.duration}</span>
                `;
                list.appendChild(item);
            });

            // Sélectionner la première track par défaut
            selectTrack(ep.tracks[0]);
            startVizzLoop();
        }

        function selectTrack(track) {
            currentTrack = track;
            epPlaying = false;
            updateEPPlayButton();
            if (epAudio) {
                epAudio.pause();
                if (epAudio.src) epAudio.currentTime = 0;
                if (track.audioUrl) {
                    epAudio.src = track.audioUrl;
                } else {
                    epAudio.removeAttribute('src');
                }
                epAudio.load();
            }
            document.getElementById('current-track-title').textContent = track.title;
            document.getElementById('current-track-status').textContent = track.status;
            updateEPTimeDisplay();
            
            updateLikeUI();
            renderComments();
        }

        function toggleEPPlayback() {
            if (!currentTrack) return;
            if (currentTrack.audioUrl) {
                if (!epAudio) {
                    console.error('Le lecteur audio EP n’a pas été initialisé.');
                    return;
                }
                if (epAudio.paused) {
                    epAudio.play().catch(error => {
                        console.error(`Impossible de lire le fichier audio : ${currentTrack.audioUrl}`, error);
                        epPlaying = false;
                        updateEPPlayButton();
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
            if (button) button.textContent = epPlaying ? '■' : '▶';
        }

        function updateEPTimeDisplay() {
            if (!currentTrack) return;
            const currentTime = epAudio ? formatPlaybackTime(epAudio.currentTime) : '00:00';
            const duration = epAudio && Number.isFinite(epAudio.duration) && epAudio.duration > 0
                ? formatPlaybackTime(epAudio.duration)
                : currentTrack.duration;
            document.getElementById('ep-time-display').textContent = `${currentTime} / ${duration}`;
        }

        function formatPlaybackTime(seconds) {
            if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
            const minutes = Math.floor(seconds / 60);
            const remainder = Math.floor(seconds % 60);
            return `${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`;
        }

        function startVizzLoop() {
            const canvas = document.getElementById('vizz-canvas');
            if (!canvas) return;
            const ctx = canvas.getContext('2d');

            function render() {
                canvas.width = canvas.clientWidth;
                canvas.height = canvas.clientHeight;
                const w = canvas.width;
                const h = canvas.height;
                const cx = w / 2;
                const cy = h / 2;

                ctx.fillStyle = '#0D0D0D';
                ctx.fillRect(0, 0, w, h);

                const epColor = EP_DATA[currentEPKey].color;
                const bars = 64;
                const radius = Math.min(w, h) * 0.22;

                // Visualiseur radial façon vizz.fm
                for (let i = 0; i < bars; i++) {
                    const angle = (i / bars) * Math.PI * 2;
                    const energy = epPlaying
                        ? (Math.sin(i * 0.35 + Date.now() * 0.008) * 0.5 + 0.5) * 65 + Math.random() * 18
                        : Math.sin(i * 0.2 + Date.now() * 0.002) * 8 + 10;

                    const x1 = cx + Math.cos(angle) * radius;
                    const y1 = cy + Math.sin(angle) * radius;
                    const x2 = cx + Math.cos(angle) * (radius + energy);
                    const y2 = cy + Math.sin(angle) * (radius + energy);

                    ctx.strokeStyle = i % 3 === 0 ? '#F4F1EA' : epColor;
                    ctx.lineWidth = epPlaying ? 4 : 2;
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

                vizzAnimId = requestAnimationFrame(render);
            }
            if (vizzAnimId) cancelAnimationFrame(vizzAnimId);
            render();
        }

        // Likes avec localStorage
        function getLikeKey() {
            return `maket_like_${currentTrack.id}`;
        }

        function updateLikeUI() {
            if (!currentTrack) return;
            const liked = localStorage.getItem(getLikeKey()) === 'true';
            document.getElementById('like-icon').textContent = liked ? '♥' : '♡';
            document.getElementById('like-icon').style.color = liked ? '#FF6C00' : '#F4F1EA';
            document.getElementById('like-count').textContent = currentTrack.baseLikes + (liked ? 1 : 0);
        }

        function toggleLikeCurrentTrack() {
            if (!currentTrack) return;
            const key = getLikeKey();
            const isLiked = localStorage.getItem(key) === 'true';
            localStorage.setItem(key, (!isLiked).toString());
            updateLikeUI();
        }

        // Commentaires avec localStorage
        function getCommentsKey() {
            return `maket_comments_${currentTrack.id}`;
        }

        function renderComments() {
            const list = document.getElementById('comments-list');
            const stored = JSON.parse(localStorage.getItem(getCommentsKey()) || '[]');
            
            if (stored.length === 0) {
                list.innerHTML = `<p class="font-mono text-xs text-mk-paper/40 italic">Aucun avis pour l'instant. Sois le premier à donner ton retour sur cette maquette.</p>`;
                return;
            }

            list.innerHTML = stored.map(c => `
                <div class="bg-mk-black border-l-2 border-mk-orange p-3">
                    <div class="flex justify-between text-[11px] font-mono text-mk-orange mb-1">
                        <span class="font-bold">${c.author}</span>
                        <span class="text-mk-paper/40">${c.date}</span>
                    </div>
                    <p class="font-mono text-sm text-mk-paper/90">${c.text}</p>
                </div>
            `).join('');
        }

        function submitComment(e) {
            e.preventDefault();
            if (!currentTrack) return;
            const authorInput = document.getElementById('comment-author');
            const textInput = document.getElementById('comment-text');
            const stored = JSON.parse(localStorage.getItem(getCommentsKey()) || '[]');

            stored.unshift({
                author: authorInput.value.trim(),
                text: textInput.value.trim(),
                date: new Date().toLocaleDateString('fr-FR')
            });

            localStorage.setItem(getCommentsKey(), JSON.stringify(stored));
            authorInput.value = '';
            textInput.value = '';
            renderComments();
        }


