"""Soft-body sculpting for Blender: melt simple shapes into one skin, light it, and pack it for the game.

A model is a list of Skins. Each Skin is a signed distance field built from Shapes that blend smoothly where
they touch. OpenVDB turns the field into a mesh, Blender's decimator brings it down to a triangle budget, and
rays cast against the finished model bake soft shadow into the vertex colours.
"""

import base64

import bpy
import numpy as np
import openvdb
from mathutils import Euler, Vector
from mathutils.bvhtree import BVHTree

SKY_RAYS = 56


def srgb(code):
    return np.array([int(code[i:i + 2], 16) / 255 for i in (1, 3, 5)])


def smoothstep(low, high, value):
    t = np.clip((value - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


class Shape:
    """One lump of clay: a distance function with a colour and a softness where it meets its neighbours."""

    def __init__(self, distance, centre, reach, color, soft):
        self.distance, self.centre, self.reach = distance, np.array(centre, float), reach
        self.color, self.soft = srgb(color), soft


def blob(x, y, z, rx, ry, rz, color="#ffffff", soft=0.06, turn=(0, 0, 0)):
    """An ellipsoid."""
    centre, radii = np.array([x, y, z], float), np.array([rx, ry, rz], float)
    spin = np.array(Euler(turn).to_matrix())

    def distance(points):
        local = (points - centre) @ spin
        near = np.linalg.norm(local / radii, axis=1)
        steep = np.linalg.norm(local / radii ** 2, axis=1) + 1e-9
        return near * (near - 1) / steep

    return Shape(distance, centre, max(rx, ry, rz), color, soft)


def limb(start, end, thick, thin, color="#ffffff", soft=0.05):
    """A rounded bar that tapers from `thick` to `thin`."""
    a, b = np.array(start, float), np.array(end, float)
    span = b - a

    def distance(points):
        t = np.clip((points - a) @ span / (span @ span), 0, 1)
        return np.linalg.norm(points - a - t[:, None] * span, axis=1) - (thick + (thin - thick) * t)

    return Shape(distance, (a + b) / 2, np.linalg.norm(span) / 2 + max(thick, thin), color, soft)


def ring(x, y, z, radius, thick, color="#ffffff", soft=0.03, squash=1.0, tilt=0.0):
    """A torus lying flat, optionally pressed thinner and tilted about x."""
    centre, spin = np.array([x, y, z], float), np.array(Euler((tilt, 0, 0)).to_matrix())

    def distance(points):
        local = (points - centre) @ spin
        around = np.linalg.norm(local[:, [0, 2]], axis=1) - radius
        return np.hypot(around, local[:, 1] / squash) * min(1, squash) - thick * min(1, squash)

    return Shape(distance, centre, radius + thick * max(1, squash), color, soft)


def boulder(x, y, z, size, color, seed, cuts=13, squash=0.8):
    """A stone chiselled by random planes."""
    random = np.random.default_rng(seed)
    faces = random.normal(size=(cuts, 3))
    faces /= np.linalg.norm(faces, axis=1)[:, None]
    depth = size * random.uniform(0.68, 1.0, cuts)
    centre, scale = np.array([x, y, z], float), np.array([1, squash, 1])

    def distance(points):
        local = (points - centre) / scale
        return np.maximum((local @ faces.T - depth).max(axis=1), np.linalg.norm(local, axis=1) - size * 1.08) * squash

    return Shape(distance, centre, size * 1.1, color, 0.02)


class Skin:
    """Shapes melted together. `cut` trims the field, `ripple` disturbs it, `paint` recolours regions."""

    def __init__(self, shapes, triangles, cell, *, cut=None, ripple=None, paint=(), faceted=False, moss=None):
        self.shapes, self.triangles, self.cell = shapes, triangles, cell
        self.cut, self.ripple, self.paint = cut, ripple, paint
        self.faceted, self.moss = faceted, moss

    def field(self, points):
        total = None
        for shape in self.shapes:
            near = shape.distance(points)
            if total is None:
                total = near
                continue
            blend = np.clip(0.5 + 0.5 * (total - near) / shape.soft, 0, 1)
            total = total + (near - total) * blend - shape.soft * blend * (1 - blend)
        if self.ripple:
            total = total + self.ripple(points)
        return self.cut(points, total) if self.cut else total

    def slope(self, points, step=0.004):
        axes = np.eye(3) * step
        rise = np.stack([self.field(points + axis) - self.field(points - axis) for axis in axes], axis=1)
        return rise / (np.linalg.norm(rise, axis=1)[:, None] + 1e-9)

    def colors(self, points, normals):
        distances = np.stack([shape.distance(points) for shape in self.shapes], axis=1)
        weights = np.exp(-(distances - distances.min(axis=1)[:, None]) / 0.008)
        weights /= weights.sum(axis=1)[:, None]
        result = weights @ np.stack([shape.color for shape in self.shapes])
        for region in self.paint:
            cover = smoothstep(0.012, -0.012, region.distance(points))[:, None]
            result = result * (1 - cover) + region.color * cover
        if self.moss:
            cover = smoothstep(0.55, 0.85, normals[:, 1])[:, None]
            result = result * (1 - cover) + srgb(self.moss) * cover
        return result

    def mesh(self):
        low = np.min([s.centre - s.reach for s in self.shapes], axis=0) - self.cell * 4 - 0.05
        high = np.max([s.centre + s.reach for s in self.shapes], axis=0) + self.cell * 4 + 0.05
        size = np.ceil((high - low) / self.cell).astype(int)
        lattice = np.stack(np.meshgrid(*[np.arange(n) for n in size], indexing="ij"), axis=-1).reshape(-1, 3)
        grid = openvdb.FloatGrid(1.0)
        grid.copyFromArray(self.field(lattice * self.cell + low).reshape(size).astype(np.float32))
        points, quads = grid.convertToQuads(isovalue=0.0)
        points = points * self.cell + low
        mesh = bpy.data.meshes.new("skin")
        mesh.from_pydata(points.tolist(), [], quads.tolist())
        body = bpy.data.objects.new("skin", mesh)
        bpy.context.collection.objects.link(body)
        body.modifiers.new("triangles", "TRIANGULATE")
        body.modifiers.new("budget", "DECIMATE").ratio = min(1, self.triangles / (len(quads) * 2))
        lean = body.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
        lean.calc_loop_triangles()
        vertices = np.array([v.co for v in lean.vertices])
        faces = np.array([t.vertices for t in lean.loop_triangles])
        bpy.data.objects.remove(body)
        for _ in range(2):
            vertices -= self.slope(vertices) * np.clip(self.field(vertices), -self.cell, self.cell)[:, None]
        return self.dress(vertices, faces)

    def dress(self, vertices, faces):
        """Gives every corner its normal and colour, and makes all faces wind outward."""
        flat = np.cross(vertices[faces[:, 1]] - vertices[faces[:, 0]], vertices[faces[:, 2]] - vertices[faces[:, 0]])
        area = np.linalg.norm(flat, axis=1)
        faces, flat = faces[area > 1e-9], flat[area > 1e-9] / area[area > 1e-9][:, None]
        outward = self.slope(vertices[faces].mean(axis=1))
        inside_out = (flat * outward).sum(axis=1).mean() < 0
        if inside_out:
            faces, flat = faces[:, ::-1], -flat
        if self.faceted:
            vertices, normals = vertices[faces].reshape(-1, 3), np.repeat(flat, 3, axis=0)
            faces = np.arange(len(vertices)).reshape(-1, 3)
        else:
            normals = self.slope(vertices)
        return vertices, faces, normals, self.colors(vertices, normals)


def sky_directions():
    """Evenly spread directions over a hemisphere around +z, denser near the pole."""
    index = np.arange(SKY_RAYS) + 0.5
    height, angle = np.sqrt(1 - index / SKY_RAYS), index * np.pi * (3 - np.sqrt(5))
    flat = np.sqrt(1 - height ** 2)
    return np.stack([flat * np.cos(angle), flat * np.sin(angle), height], axis=1)


def bake_shadow(vertices, normals, tree, reach):
    """How much of the sky each vertex sees, 0..1, counting only blockers closer than `reach`.

    Hits on the back of a face are skipped: they come from skin hidden under cloth, and would stain what shows.
    """
    rays, open_sky = sky_directions(), np.ones(len(vertices))
    for index, (vertex, normal) in enumerate(zip(vertices, normals)):
        turn = Vector(normal).to_track_quat("Z", "Y").to_matrix()
        origin = Vector(vertex) + Vector(normal) * reach * 0.02
        blocked = 0.0
        for ray in rays:
            heading = turn @ Vector(ray)
            _, facing, _, distance = tree.ray_cast(origin, heading, reach)
            if distance is not None and facing.dot(heading) < 0:
                blocked += 1 - distance / reach
        open_sky[index] = 1 - blocked / SKY_RAYS
    return open_sky


def sculpt(skins, *, reach=0.4, shadow=0.8, around=()):
    """Meshes the skins as one model. `around` holds skins that cast shadow on it but are packed elsewhere."""
    parts = [skin.mesh() for skin in skins]
    blockers = parts + [skin.mesh() for skin in around]
    offsets = np.cumsum([0] + [len(part[0]) for part in blockers])
    tree = BVHTree.FromPolygons(
        np.concatenate([part[0] for part in blockers]).tolist(),
        np.concatenate([part[1] + offset for part, offset in zip(blockers, offsets)]).tolist())
    vertices, normals, colors = (np.concatenate([part[i] for part in parts]) for i in (0, 2, 3))
    faces = np.concatenate([part[1] + offset for part, offset in zip(parts, offsets)])
    light = 1 - shadow * (1 - bake_shadow(vertices, normals, tree, reach))
    tinted = colors * np.stack([light ** 0.85, light ** 1.1, light], axis=1)
    return pack(vertices, normals, tinted, faces)


def pack(vertices, normals, colors, faces):
    def text(values, kind):
        return base64.b64encode(np.ascontiguousarray(values).astype(kind).tobytes()).decode()

    size = float(np.abs(vertices).max())
    return {
        "size": round(size, 5),
        "points": text(np.round(vertices / size * 32767), "<i2"),
        "normals": text(np.round(normals * 127), "i1"),
        "colors": text(np.round(np.clip(colors, 0, 1) * 255), "u1"),
        "faces": text(faces, "<u2"),
    }
