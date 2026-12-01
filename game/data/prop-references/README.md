# Generate a textured game prop

Use one clear image of an entire object to generate a static mesh with Microsoft's TRELLIS.2. A transparent product shot works well. Show the top and two sides with soft, even light so the game can light the finished material. The model infers the hidden surfaces from the visible ones. [Shotwright's single-image experiments](https://github.com/ikshayer/shotwright/blob/d0b083348f7232c80c038d65980857ff589d28a0/spikes/16_trellis_assets/FINDINGS.md)

## Preview from a laptop or desktop

Upload the reference PNG to Microsoft's demo, choose **Generate**, then **Extract GLB**. The demo runs on a hosted GPU and has a daily quota. Its export controls start at 100,000 faces and 1,024 px. Use that mesh to inspect the shape and materials from all sides. [Microsoft demo](https://huggingface.co/spaces/microsoft/TRELLIS.2) · [Demo export controls](https://huggingface.co/spaces/microsoft/TRELLIS.2/blob/main/app.py)

To download a preview at game scale on your PC, set up the client once from the NYC repository root. To use your account's GPU quota, run the login command, choose the browser option, and enter the displayed code on Hugging Face. [Hugging Face CLI login](https://huggingface.co/docs/huggingface_hub/guides/cli#hf-auth-login)

```sh
python3 -m venv output/trellis-pilot/client-env
output/trellis-pilot/client-env/bin/python -m pip install -r game/scripts/requirements-prop-preview.txt
output/trellis-pilot/client-env/bin/hf auth login
```

Generate the orange tray with the installed client. This uploads the selected reference to Microsoft's Space and saves the finished GLB locally.

```sh
output/trellis-pilot/client-env/bin/python game/scripts/generate-trellis-prop.py \
  game/data/prop-references/orange-tray.png output/orange-tray-preview.glb \
  --size-m 0.40 --hosted-preview
```

## Export a game mesh

Use Microsoft's TRELLIS.2 environment on a Linux CUDA machine. Microsoft specifies 24 GB of GPU memory for its native pipeline. From the NYC repository root, point `PYTHONPATH` at the TRELLIS.2 source checkout. [Upstream installation](https://github.com/microsoft/TRELLIS.2/blob/75fbf0183001ed9876c8dbb35de6b68552ee08bd/README.md) · [Official weights](https://huggingface.co/microsoft/TRELLIS.2-4B)

Shotwright ran a quantized version on a 12 GB card. Its author recorded the example asset as internal evaluation because that particular conversion of the weights had incomplete provenance. The NYC exporter selects Microsoft's published model. [Shotwright install notes](https://github.com/ikshayer/shotwright/blob/d0b083348f7232c80c038d65980857ff589d28a0/spikes/16_trellis_assets/TRELLIS_INSTALL_NOTES.md#third-party-binary-sources--know-what-this-install-pulled) · [Asset registration](https://github.com/ikshayer/shotwright/blob/d0b083348f7232c80c038d65980857ff589d28a0/spikes/17_asset_roundtrip/FINDINGS.md#review-and-remaining-limits)

```sh
PYTHONPATH=/path/to/TRELLIS.2 python game/scripts/generate-trellis-prop.py \
  game/data/prop-references/orange-tray.png output/orange-tray.glb \
  --size-m 0.40 --faces 2000 --texture-size 512 --seed 70707
```

The exporter sets the face target before unwrapping and baking the base color and metallic-roughness textures. It uniformly scales the longest bounding-box side to the requested size, centres the footprint, and places its base at Y = 0. The GLB embeds the textures, source image hash, model identifier, seed, settings and actual triangle count. Use a new image and output path to generate another prop.

## Orange tray

The fruit cart currently draws each produce tray as a colored box measuring 40 × 36 × 14 cm. For this pilot, inspect the silhouette and the inferred back at walking distance. The game's Render Atlas registers the cart through the same renderer as gameplay. [Fruit cart geometry](../../dist/stands.js) · [Render Atlas entry](../../dist/render-lab/city.js)

The reference was made with the built-in OpenAI image generator with transparent output. [Reference PNG](orange-tray.png)

> Product reference photograph for single-image 3D reconstruction. One shallow rectangular, unbranded wooden fruit tray filled edge to edge with a single layer of ripe navel oranges, like a New York sidewalk fruit cart. Approximately 40 by 36 cm, 14 cm tall including the fruit. Plain weathered pale pine boards with visible grain, square corner blocks and tiny dark nail heads. Distinct round oranges with natural variations in rind color and dimpling. Front three-quarter view from slightly above, showing the entire perimeter, two adjacent sides and the fruit. Soft even studio lighting, sharp focus, centered with generous margin. Isolated on a genuinely transparent background. No cast shadow, floor, people, labels, lettering, greenery or stray fruit.

## Commercial interiors

The shop scene catalog pairs floor fixtures with things used nearby. A florist has a stepped flower display and a wrapping bench. A diner has upholstered booths and a service pass. Bookshops, repair shops, hotels and other trades have their own combinations. The room planner fits them to existing counters and seat positions. The game loads the detailed models when a player enters. To inspect a complete room from the door, run the game dev server and open the Interiors collection in the Render Atlas. [Placement rules](../../dist/shop-scenes.js) · [Original PNGs, dimensions, budgets and exact image prompts](shop-scenes/models.json)

All 13 references were made with the built-in OpenAI image generator in transparent-background mode. Microsoft's TRELLIS.2 Space reached the signed-in account's GPU quota during a separate pilot. The shipped shop models were reconstructed locally with TripoSR. The local exporter uses the original reference for visible surface texture and the neural reconstruction for the hidden surfaces. It bakes the UV atlas after simplifying the mesh. The gameplay files are in metres with +Y up, +Z facing the viewer, and the base at Y = 0. [TripoSR source](https://github.com/VAST-AI-Research/TripoSR/tree/107cefdc244c39106fa830359024f6a2f1c78871) · [Model weights](https://huggingface.co/stabilityai/TripoSR/tree/5b521936b01fbe1890f6f9baed0254ab6351c04a) · [Game GLBs](../../dist/assets/shop-scenes/)

### Generate another scene piece locally

The Linux authoring environment for this batch is already installed under `output/trellis-pilot/`. From the repository root, these commands rebuild the florist's wrapping station. To add a piece, provide a single isolated PNG, add its real width, height, depth and mesh budget to `shop-scenes/models.json`, and use the same name for its master. Fit it to the appropriate trade and activity in the placement rules above. Check the back, the seating or counter height, and how the scene reads from the entrance.

```sh
py=output/trellis-pilot/tripo-env/bin/python
refs=game/data/prop-references/shop-scenes
piece=florist-wrap
HF_HUB_CACHE=output/trellis-pilot/hub PYTHONPATH=output/trellis-pilot/TripoSR "$py" game/scripts/generate-triposr-model.py \
    "$refs/$piece.png" "output/shop-scenes/masters/$piece.glb" \
    --weights output/trellis-pilot/weights --size-m .52 --resolution 288
"$py" game/scripts/bake-shop-model.py "output/shop-scenes/masters/$piece.glb" \
    "$refs" "game/dist/assets/shop-scenes/$piece.glb"
```

On a fresh machine, create the isolated environment first. The small upstream patch defers two optional imports so a masked reference and a CPU marching-cubes extractor work without a CUDA compiler. The CUDA wheel below was used with the GTX 1660. A PyTorch CPU installation can run the same exporter with `--device cpu`. [PyTorch wheel versions](https://pytorch.org/get-started/previous-versions/)

```sh
python3.11 -m venv output/trellis-pilot/tripo-env
py=output/trellis-pilot/tripo-env/bin/python
"$py" -m pip install torch==2.7.1 --index-url https://download.pytorch.org/whl/cu118
"$py" -m pip install -r game/scripts/requirements-shop-models.txt
git clone https://github.com/VAST-AI-Research/TripoSR.git output/trellis-pilot/TripoSR
git -C output/trellis-pilot/TripoSR checkout 107cefdc244c39106fa830359024f6a2f1c78871
git -C output/trellis-pilot/TripoSR apply "$PWD/game/scripts/triposr-optional-imports.patch"
"$py" -c "from huggingface_hub import snapshot_download; snapshot_download('stabilityai/TripoSR', revision='5b521936b01fbe1890f6f9baed0254ab6351c04a', allow_patterns=['config.yaml','model.ckpt'], local_dir='output/trellis-pilot/weights')"
```
