"""Reconstruct masked objects locally with TripoSR and export Y-up GLBs in metres."""

import argparse
from contextlib import nullcontext
from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np
from PIL import Image
import torch
import trimesh
from skimage.measure import marching_cubes
from tsr.system import TSR
from tsr.utils import resize_foreground


def prepare_image(reference):
    with Image.open(reference) as source:
        cutout = source.convert("RGBA")
    alpha = cutout.getchannel("A")
    bounds = alpha.point(lambda a: 255 if a > 127 else 0).getbbox()
    if not bounds or alpha.getextrema()[0] == 255:
        raise ValueError(f"{reference} needs an isolated subject on transparency.")
    cutout = resize_foreground(cutout.crop(bounds), 0.85)
    background = Image.new("RGB", cutout.size, (128, 128, 128))
    background.paste(cutout, mask=cutout.getchannel("A"))
    return background


def surface(model, code, resolution):
    """Sample in slabs so the full density field never occupies video memory."""
    radius = model.renderer.cfg.radius
    axis = torch.linspace(-radius, radius, resolution, device=code.device)
    y, z = torch.meshgrid(axis, axis, indexing="ij")
    yz = torch.stack([y, z], dim=-1).reshape(-1, 2)
    density = np.empty((resolution,) * 3, dtype=np.float32)
    for i, x in enumerate(axis):
        xyz = torch.cat((x.expand(len(yz), 1), yz), dim=1)
        samples = model.renderer.query_triplane(model.decoder, xyz, code)
        density[i] = samples["density_act"].reshape(resolution, resolution).cpu().numpy()
    vertices, faces, _, _ = marching_cubes(density, level=25.0, allow_degenerate=False)
    vertices = vertices * (2 * radius / (resolution - 1)) - radius
    points = torch.as_tensor(vertices.copy(), device=code.device)
    rgb = model.renderer.query_triplane(model.decoder, points, code)["color"].cpu().numpy()
    # glTF vertex colors are linear. The reconstruction predicts sRGB colors.
    linear = np.where(rgb <= 0.04045, rgb / 12.92, ((rgb + 0.055) / 1.055) ** 2.4)
    mesh = trimesh.Trimesh(vertices=vertices, faces=faces, vertex_colors=linear, process=False)
    if mesh.volume < 0:
        mesh.invert()
    # TripoSR uses Z up. The input view looks onto the object's X axis.
    mesh.vertices = mesh.vertices[:, [1, 2, 0]]
    return mesh


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("reference", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--size-m", type=float, required=True, help="Longest side in metres")
    parser.add_argument("--resolution", type=int, default=256, help="Marching-cubes grid width")
    parser.add_argument("--weights", default="stabilityai/TripoSR")
    parser.add_argument("--device", choices=["auto", "cpu", "cuda"], default="auto")
    args = parser.parse_args()
    if not np.isfinite(args.size_m) or args.size_m <= 0 or args.resolution < 32:
        parser.error("Choose a positive size and a grid of at least 32.")
    if args.output.suffix.lower() != ".glb":
        parser.error("The output must be a .glb file.")

    photo = prepare_image(args.reference)
    model = TSR.from_pretrained(args.weights, config_name="config.yaml", weight_name="model.ckpt").eval()
    cuda = torch.cuda.is_available() if args.device == "auto" else args.device == "cuda"
    device = "cuda" if cuda else "cpu"
    model.renderer.set_chunk_size(8192)
    with torch.inference_mode():
        print(f"Reconstructing {args.reference.name} on {device}", flush=True)
        try:
            if cuda:
                model.half()
            model.to(device)
            with torch.autocast("cuda", dtype=torch.float16) if cuda else nullcontext():
                code = model(photo, device=device)[0].float()
        except torch.OutOfMemoryError:
            if args.device != "auto" or not cuda:
                raise
            model.cpu().float()
            torch.cuda.empty_cache()
            print("Using the CPU for the encoder while video memory is occupied.", flush=True)
            code = model(photo, device="cpu")[0].float().to(device)
        # Only the decoder and the tri-plane are needed to extract the surface.
        model.cpu()
        model.decoder.float().to(device)
        if cuda:
            torch.cuda.empty_cache()
        mesh = surface(model, code, args.resolution)
    low, high = mesh.bounds
    mesh.apply_translation((-(low[0] + high[0]) / 2, -low[1], -(low[2] + high[2]) / 2))
    mesh.apply_scale(args.size_m / max(high - low))
    mesh.metadata["generation"] = {
        "model": "stabilityai/TripoSR", "reference_sha256": sha256(args.reference.read_bytes()).hexdigest(),
        "resolution": args.resolution, "triangles": len(mesh.faces), "longest_side_m": args.size_m,
    }
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=args.output.parent) as stage:
        glb = Path(stage) / "model.glb"
        mesh.export(glb, include_normals=True)
        glb.replace(args.output)
    print(f"{args.output}  ({len(mesh.faces):,} triangles)", flush=True)


if __name__ == "__main__":
    main()
