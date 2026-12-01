"""Generate a textured, metre-scale GLB from one reference image with TRELLIS.2."""

import argparse
from hashlib import sha256
from io import BytesIO
from math import isfinite
from pathlib import Path
from tempfile import TemporaryDirectory


MODEL = "microsoft/TRELLIS.2-4B"
DEMO = "https://microsoft-trellis-2.hf.space"


def reference_image(reference_bytes):
    from PIL import Image, ImageOps

    with Image.open(BytesIO(reference_bytes)) as source:
        image = ImageOps.exif_transpose(source).convert("RGBA")
    if image.getchannel("A").getextrema()[1] <= 204:
        raise ValueError("The reference needs a visible, opaque foreground object.")
    return image


def generate_mesh(image, seed, pipeline_type, faces, texture_size):
    import o_voxel
    from trellis2.pipelines import Trellis2ImageTo3DPipeline

    pipeline = Trellis2ImageTo3DPipeline.from_pretrained(MODEL)
    pipeline.cuda()
    mesh = pipeline.run(image, seed=seed, pipeline_type=pipeline_type)[0]
    mesh.simplify(16777216)  # Maximum face count accepted by the native rasterizer.
    return o_voxel.postprocess.to_glb(
        vertices=mesh.vertices, faces=mesh.faces, attr_volume=mesh.attrs,
        coords=mesh.coords, attr_layout=mesh.layout, voxel_size=mesh.voxel_size,
        aabb=[[-0.5, -0.5, -0.5], [0.5, 0.5, 0.5]],
        decimation_target=faces, texture_size=texture_size,
        remesh=True, remesh_band=1, remesh_project=0,
    )


def generate_hosted_preview(image, seed, pipeline_type, faces, texture_size):
    from gradio_client import Client, handle_file
    from huggingface_hub import get_token
    import trimesh

    with TemporaryDirectory() as directory:
        source = Path(directory) / "reference.png"
        image.save(source)
        client = Client(DEMO, token=get_token(), download_files=directory, analytics_enabled=False)
        try:
            # The demo keeps the generated volume in this session until GLB extraction.
            client.predict(api_name="/start_session")
            prepared = client.predict(handle_file(str(source)), api_name="/preprocess_image")
            resolution = pipeline_type.split("_", 1)[0]
            client.predict(image=handle_file(prepared), seed=seed, resolution=resolution,
                           api_name="/image_to_3d")
            model, _ = client.predict(decimation_target=faces, texture_size=texture_size,
                                      api_name="/extract_glb")
            return trimesh.load_mesh(model, process=False)
        finally:
            client.close()


def save_prop(mesh, path, size_m, receipt):
    if not len(mesh.faces):
        raise ValueError("TRELLIS returned an empty mesh.")
    low, high = mesh.bounds
    extent = max(high - low)
    if not all(isfinite(n) for n in (*low, *high)) or extent <= 0:
        raise ValueError("The mesh has invalid bounds.")

    # The native exporter returns Y-up geometry. Centre the footprint and ground its base.
    mesh.apply_translation((-(low[0] + high[0]) / 2, -low[1], -(low[2] + high[2]) / 2))
    mesh.apply_scale(size_m / extent)
    mesh.metadata["generation"] = {**receipt, "longest_side_m": size_m, "triangles": len(mesh.faces)}
    payload = mesh.export(file_type="glb", extension_webp=True)
    path.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=path.parent) as directory:
        staged = Path(directory) / "prop.glb"
        staged.write_bytes(payload)
        staged.replace(path)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("reference", type=Path, help="Image of a single, fully visible object")
    parser.add_argument("output", type=Path, help="Destination .glb file")
    parser.add_argument("--size-m", type=float, required=True, help="Longest bounding-box side in metres")
    parser.add_argument("--faces", type=int, help="Triangle target (default 3000 native, 100000 hosted)")
    parser.add_argument("--texture-size", type=int, choices=(256, 512, 1024, 2048, 4096),
                        help="Texture edge in pixels (default 512 native, 1024 hosted)")
    parser.add_argument("--pipeline", choices=("512", "1024_cascade", "1536_cascade"), default="512")
    parser.add_argument("--seed", type=int, default=70707)
    parser.add_argument("--hosted-preview", action="store_true",
                        help="Upload the reference to Microsoft's public demo and use its GPU quota")
    args = parser.parse_args()
    if args.faces is None:
        args.faces = 100000 if args.hosted_preview else 3000
    if args.texture_size is None:
        args.texture_size = 1024 if args.hosted_preview else 512
    if args.output.suffix.lower() != ".glb":
        parser.error("Choose an output path ending in .glb.")
    if not isfinite(args.size_m) or args.size_m <= 0 or args.faces < 1:
        parser.error("--size-m and --faces must be positive.")
    if args.reference.resolve() == args.output.resolve():
        parser.error("Choose an output path distinct from the input image.")
    if args.hosted_preview and not (100000 <= args.faces <= 500000 and args.texture_size >= 1024):
        parser.error("The hosted preview accepts 100000–500000 faces and textures of at least 1024 px.")
    reference = args.reference.read_bytes()
    generate = generate_hosted_preview if args.hosted_preview else generate_mesh
    mesh = generate(reference_image(reference), args.seed, args.pipeline, args.faces, args.texture_size)
    save_prop(mesh, args.output, args.size_m, {
        "model": MODEL, "runner": DEMO if args.hosted_preview else "native",
        "reference_sha256": sha256(reference).hexdigest(),
        "seed": args.seed, "pipeline": args.pipeline, "face_target": args.faces,
        "texture_size": args.texture_size,
    })
    print(f"{args.output}  ({len(mesh.faces):,} triangles, {args.output.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
