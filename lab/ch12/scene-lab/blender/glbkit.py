# -*- coding: utf-8 -*-
"""glbkit：GLB 容器的零依赖读写工具（标准库实现，Blender 内置 Python 与系统 Python 通用）。

职责边界（刻意收窄）：只做字节层面的读改写（法线取反、绕序对调、节点缩放、
统计收集），不做任何合格判定——判定归 asset-check（第 11 章），本模块不重复
它的任何检查项。scene-lab 的注入器与修复脚本共用此文件，保证「注入」与
「复检读数」走同一套解析代码，数字口径不会因两套实现而分叉。

布局背景：GLB = 12 字节头 + JSON 块 + 可选二进制块。二进制块内的顶点数据
经 bufferView/accessor 两级索引定位；本工程资产全部由同一导出器产出，
bufferView 紧密排列（无 byteStride），按紧排假设读写并在遇到步长时显式报错，
不做静默容错。
"""
import json
import struct
from pathlib import Path

# 组件类型代码 -> (字节宽, struct 字符)，只覆盖本工程会用到的四种
_COMPONENT = {
    5120: (1, "b"),  # BYTE
    5121: (1, "B"),  # UNSIGNED_BYTE
    5122: (2, "h"),  # SHORT
    5123: (2, "H"),  # UNSIGNED_SHORT
    5125: (4, "I"),  # UNSIGNED_INT
    5126: (4, "f"),  # FLOAT
}
# glTF 类型名 -> 分量数
_SHAPE = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}


class Glb:
    """一个 GLB 文件的内存形态：JSON 文档 + 二进制块，改完直接写回。"""

    def __init__(self, path):
        data = Path(path).read_bytes()
        if data[:4] != b"glTF":
            raise ValueError(f"{path}: 不是 GLB 文件（魔数不符）")
        if data[16:20] != b"JSON":
            raise ValueError(f"{path}: 首块不是 JSON 块")
        json_len = int.from_bytes(data[12:16], "little")
        self.doc = json.loads(data[20:20 + json_len].decode("utf-8"))
        self.bin = bytearray()
        off = 20 + json_len
        while off + 8 <= len(data):
            chunk_len = int.from_bytes(data[off:off + 4], "little")
            if data[off + 4:off + 8][:3] == b"BIN":
                self.bin = bytearray(data[off + 8:off + 8 + chunk_len])
            off += 8 + chunk_len
        # 二进制块永远挂在 buffers[0]（单文件单缓冲），此约定由导出器保证
        if self.doc.get("buffers") and self.doc["buffers"][0].get("uri"):
            raise ValueError("外链缓冲不在本工具支持面内")

    def save(self, path):
        """写回 GLB：JSON 块按四字节对齐补空格，二进制块补零（规范要求）。"""
        payload = json.dumps(self.doc, ensure_ascii=False,
                             separators=(",", ":")).encode("utf-8")
        if len(payload) % 4:
            payload += b" " * (4 - len(payload) % 4)
        if len(self.bin) % 4:
            self.bin += b"\x00" * (4 - len(self.bin) % 4)
        total = 12 + 8 + len(payload) + 8 + len(self.bin)
        out = b"glTF" + struct.pack("<II", 2, total)
        out += struct.pack("<I", len(payload)) + b"JSON" + payload
        if self.bin:
            out += struct.pack("<I", len(self.bin)) + b"BIN\x00" + bytes(self.bin)
        Path(path).write_bytes(out)

    # ------------------------------------------------------------------
    # accessor 读写：注入与修复共用的唯一数据通道
    # ------------------------------------------------------------------
    def _view_span(self, view_index):
        view = self.doc["bufferViews"][view_index]
        if view.get("byteStride"):
            raise ValueError("非紧排 bufferView 不在支持面内（本工程导出器不产生）")
        start = view.get("byteOffset", 0)
        return start, start + view["byteLength"]

    def read_accessor(self, accessor_index):
        """把 accessor 读成扁平数值列表（按声明顺序逐分量展开）。"""
        acc = self.doc["accessors"][accessor_index]
        width, fmt = _COMPONENT[acc["componentType"]]
        comps = _SHAPE[acc["type"]]
        start, end = self._view_span(acc["bufferView"])
        chunk = self.bin[start + acc.get("byteOffset", 0):end]
        step = width * comps
        if len(chunk) < acc["count"] * step:
            raise ValueError("accessor 声明数量超出 bufferView 范围")
        return [v for v in struct.unpack(f"<{acc['count'] * comps}{fmt}", chunk[:acc["count"] * step])]

    def write_accessor(self, accessor_index, values):
        acc = self.doc["accessors"][accessor_index]
        width, fmt = _COMPONENT[acc["componentType"]]
        comps = _SHAPE[acc["type"]]
        start, _ = self._view_span(acc["bufferView"])
        off = start + acc.get("byteOffset", 0)
        self.bin[off:off + len(values) * width] = struct.pack(
            f"<{len(values)}{fmt}", *values)

    # ------------------------------------------------------------------
    # 遍历辅助：网格图元与其属性 accessor
    # ------------------------------------------------------------------
    def iter_primitives(self):
        """产出 (网格序号, 图元序号, 图元字典)。"""
        for mi, mesh in enumerate(self.doc.get("meshes", [])):
            for pi, prim in enumerate(mesh.get("primitives", [])):
                yield mi, pi, prim

    def primitive_accessor(self, prim, attr):
        attrs = prim.get("attributes", {})
        return attrs.get(attr)

    # ------------------------------------------------------------------
    # 统计收集：回执与自检共用的读数（只读，不判定）
    # ------------------------------------------------------------------
    def stats(self):
        """收集件级读数：顶点/三角面数/材质数/根节点缩放/包围盒（米）。"""
        acc_cache = {}
        vertices = triangles = 0
        bbox_min = [None, None, None]
        bbox_max = [None, None, None]
        for _, _, prim in self.iter_primitives():
            pos_acc = self.primitive_accessor(prim, "POSITION")
            n = self.doc["accessors"][pos_acc]["count"]
            vertices += n
            idx_acc = prim.get("indices")
            count = self.doc["accessors"][idx_acc]["count"] if idx_acc is not None else n
            triangles += count // 3
            if pos_acc not in acc_cache:
                acc_cache[pos_acc] = self.read_accessor(pos_acc)
            for i in range(n):
                x, y, z = acc_cache[pos_acc][i * 3:i * 3 + 3]
                for axis, val in enumerate((x, y, z)):
                    lo, hi = bbox_min[axis], bbox_max[axis]
                    bbox_min[axis] = val if lo is None else min(lo, val)
                    bbox_max[axis] = val if hi is None else max(hi, val)
        scale = None
        for node in self.doc.get("nodes", []):
            if "mesh" in node and node.get("scale"):
                scale = node["scale"]
        size = [round(hi - lo, 4) if lo is not None else 0.0
                for lo, hi in zip(bbox_min, bbox_max)]
        return {
            "vertices": vertices,
            "triangles": triangles,
            "materials": len(self.doc.get("materials", [])),
            "node_scale": scale,
            "bbox_size": size,
        }

    def normal_orientation_sample(self):
        """法线朝向抽样读数：逐顶点算 normal 与「顶点指向几何中心反向」的夹角余弦均值。

        中心在几何内部的封闭体上，朝外法线的余弦均值为正，朝内为负——
        倒扣故障的定位读数就取这个均值的正负号（第 3 章抽样法线的手法同源）。
        """
        values = []
        for _, _, prim in self.iter_primitives():
            pos_acc = self.primitive_accessor(prim, "POSITION")
            nrm_acc = self.primitive_accessor(prim, "NORMAL")
            if pos_acc is None or nrm_acc is None:
                continue
            pos = self.read_accessor(pos_acc)
            nrm = self.read_accessor(nrm_acc)
            n = self.doc["accessors"][pos_acc]["count"]
            cx = sum(pos[i * 3:i * 3 + 3][0] for i in range(n)) / n
            cy = sum(pos[i * 3:i * 3 + 3][1] for i in range(n)) / n
            cz = sum(pos[i * 3:i * 3 + 3][2] for i in range(n)) / n
            for i in range(n):
                px, py, pz = pos[i * 3:i * 3 + 3]
                nx, ny, nz = nrm[i * 3:i * 3 + 3]
                vx, vy, vz = px - cx, py - cy, pz - cz
                vl = (vx * vx + vy * vy + vz * vz) ** 0.5 or 1.0
                nl = (nx * nx + ny * ny + nz * nz) ** 0.5 or 1.0
                values.append((vx * nx + vy * ny + vz * nz) / (vl * nl))
        return sum(values) / len(values) if values else None

    def winding_sign(self):
        """绕序符号读数：有符号体积六分之一的正负（带绕序一致性假设）。

        封闭体逐面绕序一致朝外时有符号体积为正；注入绕序对调后整体翻负——
        修复脚本据此判断是否需要把面朝向统一翻回外侧。
        """
        total = 0.0
        for _, _, prim in self.iter_primitives():
            pos_acc = self.primitive_accessor(prim, "POSITION")
            idx_acc = prim.get("indices")
            pos = self.read_accessor(pos_acc)
            idx = self.read_accessor(idx_acc) if idx_acc is not None else list(range(len(pos) // 3))
            for t in range(0, len(idx), 3):
                a, b, c = (idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3)
                ax, ay, az = pos[a:a + 3]
                bx, by, bz = pos[b:b + 3]
                cx, cy, cz = pos[c:c + 3]
                ux, uy, uz = bx - ax, by - ay, bz - az
                vx, vy, vz = cx - ax, cy - ay, cz - az
                wx = uy * vz - uz * vy
                wy = uz * vx - ux * vz
                wz = ux * vy - uy * vx
                total += (ax * wx + ay * wy + az * wz) / 6.0
        return total
