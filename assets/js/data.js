        /* =========================================================
           1. CONFIGURATION FACILE POUR GITHUB PAGES
           ========================================================= */
        
        // Date du prochain drop (Format ISO : 'AAAA-MM-JJTHH:MM:SS')
        let DOOMSDAY_TARGET_DATE = '2027-01-15T20:00:00';
        const DOOMSDAY_DROP_TITLE = '42KM (VERSION FINALE)';

        // Base de données des EPs et Maquettes
        // Pour ajouter tes vrais sons : mets tes fichiers dans un dossier assets/audio/
        // et renseigne le champ `audioUrl: 'assets/audio/mon_son.wav'`
        const EP_DATA = {
            hiver: {
                title: 'EP_HIVER',
                tag: 'MOOD_MÉLANCOLIQUE',
                color: '#FF6C00',
                tracks: [
                    { id: 'h1', title: 'Neige Sale (Maquette)', duration: '02:34', status: '[RAW_V1]', audioUrl: '', baseLikes: 14 },
                    { id: 'h2', title: 'Minuit sur le périph', duration: '03:12', status: '[DEMO_V2]', audioUrl: '', baseLikes: 28 },
                    { id: 'h3', title: 'Ciel Orange (Outro)', duration: '01:58', status: '[ALMOST_DONE]', audioUrl: '', baseLikes: 42 }
                ]
            },
            ete: {
                title: 'EP_ETE',
                tag: 'MOOD_SOLAIRE / FESTIF',
                color: '#FFD600',
                tracks: [
                    { id: 'e1', title: 'Soleil Brut', duration: '02:45', status: '[DEMO_V1]', audioUrl: '', baseLikes: 31 },
                    { id: 'e2', title: 'Basse Terrasse', duration: '03:05', status: '[RAW_V2]', audioUrl: '', baseLikes: 19 },
                    { id: 'e3', title: '4H du mat (Remix)', duration: '02:20', status: '[ALMOST_DONE]', audioUrl: '', baseLikes: 53 }
                ]
            },
            rap: {
                title: 'EP_RAP',
                tag: 'MOOD_ÉNR / BRUT',
                color: '#E63946',
                tracks: [
                    { id: 'r1', title: 'Tôle Froissée', duration: '02:11', status: '[RAW_V1]', audioUrl: '', baseLikes: 64 },
                    { id: 'r2', title: 'Freestyle Cave 04', duration: '01:48', status: '[RAW_V1]', audioUrl: '', baseLikes: 37 },
                    { id: 'r3', title: 'Impact (Prod Demo)', duration: '02:56', status: '[DEMO_V2]', audioUrl: '', baseLikes: 22 }
                ]
            }
        };


