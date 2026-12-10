# Public Procurement Concentration Analytics: video narration script

Video: `procurement-concentration-portfolio.mp4` (1920x1080, 30 fps, H.264 High + AAC, 71.7 s,
`+faststart`). Subtitles: `.en.srt` and `.en.vtt` (also burned in, with the spoken data highlighted).
Thumbnail: `-thumbnail.png`. Narration: ElevenLabs voice "Stephany's clone"
(`eleven_multilingual_v2`), one continuous take.

**Data.** Real public data from Compras.gov.br (Ministry of Education, 2023 to 2025). Contracted value
at signature, not payments. No business impact is claimed.

| Scene | Narration | On screen |
|---|---|---|
| Problem | A ministry can buy from hundreds of suppliers and still depend on a handful. One percentage rarely shows how. | One dot per supplier group; five light up |
| Data | This project looks at three years of Brazilian Ministry of Education contracting, using 1,117 instruments of public data. | Value by year, instrument count, source |
| Method | Suppliers are grouped by company root, then measured three ways: top shares, a Pareto curve and the Herfindahl-Hirschman Index. | CNPJ grouping (labeled illustration) and the three measures |
| Demonstration | In the dashboard, every figure follows the filters for year, category and procurement modality. | Captures of the built dashboard with a cursor over the filters |
| Finding 1 | The index reads 938, which looks spread out. Yet five supplier groups hold 60.8% of the value, and 13 of 691 reach 80%. | HHI, share bar, Pareto curve |
| Finding 2 | Leave out IT and telecom, and the index falls to 731. In 2025, four contracts make up 71% of the value. | HHI with and without the category; the four contracts |
| Interpretation | These are contracted values, not payments. Concentration tells a buyer where to look closer. | Measured vs. not in the dataset |
| Close | Public Procurement Concentration Analytics. Signal & Structure. | SA monogram, data statement, repository |

## Evidence for each figure

`load_facts` in `source/build_video.py` recomputes these from `data/processed/contracts_clean.csv` and
stops the build if a spoken figure no longer matches.

| Figure | Value |
|---|---|
| Instruments; supplier groups | 1,117; 691 |
| HHI, all categories | 938 (about 10.7 equal suppliers) |
| Top 5 groups; groups reaching 80% | 60.8%; 13 (1.9%) |
| IT and telecom | 55.6% of value, 51 instruments; HHI without it 731 (1,066 instruments) |
| 2025 | R$ 1,168.1M; Telebras 251.6M, Serpro 249.9M, Dataprev 208.7M, Valid 122.7M (71.3%) |
| Value by year | R$ 138.4M (2023), 265.4M (2024), 1,168.1M (2025) |
