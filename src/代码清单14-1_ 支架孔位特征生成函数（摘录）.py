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