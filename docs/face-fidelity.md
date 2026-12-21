# Face fidelity

[Run Humanoit locally](../README.md#run-locally) and [open the Stubble portrait](http://localhost:5848/editor?preset=neutral&study=face-fidelity&focus=head&tab=Hair&tool=Brows+%26+lashes) to start with **Face fidelity** on. For an existing Creator character, use **Save As** and enable **Hair → Brows & lashes → Face fidelity**. Choose **Full** with the **Realistic** renderer.

## Compare two close-ups

1. Stop playback and turn off eye motion. In **Style → Scene → Face delivery**, choose **¾ view**, take **Snapshot A** and close the comparison. Keep the lens, viewport size and lighting fixed.
2. In **Hair → Brows & lashes**, click **Frame mouth** beside **Beard and mustache**. Try **Bare**, **Shaved** and **Stubble**. Shaved keeps the roots at 0 mm. Bare removes them. Return to **Stubble** and adjust **Five o’clock shadow**.
3. Click **Groom on face**. Set **Region** to **Beard** and **Brush** to **Erase**. Draw a gap beneath the lower lip and release. **Undo** restores one stroke, including its mirror. Press <kbd>Esc</kbd> mid-stroke to cancel. Hold <kbd>Alt</kbd> and drag to orbit. Choose **Finish grooming**.
4. Return to **Face delivery → Compare B**. Use **Overlay** to fade between stills at A’s camera angle. Check both key light angles for stray hairs. Snapshots last only for this session.

## Shape the face

In **Face → Blend**, choose **Whole head** or a region and click **Add saved face**. Try **Placement only** to move the nose or **Volume only** to borrow its shape. Use **Independent weights** to mix up to three faces. Choose **Apply blend** or **Cancel preview**.

On fitted heads, lower **Face → Shape → Head parameters → Fit correction** to see the underlying shape. If **Surface relief** data is available, try **Shallow relief** and adjust **Fine relief strength** under side light.

### Start from a mesh

In [builds with mesh fitting](packages.md#browser-preview), use the project menu’s **Conform mesh…** for matching template topology. Choose **Neck transition** to blend a head into the body. For an arbitrary OBJ or GLB scan, choose **Custom mesh… → Head only**.

1. Check units and orientation. In **Points**, pair at least three landmarks such as both outer eye corners and one mouth corner.
2. For contours, choose **Camera views → Lock this view → Add contour**. Adjust the curve, raise **Influence** and keep the setup with **Save views + pairs**.
3. Choose **Preview alignment**, then **Run fit**. Adjust **Fit to neck** and click **Check on current body**. Review gaps in both directions and inspect the profile and neck before **Apply fit**.

## Fit and groom facial hair

On an unrigged face, set **Hair → Brows & lashes → Inspect** to **Shaded**. Open **References** and align a close **Front** portrait on the eyes and chin. Finish alignment. Choose **Facial hair…** beside **Solve Appearance**, then click **Solve Appearance**. Compare **Reference**, **Current** and **Proposed**. Deselect regions where shadow looks like hair before **Apply fit**.

Use **Undo** immediately to reverse the whole fit. **Clear photo fit** removes photo detail and keeps the fitted controls. To trace the photo, hold <kbd>Shift</kbd> and drag on the model or aligned overlay after you finish alignment. Drag without Shift to pan.

### Paint out facial hair

1. In **Hair → Brows & lashes**, choose **Groom on face**. Leave **Region** on **Auto** to follow the hair under the cursor. A stroke across the corner of the mouth can affect both **Beard** and **Mustache**. Select a specific region to isolate it. Choose **Peach fuzz** explicitly to edit it underneath other hair.
2. Set **Brush** to **Erase**. Try an **8 mm** radius, **100%** strength and **60%** softness. The dashed inner circle clears roots. The solid outer ring marks where the effect ends. Use **0%** softness for a hard edge or **100%** for a gradual fade from the center. Lower **Brush strength** to thin the hair in several passes.
3. Click for one spot or drag a stroke. The cursor shows which region you’re previewing. If you see “Switch to Beard or Auto”, change **Region** before painting. Release to update the strands, follicle tint and shadows. The editor reports the number of roots removed or restored. A nearby hair can still cross the cleared area. **Mirror** edits both sides with one Undo. Press <kbd>Esc</kbd> to cancel a stroke.
4. Choose **Restore** to return local density to the current base, including any photo fit. Use **100%** strength and **0%** softness to restore the entire circle. Comb, trim and color edits remain. **Clear region** removes all brush edits from that region. Choose **Finish grooming** to return to navigation.

| Goal | Try this in **Brows & lashes** |
| --- | --- |
| Break up a uniform brow | Use **Inspect → Direction**. **Comb** toward the tail. Draw **Single hair** from root to tip to redirect the nearest follicle. Return to **Shaded** to check color. |
| Trim the beard independently | Under **Mustache**, turn off **Link density to beard** and **Use beard length**. Unlink color and finish for a separate dye. |
| Soften the cheek silhouette | Try **Peach fuzz → Fine** against a dark background. Adjust **Diameter** before adding density. |
| Check lash contact | Choose **Short Fine** and compare **Strands** with **Cards** halfway through a blink. In Strands, adjust **Curl** and **Outer sweep**. |

### Check the skin under the beard

In **Hair → Brows & lashes**, keep **Stubble** selected and move **Five o’clock shadow** from 0 to 100. This changes the tint around the roots without changing the number or length of the hairs. It starts at 45. Use **Shaved** to see the tint without exposed shafts.

Open **Inspect layers**. Solo **Follicles** to check contact marks, then solo **Fiber shadows** to see how the hairs block light. Choose **Restore** to judge the combined effect. Adjust **Beard → Shape and variation → Root shadow** for a lighter or deeper result. Layer isolation is temporary and has no effect on saved thumbnails or exports.

### Preview a facial hair bake

Turn to profile, pause motion and open **Hair → Brows & lashes → Hair output → Preview bake**. The left portrait shows the full groom. The right projects the selected **Hair group** onto skin. Both use standard shading at the same angle. Check the chin and brow tips for lost silhouette. The GLB keeps lash geometry.

Choose **UV maps** and click either image to zoom both. Hover to read shaft coverage and root influence. Shaved roots can remain visible where coverage is zero. Preview resolution changes stay in this dialog.

## Tune skin, eyes and mouth

| Open | What to check |
| --- | --- |
| **Style → Skin** | Estimate the base tone with **Match color**. Use **Macro** to compare broad color, fine pigment and pores in **Skin identity**. Adjust each cheek’s flush and sheen under **Local accents**. |
| **Style → Makeup** | Set **Under-eye concealer** independently or use **Match foundation**. Vary **Secondary strength** on a two-color eye pattern. Panda Smudge uses one color. |
| **Eyes → Iris** | Choose **Creator** for **Iris relief**, **Color blend** and **Pupil softness**. Left and right refer to the character. In **Optics**, leave **Custom sclera tint** off to follow skin tone. [Hold a nearby target](editor.md#keep-a-gaze-point-while-posing) and check both pupils as the head turns. |
| **Face → Features → Teeth** | Adjust spacing, bite and wear in **Inspect**. Preview **Smile** and **Laugh**. Compare **Enamel gloss** and **Oral wetness** with **Style → Materials → Lips → Wet line**. |

## Test motion

In **Face → Expression → Facial performance**, raise one brow and combine a one-sided smile with a cheek lift. Check half and full blinks, jaw opening and the return to neutral. Try **Lip seal** with the jaw slightly open. If the lips stay apart, reduce the opening.

In **Style → Skin → Expression detail**, use **Inspect motion → Live response** to locate active folds. Turn inspection off to tune color and relief. For **Expression maps**, choose an action and load matching square frontal images (32–1024 px). Match the color and normal conventions to your files. In **Paint mask**, white reveals detail and black hides it. Turn off **Procedural folds and flush** to isolate the maps.

### Record a take

In **Animation → Voice → Face performance**, choose **Import video** or **Use camera → Record take → Finish take**. Hold one neutral face in view for the first quarter second. **Import 3D landmarks** accepts JSON. Takes store up to three minutes of expression curves without video or audio. Check missed frames before **Download face CSV** or **Export animated GLB**.

## Save and export

Save a `.humanoit` project before rigging. Reopen it and check the same close-up. **Face → Shape → Save current** stores a reusable face. **Export → Editable face** writes a `.face.json` file with shape and grooming edits. Keep the project for attached expression maps, references and takes.

In **Pose → Rigging**, choose **Joints and shapes → Build rig**. This locks neutral shape edits. Under **Test expressions**, combine two poses and choose **Compare half and full poses**. The distances compare the preview with joint skinning and linear shape blends before export. If you change **Face fidelity** after rigging, comparison and export temporarily refit the 51 expressions. The stored rig stays intact.

Choose **Sample selection for export** to add one target for a single expression or six for a pair. The animation GLB keeps the original 51 targets and includes the new poses at half strength and in combination. Compare again to check interpolation at 25% and 75%. Use **Remove expression samples** to return to the standard set.

Enable **Include expression review clip** for a playback test. For interactive Three.js playback, choose **Download sample helper** or use `three/pose-grid.js` from the assembly. Import `bindPoseGrid` and call `const pose = bindPoseGrid(gltf.scene)`. Pass strengths in selection order, such as `pose(0.5, 0.8)`. Use `pose(0, 0)` to release both. Run this separately from facial joint tracks and the review clip. Check lip and lid contact in the target viewer too.

**Style → Scene → Face export support** lists what each format keeps. **Rigged model** binds the current pose. **Animation rig** uses a neutral bind and selected clips. Surface maps are static. **Face delivery** presets also change hair output. **Portable** bakes hair onto skin and can flatten a beard’s profile. See [Export facial hair](hair.md#export-facial-hair) for ribbons, curves and maps.

## Paint facial hair through MCP

With **Face fidelity** on, pause playback and turntable. Allow editor control and viewport captures. Call `humanoit_capture` with `{"angle":"current"}` or a single head, eyes or mouth view. Pass its `faceBrush` to `humanoit_paint_face_hair` with a [path measured on that PNG](../mcp/SKILL.md#paint-facial-hair). A single point makes a dab.

The default `auto` region selects layers under the path, falling back to fuzz where no coarser hair is present. Check the returned `regions` or limit the brush to `brows`, `beard`, `mustache` or `fuzz`. Set `radiusMm`, `strength` and `softness` (0 for a hard edge, 100 for full feathering). Use `erase` to remove roots and `restore` to blend back the original density. A soft restore can leave a partial effect at the edges. For an exact reversal use Undo. A mirrored pass is part of the same Undo step.

Use `preview:true` to check skin hits before applying. After applying, `rootDelta` reports the change in root count. Negative values mean roots were removed. Hairs from neighboring roots can still cross an erased area. Capture again after each edit and inspect the result. To remove an earlier stroke, call `humanoit_list_face_groom`, then `humanoit_clear_face_groom` with the listed `index`, `region` and `revision` as `expected`. Omit `index` only to clear the entire region.

## How live hair updates

The studio uses WebGL 2. The CPU evaluates the fitted face and checks skin clearance. For the beard, mustache and peach fuzz, the GPU uses the changing skin positions, triangle bindings and saved curve shapes to move the strands and follicle marks. Brows and lashes have separate CPU attachment calculations. The vertex and fragment shaders handle screen width, coverage and lighting.

On devices with renderable half-float textures and the required point size, the GPU builds a volume for light attenuation and distant pigment. A CPU volume is available when the render target is unsupported. Fully faded short hair can leave the studio draw list while still contributing to the skin. Long tips, inspection views and exports retain their own geometry.

A local brush change reevaluates growth on the previous and new stroke footprints. Changes to global controls or the fitted photo can affect the whole region. Picking, projection and export can request the physical ribbon geometry on demand. No GPU-specific buffer is stored in the project.

For a local development check, start the editor with the character runtime available. Run `node scripts/qa/face-fidelity.mjs 'http://127.0.0.1:5872/editor.html?qa=1'` with the port of your development server. The disposable browser checks region selection, Undo, reload and jaw motion. On the GPU volume path, it also checks that jaw motion leaves the CPU ribbon vertex buffer unchanged.
