describe('generateTerrainHeights（确定性双钉，Review Focus 1）', () => {
  it('钉一：同 seed 同 preset 两次调用输出深等', () => {
    const first = generateTerrainHeights(42, temperate);
    const second = generateTerrainHeights(42, temperate);
    expect(second).toEqual(first);
  });

  it('钉二：seed 42 与 seed 43 输出必异', () => {
    const a = generateTerrainHeights(42, temperate);
    const b = generateTerrainHeights(43, temperate);
    expect(b).not.toEqual(a);
  });

  it('heightmap 长度 = gridSize² 且每个值 ∈ [0, 1]', () => {
    const result = generateTerrainHeights(42, temperate);
    expect(result.gridSize).toBe(temperate.params.gridSize);
    expect(result.heightmap).toHaveLength(temperate.params.gridSize ** 2);
    for (const h of result.heightmap) {
      expect(h).toBeGreaterThanOrEqual(0);
      expect(h).toBeLessThanOrEqual(1);
    }
  });

  it('heightmap 非退化平坦场（存在起伏）', () => {
    const { heightmap } = generateTerrainHeights(42, temperate);
    const min = Math.min(...heightmap);
    const max = Math.max(...heightmap);
    expect(max).toBeGreaterThan(min);
    expect(max - min).toBeGreaterThan(0.1);
  });
});