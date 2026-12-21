        /* =========================================================
           1. CONFIGURATION FACILE POUR GITHUB PAGES
           ========================================================= */
        
        // Date du prochain drop (Format ISO : 'AAAA-MM-JJTHH:MM:SS')
        let DOOMSDAY_TARGET_DATE = '2027-01-10T17:21:00';
        const DOOMSDAY_DROP_TITLE = 'NOUVO RICH';

        // Dépose les musiques dans assets/music/ et les pochettes dans assets/img/.
        // Renseigne audioUrl et coverUrl avec un chemin relatif à index.html.
        const EP_DATA = {
            hiver: {
                title: 'EP_HIVER',
                tag: 'MOOD_MÉLANCOLIQUE',
                color: '#F4138D',
                coverUrl: 'assets/img/TEST_2.png',
                tracks: [
                    { id: 'hiver-v1-raindrop-unmix', title: 'V1_RAINDROP_UNMIX (Maquette)', duration: '02:32', status: '[RAW_V1]', audioUrl: 'assets/music/V1_RAINDROP.mp3' },
                    { id: 'hiver-v1-sosmooth-unmix', title: 'V1_SOSMOOTH_UNMIX', duration: '02:01', status: '[DEMO_V2]', audioUrl: 'assets/music/V1_SO_SMOOTH.wav' },
                    { id: 'hiver-v1-ftomberlapression-unmix', title: 'V1_FTOMBERLAPRESSION_UNMIX', duration: '01:42', status: '[ALMOST_DONE]', audioUrl: 'assets/music/FTOMBERLAPRESSION.wav' },
                    { id: 'hiver-v2-mavy-tuesparti-unmix', title: 'MAVIE_TUESPARTI_V2_UNMIX', duration: '01:42', status: '[ALMOST_DONE]', audioUrl: 'assets/music/MADDY_TUESPARTI_V2.wav' },
                    { id: 'hiver-v3-espagne-remastered-unmix', title: 'ESPAGNE_REMASTERED_V3_UNMIX', duration: '02:20', status: '[ALMOST_DONE]', audioUrl: 'assets/music/ESPAGNE_REMASTERED_V3.wav' },
                    { id: 'hiver-v1-ils-nous-ont-vu-cannes-unmix', title: 'ILSNOUSONTVUCANNES', duration: '02:15', status: '[RAW_V1]', audioUrl: 'assets/music/ILSNOUSONTVUCANNES.wav' }
                ]
            },
            ete: {
                title: 'EP_ETE',
                tag: 'MOOD_SOLAIRE / FESTIF',
                color: '#FF7600',
                coverUrl: 'assets/img/LOGO_SOLSADE.png',
                tracks: [
                    { id: 'ete-v2-kata-mix-test', title: 'KATAV2_MIX_TEST', duration: '02:32', status: '[DEMO_V1]', audioUrl: 'assets/music/KATAV2.mp3' },
                    { id: 'ete-v1-mrlagent-unmix', title: 'MRLAGENT_V1_UNMIX', duration: '02:45', status: '[RAW_V2]', audioUrl: 'assets/music/LAGENT.wav' },
                    { id: 'ete-v1-prettybadgyal-unmix', title: 'PRETTYBADGYAL_V1_UNMIX', duration: '01:52', status: '[ALMOST_DONE]', audioUrl: 'assets/music/PRETTYBADGYAL.wav' },
                    { id: 'ete-v1-colombo-poulet-unmix', title: 'COLOMBO&POULET_V1_UNMIX', duration: '01:52', status: '[ALMOST_DONE]', audioUrl: 'assets/music/COLOMBO&POULET_V1.wav' },
                    { id: 'ete-v1-ilmfolalamonnaie-unmix', title: 'ILMFOLAMONNAIE_UNMIX', duration: '01:52', status: '[ALMOST_DONE]', audioUrl: 'assets/music/ILMFOLAMONNAIE.wav' }
                ]
            },
            rap: {
                title: 'EP_RAP',
                tag: 'MOOD_ÉNR / BRUT',
                color: '#E63946',
                coverUrl: 'assets/img/IMG_5.png',
                tracks: [
                    { id: 'rap-v1-21-c-le-gang-unmix', title: '21_C_LE_GANG_UNMIX', duration: '02:11', status: '[RAW_V1]', audioUrl: 'assets/music/21_C_LE_GANG.wav' },
                    { id: 'rap-v1-buzzdown-sature-unmix', title: 'BUZZDOWN_V1_SATURE_MB_UNMIX', duration: '01:54', status: '[RAW_V1]', audioUrl: 'assets/music/BUZZDOWN_WAV_MAKET.wav' },
                    { id: 'rap-v2-calmelejeu-unmix', title: 'CALMELJEU_UNMIX', duration: '02:56', status: '[DEMO_V2]', audioUrl: 'assets/music/CALMELEJEU - THATAN.wav' },
                    { id: 'rap-v1-fuckedup-unmix', title: 'FUCKEDUP_V1_UNMIX', duration: '02:56', status: '[DEMO_V2]', audioUrl: 'assets/music/FUCKEDUP_WAV_MASTERTSES.wav' }

                ]
            }
        };


