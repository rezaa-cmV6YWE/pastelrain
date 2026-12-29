"""Builds src/components/rain-scene/shino.glb from pixiv's CC0 model Sendagaya Shino.

Run: python3 scripts/build-shino.py  (needs Pillow and numpy)
Source and licence (CC0): https://vroid.pixiv.help/hc/en-us/articles/360013482714
Keeps mesh, texture and node indices valid for the VRM 0.x extension, which gltf-transform drops.
"""

import hashlib
import io
import json
import struct
import sys
import urllib.request

import numpy as np
from PIL import Image

URL = 'https://github.com/Cookieboty/companion-desk-models/releases/download/sendagaya-shino-v1.0.0/sendagaya-shino.vrm'
SHA256 = 'f11b2648e7e588ae171ad1c32e465f84e5b130b1d1789e3a3702946c0981d2a9'
OUT = 'src/components/rain-scene/shino.glb'

EXPRESSIONS = ('neutral', 'blink', 'fun')
TEXTURE_CAP = {'F00_001_Tops_01': 2048}  # the vest fills the frame; the rest is capped at 1024
LUMA = np.array([0.299, 0.587, 0.114])


def ramp(image, dark, light, lo, hi, limit):
    """Dark cloth onto a pastel ramp by luminance; cloth lighter than `limit` (the shirt) stays."""
    a = np.asarray(image).astype(float)
    luma = a[..., :3] @ LUMA / 255
    t = np.clip((luma - lo) / (hi - lo), 0, 1)[..., None]
    mix = np.clip((limit - luma) / 0.08, 0, 1)[..., None]
    a[..., :3] = a[..., :3] * (1 - mix) + (np.array(dark) * (1 - t) + np.array(light) * t) * mix
    return Image.fromarray(a.clip(0, 255).astype('uint8'), 'RGBA')


def tint(image, colour):
    a = np.asarray(image).astype(float)
    a[..., :3] = (a[..., :3] @ LUMA)[..., None] / 255 * np.array(colour)
    return Image.fromarray(a.clip(0, 255).astype('uint8'), 'RGBA')


RECOLOUR = {
    'F00_001_Tops_01': lambda p: ramp(p, (150, 140, 200), (214, 204, 246), 0.05, 0.32, 0.45),
    'F00_001_Bottoms_01': lambda p: ramp(p, (92, 104, 160), (150, 162, 214), 0.02, 0.3, 0.45),
    'F00_001_Accessory_01': lambda p: tint(p, (255, 196, 220)),
    'Matcap_Rim': lambda p: tint(p, (214, 204, 246)),
    'Matcap_RimHair': lambda p: tint(p, (246, 207, 224)),
}
HAIR = {'_Color': [0.17, 0.21, 0.38, 1], '_ShadeColor': [0.2, 0.2, 0.42, 1]}
HALF_STRAND = np.radians(6)


def texture_refs(node):
    """Every glTF `...Texture: {index}` below `node`."""
    if isinstance(node, dict):
        for key, value in node.items():
            if key.endswith('Texture') and isinstance(value, dict) and 'index' in value:
                yield value
            yield from texture_refs(value)
    elif isinstance(node, list):
        for value in node:
            yield from texture_refs(value)


def build(raw):
    json_length = struct.unpack('<I', raw[12:16])[0]
    gltf = json.loads(raw[20 : 20 + json_length])
    blob = raw[20 + json_length + 8 :]
    vrm = gltf['extensions']['VRM']
    views, accessors = gltf['bufferViews'], gltf['accessors']

    def view(i):
        start = views[i].get('byteOffset', 0)
        return blob[start : start + views[i]['byteLength']]

    # only the expressions in use, and the morph targets they need
    groups = [x for x in vrm['blendShapeMaster']['blendShapeGroups'] if x['presetName'] in EXPRESSIONS]
    vrm['blendShapeMaster']['blendShapeGroups'] = groups
    morphs = sorted({bind['index'] for x in groups for bind in x['binds']})
    for x in groups:
        for bind in x['binds']:
            bind['index'] = morphs.index(bind['index'])

    # flat normals (texture 1), no thumbnail, brighter hair, no black-toned hair shade
    for props in vrm['materialProperties']:
        if '_BumpMap' in props['textureProperties']:
            props['textureProperties']['_BumpMap'] = 1
        if props['name'] in ('F00_000_HairBack_00_HAIR', 'F00_000_Hair_00_HAIR_01'):
            props['vectorProperties'].update(HAIR)
    for material in gltf['materials']:
        if 'normalTexture' in material:
            material['normalTexture']['index'] = 1
    vrm['meta']['texture'] = -1

    out, new_views, new_accessors, seen = bytearray(), [], [], {}

    def add_view(data, **extra):
        out.extend(b'\0' * (-len(out) % 4))
        new_views.append({'buffer': 0, 'byteOffset': len(out), 'byteLength': len(data), **extra})
        out.extend(data)
        return len(new_views) - 1

    # accessors made here rather than read from the source: index → array
    made = {}

    def read(i):
        """An accessor's values, one row each."""
        if i in made:
            return made[i]
        a = accessors[i]
        kind = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}[a['componentType']]
        width = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]
        size = np.dtype(kind).itemsize * width
        stride = views[a['bufferView']].get('byteStride') or size
        start = a.get('byteOffset', 0)
        data = view(a['bufferView'])
        packed = b''.join(data[start + k * stride : start + k * stride + size] for k in range(a['count']))
        return np.frombuffer(packed, kind).reshape(-1, width)

    def make(like, values):
        """A new accessor holding `values`, typed as `like`."""
        a = {**like, 'count': len(values)}
        a.pop('byteOffset', None)
        if 'min' in a:
            a.update(min=values.min(0).tolist(), max=values.max(0).tolist())
        accessors.append(a)
        made[len(accessors) - 1] = values
        return len(accessors) - 1

    def add_accessor(i, target=None):
        if i not in seen:
            accessor = {k: v for k, v in accessors[i].items() if k != 'byteOffset'}
            extra = {'target': target} if target else {}
            accessor['bufferView'] = add_view(read(i).tobytes(), **extra)
            new_accessors.append(accessor)
            seen[i] = len(new_accessors) - 1
        return seen[i]

    def fill_back_hair(mesh):
        """The back strands part towards their tips and bared the vest in stripes: a copy of them,
        turned half a strand about the head and just inside, closes the gaps."""
        attributes = {k: i for k, i in mesh['primitives'][0]['attributes'].items() if k != 'TANGENT'}
        position = read(attributes['POSITION'])

        def at_the_back(p):
            points = position[read(p['indices']).ravel()]
            x, y, z = points[points[:, 1].argmin()]
            return y < 1.2 and z > 0.1

        strands = [p for p in mesh['primitives'] if at_the_back(p)]
        copied = np.unique(np.concatenate([read(p['indices']).ravel() for p in strands]))
        moved = np.zeros(len(position), '<u4')
        moved[copied] = len(position) + np.arange(len(copied))
        cos, sin = np.cos(HALF_STRAND), np.sin(HALF_STRAND)
        turn = np.array([[cos, 0, -sin], [0, 1, 0], [sin, 0, cos]])
        grown = {}
        for name, i in attributes.items():
            extra = read(i)[copied]
            if name == 'POSITION':
                extra = extra @ turn * [0.97, 1, 0.97]
            elif name == 'NORMAL':
                extra = extra @ turn
            values = np.concatenate([read(i), extra.astype(read(i).dtype)])
            grown[name] = make(accessors[i], values)
        for p in strands:
            indices = moved[read(p['indices'])]
            like = {'componentType': 5125, 'type': 'SCALAR'}
            mesh['primitives'].append({**p, 'indices': make(like, indices)})
        for p in mesh['primitives']:
            p['attributes'] = grown

    def merged(primitives):
        """One primitive per material: they share their attributes, so only the indices join."""
        by_material = {}
        for p in primitives:
            by_material.setdefault((p['material'], json.dumps(p['attributes'], sort_keys=True)), []).append(p)
        for same in by_material.values():
            indices = np.concatenate([read(p['indices']) for p in same]).astype('<u4')
            yield {**same[0], 'indices': make({'componentType': 5125, 'type': 'SCALAR'}, indices)}

    for mesh in gltf['meshes']:
        mesh.pop('extras', None)
        if mesh['name'].startswith('Hair'):
            fill_back_hair(mesh)
        mesh['primitives'] = list(merged(mesh['primitives']))
        for p in mesh['primitives']:
            p.pop('extras', None)
            p['indices'] = add_accessor(p['indices'], target=34963)
            p['attributes'] = {
                k: add_accessor(i, target=34962) for k, i in p['attributes'].items() if k != 'TANGENT'
            }
            if 'targets' in p:
                p['targets'] = [{'POSITION': add_accessor(p['targets'][i]['POSITION'])} for i in morphs]
                mesh['weights'] = [0] * len(morphs)
    for skin in gltf['skins']:
        skin['inverseBindMatrices'] = add_accessor(skin['inverseBindMatrices'])

    used = {i for props in vrm['materialProperties'] for i in props['textureProperties'].values()}
    used |= {ref['index'] for ref in texture_refs(gltf['materials'])}
    order = sorted(used)
    images = []
    for i in order:
        image = gltf['images'][gltf['textures'][i]['source']]
        p = Image.open(io.BytesIO(view(image['bufferView']))).convert('RGBA')
        p = RECOLOUR.get(image['name'], lambda x: x)(p)
        cap = TEXTURE_CAP.get(image['name'], 1024)
        if max(p.size) > cap:
            p = p.resize([round(s * cap / max(p.size)) for s in p.size], Image.LANCZOS)
        if p.getextrema()[3][0] == 255:
            p = p.convert('RGB')
        webp = io.BytesIO()
        p.save(webp, 'WEBP', quality=84, method=6, exact=True)
        images.append(
            {'name': image['name'], 'mimeType': 'image/webp', 'bufferView': add_view(webp.getvalue())}
        )
    gltf['textures'] = [{**gltf['textures'][i], 'source': n} for n, i in enumerate(order)]
    gltf['images'] = images
    for props in vrm['materialProperties']:
        props['textureProperties'] = {k: order.index(i) for k, i in props['textureProperties'].items()}
    for ref in texture_refs(gltf['materials']):
        ref['index'] = order.index(ref['index'])

    out.extend(b'\0' * (-len(out) % 4))
    gltf.update(accessors=new_accessors, bufferViews=new_views, buffers=[{'byteLength': len(out)}])
    head = json.dumps(gltf, separators=(',', ':'), ensure_ascii=False).encode()
    head += b' ' * (-len(head) % 4)
    return (
        struct.pack('<4sII', b'glTF', 2, 28 + len(head) + len(out))
        + struct.pack('<I4s', len(head), b'JSON')
        + head
        + struct.pack('<I4s', len(out), b'BIN\0')
        + bytes(out)
    )


if __name__ == '__main__':
    raw = urllib.request.urlopen(URL, timeout=120).read()
    if hashlib.sha256(raw).hexdigest() != SHA256:
        sys.exit('The source model changed: check it and its licence before updating SHA256.')
    model = build(raw)
    with open(OUT, 'wb') as f:
        f.write(model)
    print(f'{OUT}: {len(model):,} bytes')
