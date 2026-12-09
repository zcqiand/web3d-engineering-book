# 支架结构件生成工程：三个特征生成函数（孔位/筋板/倒角）+ 一个装配函数，
# 函数签名即参数清单——形参名写明对象与方向，默认值取标准档，注释给出可调范围，
# 改型即改参数。几何组织：基本体（底板/立板）布尔并成支架主体，孔位布尔差、
# 筋板布尔并、倒角在孔位之前做（孔边不做圆角，避免边选择扰动）。
# 尺寸单位毫米（CAD 惯例），导出转 glb 时统一缩到米制（见 build_variants.py）。
from __future__ import annotations

import cadquery as cq


def base_plate(length: float = 80.0, width: float = 50.0, thickness: float = 8.0) -> cq.Workplane:
    """底板基本体。

    length: X 方向全长，范围 40 ~ 200，默认 80
    width:  Y 方向全宽，范围 20 ~ 120，默认 50
    thickness: Z 方向厚度，范围 4 ~ 20，默认 8
    """
    # centered=False 让盒子从原点向正方向生长，孔位坐标按同一原点推算
    return cq.Workplane("XY").box(length, width, thickness, centered=False)


def wall_plate(height: float = 40.0, width: float = 50.0, thickness: float = 8.0) -> cq.Workplane:
    """立板基本体（立在底板 X=0 端，布尔并进主体）。

    height: Z 方向立起高度，范围 20 ~ 120，默认 40
    width:  Y 方向全宽，与底板 width 取同值
    thickness: X 方向板厚，范围 5 ~ 20，默认 8
    """
    return cq.Workplane("XY").box(thickness, width, height, centered=False)


def add_holes(
    bracket: cq.Workplane,
    hole_diameter: float = 6.0,
    hole_count: int = 4,
    start_offset: float = 15.0,
    spacing: float = 16.0,
    width: float = 50.0,
    thickness: float = 8.0,
) -> cq.Workplane:
    """孔位特征：底板一排贯穿孔，布尔差成孔。

    hole_diameter: 孔径，范围 3 ~ 12，默认 6
    hole_count: 孔数，范围 2 ~ 8，默认 4
    start_offset: 首孔距立板内壁的 X 向距离，范围 10 ~ 40，默认 15
    spacing: 相邻孔距，范围 8 ~ 40，默认 16
    width/thickness: 与底板同值，用于定钻孔起点与深度
    """
    for i in range(hole_count):
        x = start_offset + i * spacing
        # 钻头从底板下方起钻、穿透顶面：z 从 -1 到 thickness+1 全程贯通
        drill = (
            cq.Workplane("XY", origin=(x, width / 2.0, -1.0))
            .circle(hole_diameter / 2.0)
            .extrude(thickness + 2.0)
        )
        bracket = bracket.cut(drill)
    return bracket


def add_ribs(
    bracket: cq.Workplane,
    rib_count: int = 2,
    rib_length: float = 25.0,
    rib_height: float = 25.0,
    rib_thickness: float = 6.0,
    wall_thickness: float = 8.0,
    width: float = 50.0,
) -> cq.Workplane:
    """筋板特征：立板与底板之间的三角撑，布尔并进主体。

    rib_count: 筋板数（沿 Y 向均布），范围 2 ~ 4，默认 2
    rib_length: X 向水平边长，范围 10 ~ 60，默认 25
    rib_height: Z 向竖直边高，范围 10 ~ 60，默认 25
    rib_thickness: Y 向板厚，范围 4 ~ 12，默认 6
    wall_thickness/width: 与立板/底板同值，用于筋板定位
    """
    step = (width - rib_thickness) / (rib_count - 1)
    for i in range(rib_count):
        y0 = i * step
        # 三角形画在 XZ 平面，直角边贴住立板内壁与底板顶面；
        # XZ 工作面法向朝 -Y，extrude 负值即向 +Y 拉出板厚
        gusset = (
            cq.Workplane("XZ")
            .polyline(
                [
                    (wall_thickness, 0.0),
                    (wall_thickness + rib_length, 0.0),
                    (wall_thickness, rib_height),
                ]
            )
            .close()
            .extrude(-rib_thickness)
            .translate((0.0, y0, 0.0))
        )
        bracket = bracket.union(gusset)
    return bracket


def add_fillet(bracket: cq.Workplane, radius: float = 3.0) -> cq.Workplane:
    """倒角特征（圆角形式）：主体所有竖直棱边统一倒圆。

    radius: 圆角半径，范围 1 ~ 6，默认 3；须小于立板厚与底板厚的一半
    """
    return bracket.edges("|Z").fillet(radius)


def build_bracket(
    length: float = 80.0,
    width: float = 50.0,
    thickness: float = 8.0,
    height: float = 40.0,
    wall_thickness: float = 8.0,
    hole_diameter: float = 6.0,
    hole_count: int = 4,
    start_offset: float = 15.0,
    spacing: float = 16.0,
    rib_count: int = 2,
    rib_length: float = 25.0,
    rib_height: float = 25.0,
    rib_thickness: float = 6.0,
    fillet_radius: float = 3.0,
) -> cq.Workplane:
    """支架装配：底板并立板成 L 形主体，倒角后钻孔、再补筋板。

    形参清单即整套可调项；各参数范围见对应特征函数注释。
    顺序先倒角后钻孔：孔边保持锐边（装配孔不倒圆是机械惯例）。
    """
    body = base_plate(length, width, thickness).union(
        wall_plate(height, width, wall_thickness)
    )
    body = add_fillet(body, fillet_radius)
    body = add_holes(
        body,
        hole_diameter=hole_diameter,
        hole_count=hole_count,
        start_offset=start_offset,
        spacing=spacing,
        width=width,
        thickness=thickness,
    )
    body = add_ribs(
        body,
        rib_count=rib_count,
        rib_length=rib_length,
        rib_height=rib_height,
        rib_thickness=rib_thickness,
        wall_thickness=wall_thickness,
        width=width,
    )
    return body
