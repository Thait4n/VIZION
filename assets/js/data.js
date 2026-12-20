        /* =========================================================
           1. CONFIGURATION FACILE POUR GITHUB PAGES
           ========================================================= */
        
        // Date du prochain drop (Format ISO : 'AAAA-MM-JJTHH:MM:SS')
        let DOOMSDAY_TARGET_DATE = '2027-01-15T20:00:00';
        const DOOMSDAY_DROP_TITLE = '42KM (VERSION FINALE)';

        // Dépose les musiques dans assets/music/ et les pochettes dans assets/img/.
        // Renseigne audioUrl et coverUrl avec un chemin relatif à index.html.
        const EP_DATA = {
            hiver: {
                title: 'EP_HIVER',
                tag: 'MOOD_MÉLANCOLIQUE',
                color: '#FF6C00',
                coverUrl: 'assets/img/TEST_2.png',
                tracks: [
                    { id: 'h1', title: 'V1_RAINDROP_UNMIX (Maquette)', duration: '02:32', status: '[RAW_V1]', audioUrl: 'assets/music/V1_RAINDROP.mp3', baseLikes: 14 },
                    { id: 'h2', title: 'V1_SOSMOOTH_UNMIX', duration: '02:01', status: '[DEMO_V2]', audioUrl: 'assets/music/V1_SO_SMOOTH.wav', baseLikes: 28 },
                    { id: 'h3', title: 'V1_FTOMBERLAPRESSION_UNMIX', duration: '01:42', status: '[ALMOST_DONE]', audioUrl: 'assets/music/FTOMBERLAPRESSION.wav', baseLikes: 42 },
                    { id: 'h4', title: 'MAVIE_TUESPARTI_V2_UNMIX', duration: '01:42', status: '[ALMOST_DONE]', audioUrl: 'assets/music/MADDY_TUESPARTI_V2.wav', baseLikes: 21 },
                    { id: 'h5', title: 'ESPAGNE_REMASTERED_V3_UNMIX', duration: '02:20', status: '[ALMOST_DONE]', audioUrl: 'assets/music/ESPAGNE_REMASTERED_V3.wav', baseLikes: 25 }
                ]
            },
            ete: {
                title: 'EP_ETE',
                tag: 'MOOD_SOLAIRE / FESTIF',
                color: '#FFD600',
                coverUrl: 'assets/img/LOGO_SOLSADE.png',
                tracks: [
                    { id: 'e1', title: 'KATAV2_MIX_TEST', duration: '02:32', status: '[DEMO_V1]', audioUrl: 'assets/music/KATAV2.mp3', baseLikes: 31 },
                    { id: 'e2', title: 'MRLAGENT_V1_UNMIX', duration: '02:45', status: '[RAW_V2]', audioUrl: 'assets/music/LAGENT.wav', baseLikes: 19 },
                    { id: 'e3', title: 'PRETTYBADGYAL_V1_UNMIX', duration: '01:52', status: '[ALMOST_DONE]', audioUrl: 'assets/music/PRETTYBADGYAL.wav', baseLikes: 53 },
                    { id: 'e4', title: 'COLOMBO&POULET_V1_UNMIX', duration: '01:52', status: '[ALMOST_DONE]', audioUrl: 'assets/music/COLOMBO&POULET_V1.wav', baseLikes: 21 },
                    { id: 'e5', title: 'ILMFOLAMONNAIE_UNMIX', duration: '01:52', status: '[ALMOST_DONE]', audioUrl: 'assets/music/ILMFOLAMONNAIE.wav', baseLikes: 21 }
                ]
            },
            rap: {
                title: 'EP_RAP',
                tag: 'MOOD_ÉNR / BRUT',
                color: '#E63946',
                coverUrl: 'assets/img/IMG_5.png',
                tracks: [
                    { id: 'r1', title: '21_C_LE_GANG_UNMIX', duration: '02:11', status: '[RAW_V1]', audioUrl: 'assets/music/21_C_LE_GANG.wav', baseLikes: 64 },
                    { id: 'r2', title: 'BUZZDOWN_V1_SATURE_MB_UNMIX', duration: '01:54', status: '[RAW_V1]', audioUrl: 'assets/music/BUZZDOWN_WAV_MAKET.wav', baseLikes: 37 },
                    { id: 'r3', title: 'CALMELJEU_UNMIX', duration: '02:56', status: '[DEMO_V2]', audioUrl: 'assets/music/CALMELEJEU - THATAN.wav', baseLikes: 22 },
                    { id: 'r4', title: 'FUCKEDUP_V1_UNMIX', duration: '02:56', status: '[DEMO_V2]', audioUrl: 'assets/music/FUCKEDUP_WAV_MASTERTSES.wav', baseLikes: 22 }

                ]
            }
        };


