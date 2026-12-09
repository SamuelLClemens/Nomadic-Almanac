# COUNTRY_CENTERS gap (audit item A1, slice NA-06)

Date: 2026-12-09. Count only: no shipped file changed.

## Result

| Measure | Value |
|---|---|
| Distinct country codes the map resolves from `data/countries.geojson` | 238 |
| Entries in `COUNTRY_CENTERS` (`app-07-sections.js`) | 95 |
| Codes without a centre | **143** |
| of which with ratings data in `CD` (`data.js`) | 70 |
| of which without data in `CD` | 73 |
| Features with no resolvable code (excluded, sovereign bases, glaciers, Bir Tawil and similar) | 12 |

Reproduce: `python3 -I scripts/count_country_centers.py` (add `--markdown` for the table below). The script is read-only and deterministic.

## What differs from the earlier claim

The older notes say "95 of 234 codes". Measured: the 95 is the number of centres that exist (confirmed), and the universe is 238 codes by the app's own rule (`getIso2` in `app.js`: France, Norway, Kosovo and Taiwan resolve by name). The figure 234 could not be reproduced from any table in the repo, so it is retired. The gap is 143, not 139.

## Why a centre matters (consumers of `COUNTRY_CENTERS`)

- Rating badges on the map (`app-04-markers.js`): only codes with a centre and data in `CD` get one.
- Seasonal event markers (`app-04-markers.js`), fly-to and trip pin from the dossier (`app-05-layers.js`), weather row in the country tooltip (`app-03-style.js`, `app-05-layers.js`).
- Not affected: the Visitors layer, which already falls back to the centre of the border bounds (`_naCountryCentroids`, `app-05-layers.js`). That fallback is not used by the consumers above.

## Reason per code

Every code below lacks a centre because the table was filled by hand for about 95 well-known destinations and never extended. The "Reason" column states what that gap means for the code today. NA-12 fills the centres.

| Code | Name | In CD | Reason |
|---|---|---|---|
| AD | Andorra | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| AF | Afghanistan | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| AG | Antigua and Barbuda | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| AI | Anguilla | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| AO | Angola | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| AQ | Antarctica | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| AS | American Samoa | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| AW | Aruba | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| AX | Aland | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| BB | Barbados | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| BD | Bangladesh | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| BF | Burkina Faso | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| BI | Burundi | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| BJ | Benin | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| BL | Saint Barthelemy | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| BM | Bermuda | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| BO | Bolivia | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; has a seasonal event that cannot be placed; Visitors layer falls back to the centre of the border bounds |
| BS | The Bahamas | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| BT | Bhutan | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| BW | Botswana | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| BY | Belarus | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| BZ | Belize | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| CD | Democratic Republic of the Congo | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| CF | Central African Republic | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| CG | Republic of the Congo | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| CI | Ivory Coast | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| CK | Cook Islands | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| CM | Cameroon | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| CR | Costa Rica | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; has a seasonal event that cannot be placed; Visitors layer falls back to the centre of the border bounds |
| CV | Cabo Verde | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| CW | Curaçao | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| DJ | Djibouti | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| DM | Dominica | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| DO | Dominican Republic | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| EH | Western Sahara | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| ER | Eritrea | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| ET | Ethiopia | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| FJ | Fiji | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| FK | Falkland Islands | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| FM | Federated States of Micronesia | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| FO | Faroe Islands | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| GA | Gabon | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| GD | Grenada | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| GG | Guernsey | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| GI | Gibraltar | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| GL | Greenland | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| GM | Gambia | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| GN | Guinea | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| GQ | Equatorial Guinea | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| GS | South Georgia and the Islands | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| GT | Guatemala | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| GU | Guam | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| GW | Guinea-Bissau | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| GY | Guyana | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| HM | Heard Island and McDonald Islands | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| HN | Honduras | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| HT | Haiti | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| IM | Isle of Man | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| IO | British Indian Ocean Territory | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| JE | Jersey | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| JM | Jamaica | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; has a seasonal event that cannot be placed; Visitors layer falls back to the centre of the border bounds |
| KG | Kyrgyzstan | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| KI | Kiribati | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| KM | Comoros | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| KN | Saint Kitts and Nevis | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| KP | North Korea | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| KY | Cayman Islands | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| KZ | Kazakhstan | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| LC | Saint Lucia | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| LI | Liechtenstein | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| LR | Liberia | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| LS | Lesotho | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| LU | Luxembourg | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| MC | Monaco | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| MD | Moldova | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| MF | Saint Martin | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| MG | Madagascar | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| MH | Marshall Islands | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| ML | Mali | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| MN | Mongolia | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; has a seasonal event that cannot be placed; Visitors layer falls back to the centre of the border bounds |
| MP | Northern Mariana Islands | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| MR | Mauritania | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| MS | Montserrat | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| MU | Mauritius | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| MV | Maldives | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| MW | Malawi | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| MZ | Mozambique | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| NA | Namibia | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| NC | New Caledonia | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| NE | Niger | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| NF | Norfolk Island | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| NI | Nicaragua | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| NR | Nauru | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| NU | Niue | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| PA | Panama | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| PF | French Polynesia | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| PG | Papua New Guinea | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| PM | Saint Pierre and Miquelon | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| PN | Pitcairn Islands | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| PR | Puerto Rico | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| PS | Palestine | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| PW | Palau | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| PY | Paraguay | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| RW | Rwanda | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; has a seasonal event that cannot be placed; Visitors layer falls back to the centre of the border bounds |
| SB | Solomon Islands | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| SC | Seychelles | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| SD | Sudan | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| SH | Saint Helena | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| SL | Sierra Leone | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| SM | San Marino | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| SN | Senegal | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| SO | Somalia | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| SR | Suriname | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| SS | South Sudan | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| ST | São Tomé and Principe | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| SV | El Salvador | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| SX | Sint Maarten | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| SZ | eSwatini | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| TC | Turks and Caicos Islands | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| TD | Chad | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| TF | French Southern and Antarctic Lands | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| TG | Togo | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| TJ | Tajikistan | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| TL | East Timor | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| TM | Turkmenistan | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| TN | Tunisia | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| TO | Tonga | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; has a seasonal event that cannot be placed; Visitors layer falls back to the centre of the border bounds |
| TT | Trinidad and Tobago | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| TV | Tuvalu | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| UG | Uganda | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| UM | United States Minor Outlying Islands | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| UY | Uruguay | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| UZ | Uzbekistan | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; has a seasonal event that cannot be placed; Visitors layer falls back to the centre of the border bounds |
| VC | Saint Vincent and the Grenadines | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| VE | Venezuela | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| VG | British Virgin Islands | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| VI | United States Virgin Islands | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| VU | Vanuatu | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| WF | Wallis and Futuna | no | no country data in CD, so no badge, fly-to or weather row is expected today; a centre is only needed when data is added; Visitors layer falls back to the centre of the border bounds |
| WS | Samoa | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| XK | Kosovo | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| ZM | Zambia | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
| ZW | Zimbabwe | yes | has country data in CD, so it gets a fill but no centred rating badge (app-04-markers.js skips it), no fly-to, no trip pin, no weather row in its tooltip; Visitors layer falls back to the centre of the border bounds |
