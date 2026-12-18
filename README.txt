MQR & DCT Consult — Draft 0.7.55

Changes from 0.7.54:
- Mastaplex/Mastatest culture-result visual changed from a doughnut to a full pie chart.
- Culture-result palette changed to brighter, higher-contrast colours for quicker visual separation on screen and in PDF output.
- Pie size and legend markers slightly increased.
- No culture calculations, plate counts, SCC, mastitis, DCT, or other report logic changed.

MQR & DCT Consult — Draft 0.7.54

Change in 0.7.54:
- Extends SCC herd-test transition analysis across every dated season available in the SCC export, rather than only the selected season.
- Monthlyises new infections and cures using the actual days between herd tests (30.44 days/month).
- Adds clinical mastitis case counts and cases/month to each SCC interval when the full Treatment Register covers that interval; otherwise mastitis context is shown as unavailable rather than zero.
- Adds an SCC interval chart comparing average new infections/month, cures/month and clinical mastitis cases/month.
- Retains same-stage season-on-season comparison with the existing 45-day boundary tolerance.
- Replaces the quarter-distribution bars with a four-box udder visual (LF/RF/LR/RR), keeping multi-quarter and unrecorded-quarter cases separate.
- Adds a Mastaplex/Mastatest culture-result full pie visual while retaining the detailed organism groupings.
- Detects Mastatest Product / plate-type fields and reports total plates/cartridges used by type within the selected season, including no-growth and not-evaluated tests.
- Adds recovery for Mastatest rows containing unquoted commas in the free-text Reference field so the trailing Product/plate type remains correctly aligned.
- Service-worker/cache assets bumped to v0754.

MQR & DCT Consult — Draft 0.7.53

Change in 0.7.53:
- Added SCC herd-test-to-herd-test transition analysis using the configured SCC threshold.
- Added new-infection, cure, retained-high and remained-low rates with correct at-risk denominators.
- Added same-stage season-on-season comparison when dated historical SCC columns are available.
- Uses a 45-day matching tolerance for equivalent herd-test boundaries.
- Missing/zero SCC is excluded rather than treated as a true SCC result.

MQR & DCT Consult — Draft 0.7.52

Change in 0.7.52:
- Replaced the separate mastitis Treatment Register and previous DCT/ITS uploads with one required full MINDA Treatment Register.
- Recommended export window is 1 March immediately before the selected dairy season through to the current date.
- Automatically separates selected-season mastitis, previous DCT/ITS, later dry-off rows, and unrelated/ignored treatments.
- Mastitis classification is driven by the recorded Condition/diagnosis rather than medicine name.
- Clinical MQR/SMARTSAMM analysis excludes subclinical mastitis, while subclinical history still influences individual-cow DCT advice.
- Previous DCT/ITS is resolved at cow level; where multiple qualifying dry-off dates exist, the latest qualifying episode on/before current-season calving is used and the cow is flagged rather than double-counted.
- Added an on-screen Treatment Register audit with source date range, mastitis/DCT/ignored counts, late-lookback warning, and wrong-file detection.
- Added Cloxamp DC recognition for dry-cow treatment classification.
- Existing SCC, DCT recommendation, DairySmart, Mastaplex, AMR, PDF and pathogen-response features retained.
- Service-worker/cache assets bumped to v0752.

MQR & DCT Consult — Draft 0.7.51 demo

Change in 0.7.51 demo:
- PDF-only long-table continuation layout added for DairySmart sample detail and experimental pathogen treatment-response audit.
- Long tables are split into clean continuation report cards with repeated section headings and repeated table column headers.
- DairySmart first PDF card retains the result overview; later rows move into 'continued' cards.
- Treatment-response first PDF card retains KPI/pathogen summary; audit rows continue in separate boxed cards.
- Experimental explanatory note is kept with the final continuation card.
- No mastitis, SCC, DCT, DairySmart matching or treatment-response calculation changes.
- Service-worker/cache assets bumped to v0749.

Change in 0.7.46 demo:
- Mastaplex report card is hidden when no Mastaplex file is supplied.
- DairySmart report card is hidden when no DairySmart file is supplied.
- Experimental pathogen treatment-response card is hidden when no DairySmart file is supplied.
- Data coverage still records whether these optional sources were supplied.


Version 0.7.37

0.7.37 changes:
- Added “Use separate high / LA threshold” switch beside the SCC DCT cut-offs.
- Switch ON preserves the existing two-cutoff workflow: below lower cutoff = sealant only; between cutoffs = SA DCT + sealant; at/above LA cutoff = LA DCT + sealant.
- Switch OFF enables a true single-cutoff workflow: below lower cutoff = sealant only; at/above lower cutoff = antibiotic DCT + sealant using the selected SA product.
- In single-cutoff mode, clinical/subclinical mastitis-history overrides also use the selected SA product, so no LA product selection/order is required for that herd.
- LA threshold and LA product controls are disabled/greyed when single-cutoff mode is active.
- SCC verification table automatically changes to two bands in single-cutoff mode and retains three bands in two-cutoff mode.
- DCT order totals, tube counts, preferred-product timing checks, cow table and CSV export all follow the selected threshold mode.
- CSV now records the DCT threshold mode and LA cutoff where applicable.
- Service-worker cache bumped to v0736.

MQR & DCT Consult — Draft 0.7.31

Version 0.7.31

0.7.31 changes:
- Built directly from the supplied 0.7.28 GitHub source.
- Added optional DairySmart mastitis sample-results upload (CSV/XLS/XLSX).
- Auto-detects DairySmart CowNumber, WhenCaptured, Teat, PathogenResult, PathogenStatus and FullDiagnosis fields.
- DairySmart results are restricted to the selected 1 June–31 May dairy season; out-of-season and undated results are excluded and shown in Data coverage.
- Normalises DairySmart teat names to LF/RF/LR/RR.
- Adds a DairySmart report section with contagious, Gram-positive, Gram-negative, no-growth and unclassified summaries plus sample-level detail.
- Adds DairySmart results to the individual-cow table, search and recommendation CSV.
- Mastaplex remains fully supported and independent; either or both testing sources may be supplied.
- No SCC, mastitis-treatment, SMARTSAMM, DCT eligibility, preferred-product, tube-count or dry-period calculation changes.
- Service-worker cache bumped to v0729.


MQR & DCT Consult — Draft 0.7.28

Version 0.7.28

0.7.28 changes:
- Added post-report Preferred SA DCT product and Preferred LA DCT product dropdowns in the DCT consultation section.
- Initial product catalogue: SA — Duramast DC 500, Orbenin Dry Cow; LA — Quadrant DC, Duramast DC 600, Cepravin Dry Cow; plus manual-label-check options.
- Product selection updates immediately without re-uploading data or rebuilding the consultation.
- Added cow-level dry-period timing checks using the existing BCS + expected-calving dry-off calculation (50-day fallback when BCS is missing).
- Added aggregate timing flags to the DCT order box and selected-product details to the individual-cow table.
- Added selected product, calculated dry-period days, product threshold, and timing check to the recommendation CSV.
- Timing warnings are deliberately advisory: current NZ label and actual treatment/dry-off date must still be confirmed before authorisation.
- No SCC, mastitis, DCT eligibility, SMARTSAMM, Mastaplex, or tube-count calculation changes.
- Service-worker cache bumped to v0728.


0.7.27 changes:
- Added an in-app first-time user guide covering consultation setup, MINDA/Mastaplex exports, upload safeguards, and report outputs.
- Added a clear required/optional file table for Herd/SCC, full MINDA Treatment Register, previous DCT/ITS, and Mastaplex/Mastatest.
- Clarified that the full unfiltered MINDA Treatment Register is safe to upload; non-mastitis treatment rows do not need to be manually removed.
- Added guidance for season-year checks, dated vs legacy SCC headings, historic animals, missing SCC data, and Mastaplex seasonal filtering.
- Clarified that individual-cow recommendations are exported separately as CSV and intentionally excluded from the farmer PDF.
- Updated the Treatment Register upload-card wording to match the validated full-register workflow.
- No mastitis, SCC, DCT, SMARTSAMM, Mastaplex, AMR, or order-estimate calculation changes.
- Service-worker cache bumped to v0727.


0.7.26 changes:
- Rebalanced the monthly mastitis detail table for easier on-screen and PDF reading.
- Shortened the two long treatment headings to "Clinical cases" and "NSAID tx only".
- Moved "Included in trigger %" / "Not included in trigger %" onto smaller second-line sub-headings.
- Gave the two case columns matching widths so they remain visually balanced.
- No mastitis case-counting, SMARTSAMM trigger, SCC, DCT, Mastaplex, or AMR calculation changes.
- Service-worker cache bumped to v0726.


0.7.25 changes:
- Clarified the monthly mastitis trend table headings.
- "Clinical cases — included in trigger %" identifies the case events used in the SMARTSAMM monthly percentage.
- "NSAID tx only — not included in trigger %" makes it explicit that NSAID-only treatment records are displayed for context but excluded from the trigger percentage.
- No mastitis case-counting, SMARTSAMM trigger, SCC, DCT, Mastaplex, or AMR calculation changes.
- Service-worker cache bumped to v0725.


0.7.24 changes:
- Clarified mastitis cases that do not match the current herd file.
- Treatment-register records marked H in MINDA's IsHistoricAnimal column are now carried through to the grouped mastitis case event.
- The Individual cow case review now separates Historic-animal mastitis cases (H) from Other unmatched mastitis cases.
- Historic-animal cases remain included in the selected-season mastitis totals because the treatment event occurred during the season, but they remain outside current-herd DCT recommendations when they are not present in the herd file.
- Other unmatched cases are explicitly flagged for cow-ID / herd-file coverage review.
- No SCC, DCT threshold, monthly trigger, Mastaplex, or AMR calculation changes.
- Service-worker cache bumped to v0724.


Draft 0.7.31 additions
- Added SCC data verification section to the report.
- Shows every current-season herd-test date/heading and cow counts with usable SCC values.
- Shows missing/0 SCC counts.
- Shows mutually exclusive DCT threshold bands: below sealant threshold, SA band, and at/above LA cutoff.
- Shows additional >500 and >1,000 high-SCC flags.
- Adds an expandable on-screen individual-cow SCC source table for all current-season herd tests.
- Individual source table is screen-only; the summary verification table is included in print/PDF.
- No SCC, DCT, mastitis, SMARTSAMM, DairySmart, Mastaplex, product, or dry-off calculation logic changed.


0.7.37
- Corrected SCC download instructions and spelling (Calving Date/current season).
- Updated static mastitis-history wording to reflect both single-cutoff and two-cutoff DCT modes.
- Bumped CSS/JS cache-busting references and service-worker assets to 0736.


0.7.37 experimental MPI ACVM lookup
- Bundles a condensed local catalogue generated from the supplied MPI RegisteredRegistrations.csv.
- 1,469 veterinary ACVM registrations are included; repeated condition rows are collapsed.
- Existing curated AMR product mappings remain first priority and fallback.
- Unknown MINDA trade names are matched conservatively to MPI trade names.
- MPI provides registration/trade name/ingredients; NZVA ingredient rules assign the traffic-light category.
- Unknown/ambiguous ingredient classifications remain Unclassified.
- No live internet/MPI request is required during report generation.


v0.7.38 UI polish:
- Consult details regrouped into core farm details plus a dedicated SCC/DCT threshold panel.
- LA threshold toggle now sits beside the SCC threshold fields it controls.
- Generate consultation redesigned as a compact two-step workflow with DCT product summary and a clear primary Generate report action.
- Product panel uses Set/Edit/Close labels instead of a large competing Hide button.
- Browser-render testing completed at desktop, tablet and phone widths before release.


v0.7.40 UI refinement:
- Removed the helper sentence beneath Preferred LA DCT product.
- Preferred LA DCT product is only shown/selectable when Use separate high / LA threshold is enabled in Consult details.
- Product panel reflows to a two-column layout when LA DCT is not in use.

v0.7.40 PDF export fix
- Replaced the ambiguous Print / Save PDF action with a direct Download PDF button.
- Added a separate Print button for browser/system printing.
- Direct PDF export excludes the individual-cow recommendations, matching the intended farmer report.
- PDF generation loads client-side only when requested; if unavailable, Print remains as a fallback.


v0.7.45 demo no-herd-test support:
- Current-season herd tests can be set to 0.
- Dated MINDA SCC files with no tests in the selected June–May season are accepted.
- No current-season SCC is never replaced by an older comparison SCC.
- SCC verification/profile/dry-period outcomes show unavailable when no tests were completed.
- Cow DCT advice becomes 'No current H/T — review' unless a mastitis-history override applies.
- CSV and cow table leave Latest SCC blank in zero-test mode.


v0.7.45 demo PDF export correction:
- Reverted the 0.7.42 A4 pre-shrink/reflow approach.
- Captures the report at its normal 1120px desktop width first.
- Scales the finished canvas to A4 width, preventing left/right clipping caused by reflow.
- Uses major report-section boundaries as preferred page breaks.
- Website/report calculations unchanged.


Experimental v0.7.45 demo:
- Adds Pathogen treatment response by linking positive DairySmart results to current-season MINDA mastitis treatment episodes.
- Apparent success: Return to Vat recorded, no >3-dose extension, no antibiotic change, no same-quarter retreatment within 30 days.
- Apparent non-response/escalation: extended treatment, antibiotic change, same-quarter retreatment, or same pathogen re-isolated after Return to Vat.
- Unable to assess: no confident treatment match or no Return to Vat date.
- This is an operational proxy, not proof of bacteriological cure.

v0.7.51 demo PDF pagination refinement:
- Removed forced new-page behavior from every continuation card.
- Continuation boxes can now share a PDF page when they fit.
- The paginator avoids cutting a top-level report box in half when that box can fit cleanly on the next page.
- Long tables retain repeated headings/column headers from the continuation-card system.
- Report calculations and on-screen layout are unchanged.
