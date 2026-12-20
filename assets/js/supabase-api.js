        (function () {
            const config = window.MAKET_SUPABASE_CONFIG || {};
            let client = null;
            let currentUser = null;
            let initializationPromise = null;

            function getClient() {
                if (client) return client;
                if (!config.url || !config.anonKey) {
                    throw new Error('Supabase n’est pas configuré.');
                }
                if (!window.supabase || typeof window.supabase.createClient !== 'function') {
                    throw new Error('Le client Supabase est indisponible.');
                }
                client = window.supabase.createClient(config.url, config.anonKey, {
                    auth: {
                        persistSession: true,
                        autoRefreshToken: true,
                        detectSessionInUrl: false
                    }
                });
                return client;
            }

            async function ensureSession() {
                if (currentUser) return currentUser;
                if (!initializationPromise) {
                    initializationPromise = (async () => {
                        const db = getClient();
                        const { data: sessionData, error: sessionError } = await db.auth.getSession();
                        if (sessionError) throw sessionError;
                        if (sessionData.session) {
                            currentUser = sessionData.session.user;
                            return currentUser;
                        }
                        const { data, error } = await db.auth.signInAnonymously();
                        if (error) throw error;
                        currentUser = data.user;
                        return currentUser;
                    })();
                }
                return initializationPromise;
            }

            async function getStats(trackId) {
                const db = getClient();
                const { data, error } = await db
                    .from('track_stats')
                    .select('likes_count,comments_count')
                    .eq('track_id', trackId)
                    .maybeSingle();
                if (error) throw error;
                return data || { likes_count: 0, comments_count: 0 };
            }

            async function hasLiked(trackId) {
                const user = await ensureSession();
                const db = getClient();
                const { data, error } = await db
                    .from('likes')
                    .select('track_id')
                    .eq('track_id', trackId)
                    .eq('user_id', user.id)
                    .maybeSingle();
                if (error) throw error;
                return Boolean(data);
            }

            async function toggleLike(trackId) {
                const user = await ensureSession();
                const db = getClient();
                const { data: existing, error: readError } = await db
                    .from('likes')
                    .select('track_id')
                    .eq('track_id', trackId)
                    .eq('user_id', user.id)
                    .maybeSingle();
                if (readError) throw readError;

                if (existing) {
                    const { error } = await db
                        .from('likes')
                        .delete()
                        .eq('track_id', trackId)
                        .eq('user_id', user.id);
                    if (error) throw error;
                    return false;
                }

                const { error } = await db
                    .from('likes')
                    .insert({ track_id: trackId, user_id: user.id });
                if (error) throw error;
                return true;
            }

            async function getComments(trackId) {
                const db = getClient();
                const { data, error } = await db
                    .from('comments')
                    .select('id,pseudo,content,timestamp_seconds,created_at,status')
                    .eq('track_id', trackId)
                    .eq('status', 'visible')
                    .order('created_at', { ascending: false });
                if (error) throw error;
                return data || [];
            }

            async function addComment(trackId, pseudo, content, timestampSeconds) {
                const user = await ensureSession();
                const db = getClient();
                const cleanPseudo = pseudo.trim();
                const cleanContent = content.trim();
                let cleanTimestamp = null;
                if (timestampSeconds === null) {
                    cleanTimestamp = null;
                } else if (timestampSeconds !== undefined) {
                    if (!Number.isSafeInteger(timestampSeconds) || timestampSeconds < 0) {
                        throw new Error('Le timecode doit être un nombre entier positif.');
                    }
                    cleanTimestamp = timestampSeconds;
                } else {
                    const match = /\b(\d+):(\d{2})\b/.exec(cleanContent);
                    if (match && Number(match[2]) < 60) {
                        cleanTimestamp = (Number(match[1]) * 60) + Number(match[2]);
                    }
                }

                const { data, error } = await db
                    .from('comments')
                    .insert({
                        track_id: trackId,
                        user_id: user.id,
                        pseudo: cleanPseudo,
                        content: cleanContent,
                        timestamp_seconds: cleanTimestamp,
                        status: 'visible'
                    })
                    .select('id,pseudo,content,timestamp_seconds,created_at,status')
                    .single();
                if (error) throw error;
                return data;
            }

            function subscribe(trackId, callback) {
                const db = getClient();
                const channelName = `maket-${trackId}-${Date.now()}`;
                const channel = db.channel(channelName)
                    .on('postgres_changes', {
                        event: '*',
                        schema: 'public',
                        table: 'likes',
                        filter: `track_id=eq.${trackId}`
                    }, () => callback({ type: 'likes', trackId }))
                    .on('postgres_changes', {
                        event: '*',
                        schema: 'public',
                        table: 'comments',
                        filter: `track_id=eq.${trackId}`
                    }, () => callback({ type: 'comments', trackId }))
                    .subscribe();
                return () => {
                    db.removeChannel(channel);
                };
            }

            window.MaketSupabase = {
                isConfigured: () => Boolean(config.url && config.anonKey),
                ensureSession,
                getStats,
                hasLiked,
                toggleLike,
                getComments,
                addComment,
                subscribe
            };
        })();
