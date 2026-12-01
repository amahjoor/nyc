"""Bake a reference and TripoSR surface to a grounded, textured game mesh."""

import argparse
from hashlib import sha256
import json
from pathlib import Path
from tempfile import TemporaryDirectory

import fast_simplification
import numpy as np
from numba import njit
from PIL import Image
from scipy.ndimage import distance_transform_edt, map_coordinates
from scipy.optimize import minimize
from scipy.spatial import cKDTree
import trimesh
import xatlas


@njit(cache=True)
def raster(faces, pixels, depth, side):
    """Frontmost triangle and barycentric coordinates at each texel centre."""
    owner = np.full((side, side), -1, dtype=np.int32)
    weights = np.zeros((side, side, 3), dtype=np.float32)
    zbuf = np.full((side, side), -np.inf, dtype=np.float32)
    for i, (a, b, c) in enumerate(faces):
        ax, ay = pixels[a]
        bx, by = pixels[b]
        cx, cy = pixels[c]
        area = (by-cy)*(ax-cx) + (cx-bx)*(ay-cy)
        if abs(area) < 1e-8:
            continue
        for y in range(max(0, int(np.ceil(min(ay, by, cy)))), min(side, int(max(ay, by, cy))+1)):
            for x in range(max(0, int(np.ceil(min(ax, bx, cx)))), min(side, int(max(ax, bx, cx))+1)):
                u = ((by-cy)*(x-cx) + (cx-bx)*(y-cy))/area
                v = ((cy-ay)*(x-cx) + (ax-cx)*(y-cy))/area
                w = 1-u-v
                if min(u, v, w) < -1e-5:
                    continue
                z = u*depth[a] + v*depth[b] + w*depth[c]
                if z >= zbuf[y, x]:
                    owner[y, x], zbuf[y, x] = i, z
                    weights[y, x, 0], weights[y, x, 1], weights[y, x, 2] = u, v, w
    return owner, weights, zbuf


def projection(vertices, angles):
    yaw, pitch = np.deg2rad(angles)
    right = np.array([np.cos(yaw), 0, -np.sin(yaw)])
    view = np.array([np.sin(yaw)*np.cos(pitch), np.sin(pitch), np.cos(yaw)*np.cos(pitch)])
    centred = vertices - vertices.mean(axis=0)
    depth = centred @ view
    xy = np.column_stack([centred @ right, -centred @ np.cross(view, right)])
    xy /= 1 - depth[:, None] / (4*np.ptp(vertices, axis=0).max())
    return (xy - xy.min(axis=0)) / np.ptp(xy, axis=0), depth, view


def match_view(mesh, colors, source):
    # Registration uses the silhouette and the network's own color estimates.
    side = 90
    photo = np.asarray(source.resize((side, side), Image.Resampling.BILINEAR), dtype=float)/255
    mask = photo[:, :, 3] > .5
    def cost(angles):
        xy, z, _ = projection(mesh.vertices, angles)
        owner, weights, _ = raster(mesh.faces, xy*(side-1), z, side)
        valid = owner >= 0
        common = valid & mask
        iou = common.sum() / max(1, (mask | valid).sum())
        color = np.einsum('ij,ijk->ik', weights[common], colors[mesh.faces[owner[common]]])
        return 1-iou + .48*np.abs(color-photo[common,:3]).mean()
    starts = [(a,b) for a in (-14,0,14) for b in (-12,0,12)]
    start = min(starts, key=cost)
    return minimize(cost,start,method='Powell',bounds=[(-25,25),(-25,25)],
                    options={'xtol':.55, 'ftol':.0005, 'maxiter':8}).x


def fit_base(mesh, size):
    vertices = mesh.vertices.copy()
    centre = (vertices.min(axis=0) + vertices.max(axis=0))/2
    centred = vertices-centre
    # Settle the underside on a horizontal support. TripoSR often reconstructs
    # the object tilted towards the camera in its original image.
    def height(slope):
        up = np.array([slope[0], 1, slope[1]])
        return -np.percentile(centred @ (up/np.linalg.norm(up)), .1)
    sx, sz = minimize(height, (0,0), method='Powell',bounds=[(-.5,.5),(-.5,.5)]).x
    up = np.array([sx,1,sz]); up /= np.linalg.norm(up)
    axis = np.cross(up, [0,1,0])
    if np.linalg.norm(axis) > 1e-8:
        mesh.apply_transform(trimesh.transformations.rotation_matrix(np.arccos(up[1]), axis))
    def footprint(angle):
        c, s = np.cos(angle), np.sin(angle)
        x, z = mesh.vertices[:,0], mesh.vertices[:,2]
        return np.ptp(x*c+z*s) * np.ptp(-x*s+z*c)
    yaw = min(np.deg2rad(np.arange(-32,33)),key=footprint)
    mesh.apply_transform(trimesh.transformations.rotation_matrix(yaw,[0,1,0]))
    low, high = mesh.bounds
    mesh.apply_translation([-(low[0]+high[0])/2, -low[1], -(low[2]+high[2])/2])
    mesh.apply_scale(np.array(size)/(high-low))


def bake(master, source, spec):
    vertices, faces = fast_simplification.simplify(master.vertices, master.faces,
                                                  target_count=min(spec['faces'], len(master.faces)))
    mesh = trimesh.Trimesh(vertices=vertices, faces=faces, process=False)
    nearest = cKDTree(master.vertices).query(vertices)[1]
    linear = master.visual.vertex_colors[nearest,:3].astype(np.float32)/255
    colors = np.where(linear <= .0031308, linear*12.92, 1.055*linear**(1/2.4)-.055)
    bbox = source.getchannel('A').point(lambda a: 255 if a>100 else 0).getbbox()
    source = source.crop(bbox)
    angles = match_view(mesh, colors, source)
    xy, depth, view = projection(mesh.vertices, angles)
    side = spec['texture']
    _, _, visible = raster(faces, xy*(side-1), depth, side)

    atlas = xatlas.Atlas()
    atlas.add_mesh(np.asarray(vertices,dtype=np.float32), np.asarray(faces,dtype=np.uint32))
    pack = xatlas.PackOptions(); pack.resolution = side; pack.padding = 4
    atlas.generate(pack_options=pack)
    original, triangles, uv = atlas[0]
    pixels = np.column_stack((uv[:,0],1-uv[:,1]))*(side-1)
    owner, weights, _ = raster(triangles, pixels, np.zeros(len(uv)), side)
    valid = owner>=0
    ids = original[triangles[owner[valid]]]
    bary = weights[valid]
    coords = np.einsum('ij,ijk->ik',bary,xy[ids])
    z = np.einsum('ij,ij->i',bary,depth[ids])
    fallback = np.einsum('ij,ijk->ik',bary,colors[ids])
    # Suppress the reference on hidden surfaces. Their color comes from the
    # reconstructed field, so the piece can be viewed from all sides.
    sx, sy = np.clip(np.rint(coords*(side-1)).astype(int),0,side-1).T
    delta = visible[sy,sx]-z
    scale = max(mesh.extents)
    facing = (mesh.vertex_normals @ view)[ids]
    blend = np.clip(1-np.maximum(0,delta)/(scale*.042),0,1)*np.clip(np.einsum('ij,ij->i',bary,facing)/.28,0,1)
    photo = np.array(source)
    samples = [coords[:,1]*(photo.shape[0]-1),coords[:,0]*(photo.shape[1]-1)]
    rgba = np.column_stack([map_coordinates(photo[:,:,i],samples,order=1,mode='nearest') for i in range(4)])/255
    blend = (blend*rgba[:,3])[:,None]
    rgb = np.zeros((side,side,3),dtype=np.uint8)
    rgb[valid] = np.rint(255*np.clip(rgba[:,:3]*blend+fallback*(1-blend),0,1)).astype(np.uint8)
    # Pad atlas islands for mip filtering without compressing color into empty space.
    distances, border = distance_transform_edt(~valid, return_indices=True)
    gutter = (~valid) & (distances<=6)
    rgb[gutter] = rgb[border[0][gutter],border[1][gutter]]
    fit_base(mesh, spec['size_m'])
    mat = trimesh.visual.material.PBRMaterial(baseColorTexture=Image.fromarray(rgb),
              metallicFactor=.035, roughnessFactor=.70, alphaMode='OPAQUE')
    result = trimesh.Trimesh(vertices=mesh.vertices[original],faces=triangles,
                  vertex_normals=mesh.vertex_normals[original],process=False,
                  visual=trimesh.visual.TextureVisuals(uv=uv,material=mat))
    result.metadata['generation'] = {**master.metadata.get('generation',{}), 'triangles':len(result.faces),
        'reference_view_degrees':np.round(angles,2).tolist(),'texture_size':side,'size_m':spec['size_m']}
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('master', type=Path)
    parser.add_argument('references', type=Path, help='Directory containing models.json and the source PNGs')
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    spec = json.loads((args.references/'models.json').read_text())[args.master.stem]
    mesh = trimesh.load_mesh(args.master,process=False)
    reference = args.references/(args.master.stem+'.png')
    if mesh.visual.kind != 'vertex' or mesh.metadata.get('generation',{}).get('reference_sha256') != sha256(reference.read_bytes()).hexdigest():
        parser.error('Choose the TripoSR master and the original reference used to generate it.')
    with Image.open(reference) as source:
        result = bake(mesh,source.convert('RGBA'),spec)
    args.output.parent.mkdir(parents=True,exist_ok=True)
    with TemporaryDirectory(dir=args.output.parent) as stage:
        path = Path(stage)/'model.glb'
        result.export(path,extension_webp=True,include_normals=True)
        path.replace(args.output)
    print(f'{args.output}  ({len(result.faces):,} triangles, {args.output.stat().st_size:,} bytes)',flush=True)

if __name__ == '__main__':
    main()
