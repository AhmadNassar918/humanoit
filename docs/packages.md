# Humanoit packages

## Download editor files

On [localhost](http://localhost:5848/editor) or the website, use the [Companion install options](companion.md#first-use) and approve the connection on your computer. In an existing workspace open **Settings → Integrations → Packages → Set up editor files**.

The editor lists the missing components. Review the terms and press **Download** once. It prepares the body first, then the other models, tables, textures, photo landmarks, anatomy and starter content. These files total up to about 198 MB, in addition to the installer and any missing tools. Shared archives count once. Allow additional space for converted files and temporary working files. An existing installation can be much smaller.

Cancel stops the current job. Download again to reuse verified files. Setup checks every required file before reporting completion. Reopen a running workspace to refresh its workers. The [portrait hair generator](companion.md#optional-models-and-solvers) has its own **Download** action because its inputs restrict use to internal noncommercial research. Editing existing strands does not require it.

If **Companion update required** appears while installing **Face model** or **Rig and fitting**, choose **Copy update command**. Press Ctrl+C in the terminal running Companion, paste the new command into Terminal or PowerShell and press Enter. Leave it running, choose **Check again** in the editor and reconnect if prompted. Choose **Download** to resume from the verified cache. The restart command from the previous terminal starts the previous release.

Companion resolves tied eyelash coordinates by vertex ID, rounds accumulated bind rotations to nine decimal places and verifies the entire uncompressed face model before compressing it with the same library on all systems. The original, verified face archive still opens. Rig and DNA conversion use the same fixed order for floating-point projections. Publisher inputs retain their original SHA-256 checks.

Humanoit generates the standing Idle animation locally. Retargeting uses the current character rig. The editor includes the eye controls, material slots and quality profiles.

If a local compressor produces different bytes for a new rig or DNA archive, Companion tries the bundled encoder before checking the original digest again. Existing installations are unchanged. If setup still fails, include the exact error, file name and any SHA-256 or Python exit code in a report. Keep local paths and project files private.

The editor includes 12 eye preset illustrations, 15 makeup previews, six eyelash previews and the bite diagram. It generates the sculpt handles, lash color picker, iris patterns, sclera, tear film and default lip relief locally. Humanoit also generates the foundation and concealer, eight eye looks, four blush shapes, three lipstick shapes and six eyelash coverage maps on the device. The local iris picker uses the existing color coordinates. Saved eyes can show a slight change in shade. The head model still supplies eyelash geometry. Older cached texture files can stay in place.

Humanoit generates both tooth arches, gums and enamel colors locally for the viewport and mesh exports. The shared face package still supplies the animated jaw attachments, tongue and throat. Native DNA export retains the fixed mouth topology required by that format. No separate tooth variants, inspection solver, dental material or enamel maps are needed.

### What a new computer still needs

Petite’s authored measurements and clothing designs remain in the source tree. Companion prepares the underlying mesh and rig.

- The install command uses a compatible Node.js if available. Otherwise it downloads and verifies a private runtime under `~/Humanoit/Tools`. If character files are missing, Companion sets up its own Python 3.12 environment with NumPy and SciPy. The shading bake runs in JavaScript without a compiler.
- Automatic character tool setup targets macOS 14 or newer on Apple silicon and Intel, Windows 10 or newer on x64, and Linux on x64 or ARM64. The Linux Python wheels require glibc 2.27 or newer. The Node runtime has its own system requirements.
- To check the conversion tools offline, use Companion’s Node executable and run `node services/character-tools/setup.mjs --check` from the installed release directory. Developers can set `HUMANOIT_CHARACTER_PYTHON` to the absolute path of a compatible interpreter before starting Companion.
- `HUMANOIT_EPIC_ROOT` is an explicit developer override to mount a prepared pack directly for testing. The normal Companion launch uses its own folders.

### Verify, import or recover a pack

After `npm ci`, run `npm run packages:check` to verify the active Companion installation or add `-- "/path/to/pack"` to check an individual source. File reads check SHA-256. Settings uses names and sizes for a quick inventory.

Use `npm run packages:import -- "/path/to/pack"` for a complete source pack or `npm run packages:import-parts -- "/path/to/pack"` for an authorized subset. Both copy verified files into a **new** Epic source directory. An optional second argument selects another new destination. They reject linked files and existing destinations. Preserve the original files and notices.

Companion installs to `~/Humanoit/PrivateAssets/Companion/Imported` and `~/Humanoit/PrivateAssets/Companion/Packages`. `HUMANOIT_HOME` moves both, along with everything else Companion installs. See [where Companion keeps files](companion.md#where-companion-keeps-files). The latter can be overridden with `HUMANOIT_PACKAGES_ROOT`. The verified input cache is `character-5.9/sources`. Each converter writes to private staging and verifies its results before replacing a group. Close the editor and Companion before moving installed data. The separate portrait hair folder is described in the [Companion guide](companion.md#optional-models-and-solvers).

## File inventory

Bob Straight and Short Casual are retired. Older projects open without those styles and keep their saved settings. Choose another style in **Hair → Hairstyle**. Cached files can stay in place.

If an optional package fails, setup continues with the other approved downloads. Choose **Open editor** once the required files are verified. Retry missing items in **Settings → Integrations → Packages**.

The [publisher manifest](../services/character-pins.json) identifies 23 inputs from 21 dependency archives in the pinned UE 5.9 revision. The [conversion catalog](../services/character-catalog.mjs) maps these to 15 required files. The [historical inventory](../services/character/provenance.json) describes how the original character pack was made, including nine decorative previews. Run `node services/character/verify.mjs` to check it against the current inventory.

| Feature | Source and local handling |
| --- | --- |
| Character editor | 15 required files including body and head models, rig, DNA, shading and four tables. Nine thumbnails are optional. |
| Skin, Athletic | Epic. Nine high-resolution skin maps and one alternate shape are optional prepared files. |
| Soft Porcelain v1 | Optional Humanoit skin, 16.9 MB. Download through **Settings → Integrations → Packages → Humanoit Content Library** and select **Style → Skin → Library**. Gray controls roughness and optionally bump detail. Skin JSON and projects save the selection and controls. Each computer needs the same verified maps. |
| Face and pose landmarks | [Google MediaPipe](../public/licenses/MediaPipe.txt). Direct downloads of 3.76 and 9.40 MB. Inference runs in the browser. |
| Facial anatomy | [BodyParts3D](../public/licenses/BodyParts3D.txt). Fetch 15 pinned surfaces by HTTP range from the dated 20130619 archive, then weld, simplify and compress locally. Without the atlas, use the joint rig. |
| Lip relief | The editor generates a 512 × 256 height field. A custom lip map takes precedence until you remove it. |
| Legacy Momentum | [Meta MHR v1.2.2](../public/body/NOTICE.txt). Prepared rig, ambient occlusion and skin maps. `scripts/body/pack.py` repacks the rig from local licensed inputs. It does not create both studio maps. |
| Stocking detail | Sakura Rabbit’s Stocking Tears project. Weave, folds, tear masks and contact data are local only. Rights review pending. No automatic download. Basic tears work without this package. |
| [Footsie 2](#footsie-2) | Standing study and fitted identity. Both are included in the first download. |
| [After Hours textile detail v1](#after-hours-textile-detail) | Optional local maps for clothing, hats, belts and footwear. The included garment recipes work independently. |
| Photo to 3D hair | [SAFE-Hair setup](companion.md#optional-models-and-solvers) verifies publisher files and builds its own local reference template. **Internal noncommercial research only** with the current inputs. Read the [model and dataset terms](../public/licenses/SAFE-Hair.txt). Do not distribute the USC data or derived template. |
| Cloth, speech, optional motion | Cloth setup fetches pinned NeDO dependencies. Speech requires licensed local models and the matching mapping. Keep additional motion libraries and research rigs private. See [native setup](companion.md). |
| Online generation | Google and Tripo requests send selected inputs to their services. Provider account and usage terms apply. These are separate from local package downloads. |

The [catalog](../services/package-catalog.mjs) describes groups and managed sources. The [file inventory](../services/pack-files.json) pins every prepared path, byte count, group and digest. [Hair inputs](../services/safe-hair-assets.mjs) have their own manifest. The local services expose exact routes only. The browser never supplies a download URL, archive member, shell command or destination. The web worker forwards read requests to the active tab and verifies returned bytes. Its Companion grant stays in the tab. A paired editor is trusted with the listed files and other authorized Companion services. Only use a dedicated origin you trust.

### Footsie 2

The first **Download** includes **Footsie 2 · Standing study** (7.7 MB) and **Footsie 2 · Fitted identity** (4.3 MB). The study supplies anatomy and the 17-second motion. The fourth preset uses both packages. [Content terms and attribution](../public/licenses/index.html#footsie2) apply.

On workspace open, Companion checks existing installs. If Sora 05 v1 or Shadow Blonde v1 is verified under the same Humanoit content terms, the editor fills in missing Footsie 2 v2 packages automatically. A complete local study still works offline. To install manually or retry, open **Settings → Integrations → Packages → Set up editor files** and choose **Download**. The two items also appear separately under **Humanoit Content Library**. Install the standing study first.

#### Maintainer conversion and older imports

The v2 study uses a compact binding generated by [the conversion script](../scripts/foot-binding.mjs) from verified local inputs. It stores attachment indices, surface sample locations, toe adjustments and ankle calibration. The editor uses the character already installed on the user's computer. The original cage, rig, source photographs, reconstruction, recordings and raw study maps stay outside the library. The v1 manifests remain local imports.

Run `npm run library:publish -- footsie2 --dry-run` and `npm run library:publish -- footsie2-profile --dry-run` to verify both public manifests before release. Publish both with the [library release procedure](#humanoit-content-library) before enabling the new site catalog.

From the editor source directory, import either or both authorized sets with the corresponding command.

```sh
node scripts/packages.mjs import-footsie2 "/path/to/private/runtime"
node scripts/packages.mjs import-footsie2-profile "/path/to/private/fit"
```

The first checks the fitted anatomy, response data, skin maps and barefoot loop files. The second checks the Humanoit identity, surface displacements and complexion map. Import checks every listed filename, byte count and SHA-256 against [the inventory](../services/pack-files.json) before creating the corresponding `Addons/footsie2` or `Addons/footsie2-profile` folder under the local private pack (normally `~/Humanoit/PrivateAssets/Epic`). Extra files are ignored. Existing sets are never replaced. For a separate pack mount use the same relative folder layout.

Both commands also index the verified files in Companion’s private Library. For existing private packs, `npm run dev` indexes complete local sets before serving the editor. You can also run `npm run library:import -- footsie2` and `npm run library:import -- footsie2-profile` without replacing the originals. Save and reopen the workspace after import. A missing or incompatible file only affects the feature using that file. Use `npm run packages:check` to verify the installed files. If a set is damaged, preserve it outside the pack before importing a fresh authorized set.

To regenerate the private profile, use a trusted local copy of Footsie 2. These commands run the study’s own code. They require the installed Humanoit character package and a Python environment with NumPy, Pillow and OpenCV. Set `STUDY` to the study root and `FIT` to a new private folder outside this checkout.

```sh
node scripts/fit-footsie.mjs "$STUDY" "$FIT"
node scripts/fit-foot-residual.mjs "$STUDY" "$FIT"
python3 scripts/bake-foot-complexion.py "$STUDY" "$FIT"
node scripts/packages.mjs import-footsie2-profile "$FIT"
```

### Using the foot study

The fourth preset, **Feet → Shape → Foot identity → Footsie 2**, applies the fitted profile to either side or both. Disable **Include toe pose** to keep authored bends. **Open Footsie 2 study** creates a separate draft with the lighting, matched close-up and the first frame of the barefoot loop. Save the project to retain edits. Other machines need the same installed packages to reproduce the fitted surface.

- **Proportions** adjusts fat distribution and padding. **Toe gaps** multiplies the resting gaps. Contact can change the visible spacing.
- **Plantar response** controls how tissue compresses and recovers. **Toe springs** controls unloaded bend, stiffness and damping. Both effects default to zero on older characters. Explicit bend keys take precedence.
- **Test motion** includes five built-in tests and the **Footsie 2** loop. The extended study follows the original five seconds with Take 02. The original study still plays its five-second loop. Each version needs its matching toe support files. Scrub or pause to adjust the character. The check mark keeps a frame as an editable pose. The same capture is available under **Pose → Motion**.
- **Anatomy** follows the displayed foot. Pick a structure, isolate it, cut a section or switch to the sole pressure view. The atlas is a fitted approximation. Pressure and activation indicate relative loading for animation.
- The Realistic viewport settings include **Portrait study**, a general lighting and skin preset. The foot study uses its own side light. Screen-space diffusion needs a quality profile with subsurface scattering enabled.

Keep `identity.json`, `residual.bin` and `complexion.bin` together. A different solver, input revision or numerical environment can produce a different digest. If verification fails, use a matching authorized revision. Do not disable the check.

### After Hours textile detail

Open **Settings → Integrations → Packages → External packages → After Hours textile detail** to check this computer. The maps are private outputs of Google Nano Banana from user-supplied material swatches. Only use an authorized local copy. Keep the reference images, maps and previews made with them out of Git, static builds and installers. There is no public download.

With the editor source checkout, run `node scripts/packages.mjs import-textiles /path/to/verified-maps`. The folder must contain `canvas.png`, `crepe.png`, `denim.png`, `flannel.png`, `fleece.png`, `jersey.png`, `leather.png`, `wool.png` and `woven.png` matching the byte counts and SHA-256 digests in [the inventory](../services/pack-files.json). Import checks every file and creates only `Addons/textiles` under the local pack (normally `~/Humanoit/PrivateAssets/Epic`). It refuses to replace an existing set. A Companion using a separate read-only pack can mount the same relative folder.

Save and reopen the workspace after import. Companion serves each verified map only when requested. A missing or invalid map leaves that material’s procedural surface available. Run `npm run packages:check` for a detailed integrity report. On older installations, update Companion to recognize this package.

## Release review

Run `node scripts/qa/package-sources.mjs` to check the editor package and Python wheel URLs. The weekly GitHub Actions workflow makes the same HEAD requests. It checks reachability, available source lengths and anatomy range support. Only the installer verifies the actual file contents.

- **Assets and history.** Run `npm run build:web`, `npm run build`, `npm run licenses:check` and `npm run packages:audit`. The audit checks candidate source, present builds and packaged downloads against known paths, types, hashes and long embedded data. It cannot identify every derivative or certify ownership. Never publish the existing Git history. `npm run packages:snapshot` creates a separate, history-free working-tree copy for review, including new nonignored files. Review that copy and rebuild it before creating any public repository.
- **Code and art.** Review provenance individually for [the body solve](../src/epic/solve.js), [range logic](../src/epic/ranges.js), [lash color](../src/portrait/lash-color.js) and [DNA output](../src/dna/face.js). Review presets, pose fits, garment previews, branding, fixtures and generated outputs separately. The procedural micro-normal and bust renders remain editor resources. Preserve [dependency notices](../LICENSES.md), including NixieFX, AnyHair, fonts and browser runtimes.
- **General use.** For a wider audience, replace the restricted hair inputs or secure permission covering that use. A broadly usable editor without an Epic dependency would also need an independently licensed base, rig, solver, materials and export path, with the corresponding source and derivatives reviewed. Accepting download terms alone cannot establish those rights.


## Humanoit Content Library

**Sora 05** and **Shadow Blonde · Layered Waves** are separate Humanoit downloads. New installs offer both during editor setup. Existing users can open **New content** or **Settings → Integrations → Packages**, then choose **Download** beside either item. Both work with Companion library protocol 1. No project import is needed.

- **Face → Shape → Face presets → Sora 05** applies the editable face, brows, skin, lips, smoothing and neck fit. The editor includes finished portraits for Neutral, Anime and Sora 05. The picker displays these images without rendering the faces. The Sora 05 recipe still comes from Companion. Lighting is optional. The current hair, clothing and expression stay in place.
- **Hair → Hairstyle → Library → Shadow Blonde · Layered Waves** applies the 20,000-strand cut with its painted roots and saved edits. The package includes a mannequin preview. Applying the style copies the editable source into the project. Existing workspace files and personal styles remain independent.

**Humanoit Starter v6** is included with the editor. Expand it in Packages to see the Petite and Anime bodies, Neutral and Anime faces, one hand identity, four foot identities and the clothing presets.

[Open the Anime starter](editor.md#start-with-anime) to use an editable fit, gesture, illustrated face and complete outfit. The two Anime cards are available with the standard character installation. The complete character uses Shadow Blonde when that verified package is already installed and the procedural Waves cut otherwise. Selecting the card never downloads a package or searches private project folders. Installing a hairstyle later leaves existing projects unchanged.

In **Clothing → Library**, pick a complete look from the [After Hours collection](../src/content/night.js) or add individual garments, shoes and accessories. Wearing a look replaces the clothing stack in a single undoable edit. The Onyx moto jacket is a separate outer layer that fits over the Black long sleeve. Six distinct looks share the existing tights and shoes where appropriate. Select Heather’s Slouch knit and adjust **Front tuck** to wear the alternate tuck. New Petite projects still start in Sand. Their IDs, labels and starter outfit live in [the starter catalog](../src/content/starter.js). The editor fits the recipes to the separately installed character. Optional stocking maps keep their own installation and terms.

Hover over an After Hours card or use **Tab** to see a second view. Moving away restores the three-quarter view. The editor prepares the fit and materials while you browse. Only a click or keyboard activation changes the outfit. A new item may show **Fitting…** while the editor fits it to your current body and pose. Automatic cloth settling runs separately.

The [card renderer](../scripts/clothing-cards/render.mjs) photographs the editable patterns on a synthetic dress form with the included materials. It runs without a character or private swatches. From the repository root with Chrome installed, run `node scripts/clothing-cards/render.mjs` for the collection or append IDs such as `boots look-1` for individual cards. Set `CARD_OUTPUT` to a separate directory when reviewing a change.

In **Hands → Shape → Hand identity**, apply Tapered almond to either hand or both. **Include finger pose** also transfers the finger bends, spread and roll. The wrist, arms, lighting and global complexion stay with the current project. **Save current** stores a reusable hand or pair in the browser on this site.

**Open crossed hands study** opens a separate Petite draft with the paired gesture, camera and lighting. Choose a standard view to leave the close-up. The example uses the optional Soft Porcelain skin. The hand controls and nails also work with procedural skin.

In **Feet → Shape → Foot identity**, choose a side or both feet and apply Defined instep, Soft Porcelain, Forefoot contact or Footsie 2. Turn off **Include toe pose** to retain the current toe bends and spread. The preset leaves the character’s stance, body, global skin and accessories intact. The foot profile named Soft Porcelain works without the optional skin package. The matching full-body skin is a separate choice in Style → Skin.

**Save current** stores the selected foot or the asymmetric pair in this browser for reuse across projects on the same site. The editor generates thumbnails locally using the installed character. Applying a preset copies its settings into the character, so renaming or deleting the library entry leaves existing projects unchanged.

On workspace open the editor checks each library revision against Companion’s verified files. Installed first-party packages can update automatically when a newer version has the same publisher, source and terms. The [Footsie 2 starter upgrade](#footsie-2) also uses this check. Other new downloads, changed terms and external assets require review. Private entries use authorized local files only. Unavailable revisions can be retried in Packages. Older files remain in the private store.

**Soft Porcelain v1** is the first independent download. Setup shows the extra size and terms before Download. You can also install it individually. A missing skin leaves procedural skin available. Folder users can provide the three matching files under `Addons/skin/porcelain/`. Existing users with a complete character installation skip startup setup. The project bar offers **New content** once per catalog in this browser. Opening Packages dismisses the offer without downloading anything. If **Update Companion** appears, expand **How to update Companion** for the verified installer command. Previously installed files stay in place. The editor checks library support before requesting any new files.

If a project uses a missing skin, **Style → Skin → Open Packages** takes you to the download. The preview uses procedural skin in the meantime. Finishing the download reapplies the saved selection automatically. A material bake requires the selected maps or an explicit switch to Procedural. Retry a cancelled download to reuse already verified maps.

### Create and share accessories

Open **Clothing → Library → New accessory**. The grid shows the full circumference, with the front at the center and the two outside edges meeting at the back. Choose a finger, toe or ankle and one or both sides.

- **Band** adds a continuous ring at the height you click. Use Undo to remove the initial band for an open cuff.
- **Path** connects points in order. Finish with **End path** or **Close loop**. Stroke width controls the width in the flat pattern. Thickness controls the depth of the metal in millimeters.
- **Save to library** creates a local package or adds the design to an existing one and increments its version. Choose a card to wear it, then adjust fit, rotation and finish. **Save variation to library** makes an independent design with the edited settings.

Open **Settings → Integrations → Packages → Accessory packages** to export a collection as `.accessories.json`, import another collection, update it with a higher version, or remove it. Local installations live in this browser on this site. Export a copy before clearing browser storage. The included **Silver jewelry v1** collection can be hidden and restored. The four earlier template IDs still open. Worn pieces carry the design and its original defaults in projects and garment files. Updating or removing a collection leaves them intact.

### Package format and distribution

[Silver jewelry](../src/content/silver-jewelry.json) is a complete source example. [The schema](../src/content/accessories.js) validates both imported collections and embedded project recipes. A `humanoit-accessories-1` collection has a stable ID, a positive integer version, a title and 1–32 designs with IDs unique within the collection. A package can occupy up to 128 KiB. It contains plain data only.

Each design supplies a name, default side, optional digit (omitting it means ankle), fit and finish. Combine full bands with open or closed polyline paths. Coordinates use a mandrel of radius 84. Horizontal distance runs from −84π to 84π and positive vertical distance runs up the axis. Band centers and path vertices use the same coordinates. Optional path lift raises one stroke over another. The editor generates the geometry, follows the skeleton and projects the contact shadow from this pattern. A new attachment region or a different simulation needs an editor implementation.

Local packages need no site or Companion change. For a reviewed catalog release, run `npm run library:accessories -- /path/to/collection.accessories.json`. This validates the file and prints the inventory and catalog entries without installing or uploading anything. Use the exact file bytes at the indicated private pack key. Add the inventory entry to [pack-files.json](../services/pack-files.json) and the catalog entry to [accessory-catalog.json](../services/accessory-catalog.json). Fill in the publisher, license and terms, check ID uniqueness and approve distribution before enabling downloads. Follow the import, verification and release steps below with that package ID. The included silver recipes use the compact normalized export as their pinned file and are excluded from remote publication.

### Lexi · local face package

Use an authorized copy of `lexi.face` v1. Place it in `~/Humanoit/PrivateAssets/Epic/Addons/faces/` and run `npm run library:import -- lexi` from the source checkout. Companion checks the size and SHA-256 before installing the recipe and portrait in private storage.

Check **Settings → Integrations → Packages** for verification, then open **Face → Shape → Face presets → Lexi**. The face preserves your hair, body and expression. Saved lighting is optional. Matching project and personal copies share one card. The editor hides the card on machines without the package or a saved copy. See the [local use notice](../public/licenses/index.html#local-faces).

### Maintaining a release

1. Confirm redistribution rights and update notices. Keep source images outside Git, the website build and installer. For Porcelain place only `color.png`, `gray.png` and `normal.png` in `~/Humanoit/PrivateAssets/Epic/Addons/skin/porcelain/`.
2. Pin sizes and SHA-256 in [pack-files.json](../services/pack-files.json). Register a stable ID, version, ordered keys, publisher, terms, dependencies and manifest revision in [content-catalog.mjs](../services/content-catalog.mjs). The revision is the UTF-8 length and SHA-256 of `contentManifest(item)`, joined with a hyphen. Keep old IDs, pins and object keys for existing projects. For a public Humanoit release increase the version and append its pins and terms to [the release history](../src/platform/library-sync.js). Mark only cleared entries distributable. A `skin` item with three 2048 × 2048 PNGs ordered color, grayscale, normal automatically supplies the two relief options in the skin selector. Reserve its ID and the same ID with the `-gray` suffix.
3. Run `npm run library:import -- porcelain` for local Companion. Run `npm run library:publish -- porcelain --dry-run` to verify the complete package offline. Neither command publishes anything.
4. For an approved release, `npm run library:publish -- porcelain` uploads only pinned files to the private Railway companion bucket under `library/`, verifies each by reading it back, then publishes the manifest. Release the site with its matching allowlist, and the updated Companion for the initial rollout. The server streams only listed objects from `https://humanoit.dev/library/<sha256>`. Each new catalog still needs a site release. Compatible data additions reuse the same Companion.
5. Companion verifies files on download and on read under its private Packages/Library directory. Downloads are data only. New procedural behavior belongs in the editor. Never add a private reference or third-party model to a Humanoit package.
