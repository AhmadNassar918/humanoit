---
name: humanoit-face
description: Match, refine or review an editable Humanoit Creator face from photos, drawings or a head mesh. Use for likeness, gaze, eyelids, brows, lips, jaw and neck attachment, expression testing and reusable face presets.
---

# Fit the face and keep it expressive

**New Human wizard.** After approval of all ten views, follow [the wizard Head sequence](../humanoit-wizard/SKILL.md#lead-with-head-after-approval) or `humanoit://wizard`. When Tripo is enabled, lead with the approved head scan, recover the existing task or use the authorized mesh. Check `head.job` and `head.scanFile` before any submit. Finish the measured seven-landmark fit and the portrait, gaze, lip, motion and neck checks. With Tripo disabled, use authorized local evidence. The general choice of reconstruction below applies outside this explicit wizard workflow.

For every wizard comparison, including work in progress and chat, use the [approved Preview assets and matching editor captures](../humanoit-wizard/SKILL.md#show-a-matched-comparison). For Head pair `face-front` with the fitted bald front and `face-side` with the fitted bald left profile. Use `fit-preview` while working and `review-sheet` for the decision. Original photographs guide identity and appearance details only. This takes precedence over general advice below to compare with originals.

Use the [shared fitting workflow](../humanoit-fitting/SKILL.md) for private checkpoints, camera matching and review. Establish which head the user sees. The [Anime face rig](../../docs/reference-fit.md) draws a separate illustrated portrait. Switch it off to inspect the Creator head. Preserve deliberate stylization when the drawing is the target.

## Establish the comparison

Use the unobstructed view for brow tails, skull and jaw. Prefer original close-ups for crease, lash, iris, lip and skin detail. Track expression and gaze separately from anatomy. A generated bald view can move landmarks. When depth is ambiguous and a reconstruction is appropriate, follow the [Tripo workflow](../humanoit-tripo/SKILL.md). Check for solid lashes, sealed nostrils and invented ears before trusting a region.

In **Face → Precision → Reference**, choose the image for each angle. Use **Compare front and profile**, **Auto Align**, then Split or Overlay. Check rotation, lens and scale against landmarks away from the defect. Freeze framing for all candidates. Exclude the neck from jaw contours. Inspect three-quarter views, crown, ear placement, nape and underside separately. Keep a view out of the fit when possible.

With paired [MCP](../../mcp/SKILL.md), call `humanoit_capture` with `{"angle":"triptych","focus":"head","width":1536,"height":512}` before and after each small batch. Look up control IDs and units in the running editor. A front-only improvement can flatten the profile.

## From geometry to an editable portrait

Use [the staged portrait command](references/style.md) before writing a custom render loop. From an existing scan fit, start with `--fit skin,brows,lighting,lips --compare-front --motion`. The checkpoints let you recover the better shape or appearance without repeating earlier stages. Keep one profile out of the fit when possible. If the chin or nose projects incorrectly, try a separate `--fit shape --left "$left"` with a verified profile. Reject a closer side contour if the original gaze, front proportions or expression degrade.

For existing art, choose **Solve Appearance → Light only** to search the studio rigs and lamp settings while leaving tissue and color alone. It may change the lighting mood. **Skin only** preserves eye, lash, makeup and lip controls. **Skin + eyes** can change those choices, and can tint lips without an existing lip chart. Both skin modes can replace the face map. Restore distinctive marks afterwards. To tune lashes check which geometry is visible. A disabled groom will ignore its fibre sliders. Confirm the eye material before adjusting iris controls.

## Fit an isolated head

For a repeatable first pass follow the [head mesh commands](../humanoit-fitting/references/first-pass.md#portrait-with-a-private-head-mesh). They run the same seven-mark alignment, check the skull beyond the crop and can test a guarded blink correction and extra precision points. In the dialog use the hover lens to place marks. Drag to correct one, retry a failed registration, or use **Load marks** with a matching report.

1. On a built-in Creator identity, match the mesh expression. Open **Face → Precision → Reference → 3D reference → Fit from GLB or OBJ**. The dialog accepts up to 320 MB. Reserve `humanoit_fit_mesh` for body or combined scans.
2. **Turn 90°** until frontal. Mark the four eye corners in screen order from left to right, then nose tip, nose base and front of chin. If registration fails, check orientation and marks. A passing landmark RMS still needs visual inspection.
3. Start with **Allow jaw and dental changes** off. **Fit sliders** changes editable shape and retains point edits. Enable dental changes only with evidence for the bite and recheck teeth in motion.
4. Download **Report** before **Apply fit**. Compare first and last `history[].validation` entries for each region. Divide `withinMm[1]` by that region’s `n` for the fraction of reserved points within 1 mm. Read the 0.5 and 2 mm counts, mean, p90 and `regressions` too. Check the excluded count, uncertain normals and controls at limits. A missing region is unmeasured. These unsigned distances describe agreement with the aligned surface. Even perfect coverage can accompany a worse photographic jawline.
5. Apply a promising candidate and compare the original crops. Undo if identity drifts. For a persistent local miss use **Precision → Regions**, then **Points → Add**. Shift-drag for depth. Match radius to the defect and inspect the surrounding contour. Add inherits existing displacement. **Pin** resets the offset to zero. Disable Mirror for asymmetry. Preserve space within the 256-point limit.

## Correct what the viewer sees

- **Crossed gaze.** Try Auto Align → Eyes on the aligned, neutral front first. It measures both pupils, tests shared globe spacing for excess convergence, and checks intermediate blinks and glances before accepting a correction. A residual warning gives image-side inward offsets relative to the photo as a percentage of each opening. Ambiguous or asymmetric errors need inspection. Measure each visible opening separately. Compare pupil displacement from its aperture midpoint as a fraction of opening width against the source. Record inward or outward per eye. Opposite screen offsets cancel in an average. Match intended gaze under **Eyes → Motion**. For a persistent anatomical mismatch adjust **Eyes → Shape → Eyeballs** spacing, height and depth together with **Lids and folds**. Check iris exposure, canthi, lash sweep, partial closure and side glances.
- **Wrong brow despite a close trace.** Compare start, peak, tail, thickness and the short inner tangent on each side. Open **Face → Shape → Brow shape**. Choose the character’s side and adjust **Inner brow slope** under **Brow shape and thickness**. Inspect individual hairs at the same zoom.
- **Lip mismatch.** Trace the opening, peaks and center dip, lower edge, corner heights and profile projection. Check the clay roll separately from the pigment boundary. Use **Face → Shape → Lips** for form. On the aligned front portrait, choose **Fit lips…** in **Solve Appearance** for lip work. Check whether the source actually shows a mouth opening. A shadow between closed lips can fool the trace. Toggle **Closed** to match contact, disable **Jaw and lip pose** if the expression must stay fixed, then choose **Fit lips** again. Inspect teeth and gum clearance during a smile and laugh.
- **Shadow or ripple.** Locate the exact patch, including which side of the chin. Isolate hair casting where available. Hiding the groom alone only implicates the groom. Compare clay under moving light before editing geometry. Follow [surface diagnosis and smoothing](../humanoit-smoothing/SKILL.md). **Light and curvature** in Solve Appearance can change the face as well as the lighting. It requires Studio shading and an unobstructed front portrait.
- **Long or disconnected neck.** Measure chin-to-clavicle height, upper and lower widths and shoulder height. Use **Face → Shape → Neck fit** for length and width. Through MCP read `neckFit.length` (mm) and `neckFit.width` (%) before adjusting. Both travel with the face. Keep the body’s landmark offsets fixed for this test. Probe **Lower jaw → Under-chin curve** and **Jaw to neck transition** separately. Inspect rear obliques for paired hollows beside the spine. Preserve the shoulder line and carry the curve into the nape. Check head down with open jaw, turns, shrug and raised arms. Settle the neck before refitting hair and checking collars.

## Preserve a distinctive skin mark

Check each mole or freckle against the original. **Solve Appearance → Skin only** can suppress dark marks as shadows. Verify location in a second view. After aligning a Front portrait in Realistic Full and solving skin, use this optional helper in an authorized local development editor. Use the displayed reference’s natural pixel coordinates after any flip, before board zoom. Keep the preview object in the same page.

```js
const {previewMark} = await import('/scripts/fit/portrait-mark.mjs')
const preview = await previewMark(humanoit, {x, y, radius, amount: 0.7})
```

Inspect `preview.png` (before and after atlas) and `preview.count`. Apply with `preview.apply()` only after inspection. One Undo restores the map. The brush strengthens pigment without changing redness or sheen. Review the full face in the actual lighting. The editable appearance belongs in a face preset or project. A precision file alone omits the full skin map and studio setup.

## Catch failures between expressions

Use **Face → Precision → Face files → Download face** before and after edits. Keep both files in a private study directory outside the checkout. With local Creator packages installed, set `$study` to that directory and compare the two files from the repository root.

```sh
node scripts/precision/expression-sweep.mjs "$study/candidate.face.json" --baseline "$study/prior.face.json" --channel blink
```

Inspect the smile preset, full smile, open jaw and partial blink in a render. A pinprick below the lower lip can be dental geometry crossing the skin. Isolate the dental mesh in a disposable diagnostic view before painting out a shadow or smoothing the chin.

Repeat on the polished candidate, even if the first scan fit passed. For a blink warning, [recheck with the same scan](../humanoit-fitting/references/first-pass.md#recheck-after-hand-edits) to test a bounded rollback of changed eye controls. This tests the local head before neck placement. The [sweep](../../scripts/precision/expression-sweep.mjs) compares projected triangle areas in corresponding poses. Read all `flags`, including extra expressions outside the 101 blink steps. Exit 1 flags potential collapse or reversal. Inspect the reported pose and vertices because rotation can also reduce projected area. Exit 2 indicates setup or input failure. Repeat with `--channel jawOpen` after mouth edits. Inspect the rendered eyes, gums, neck seam and silhouette in motion even with zero flags.

## Deliver the requested scope

Use **Face → Shape → Face presets → Save current** for the approved candidate. **This project** requires saving the project. **My library** belongs to the current browser profile and origin. Reopen and apply on another body to check retained hair, shoulder fit and optional saved lighting. Preserve the whole project for the exact body and groom. Official distribution follows the [package rules](../../AGENTS.md) and requires checking the intended catalog ID in a clean library. Show matched originals and final renders privately, including the weakest close-up and any unresolved differences.
