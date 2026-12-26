  // 变体色板按 id 存档：setAmbient('…-rgb') 时彩段从色板取色
  const ambientColorsById = new Map<string, string[]>();
  for (const variant of assetSpec.ambientLights) {
    ambientColorsById.set(variant.id, variant.colors);
  }

  const seatById: Record<string, THREE.Group> = {
    'seat-standard': seatStandard,
    'seat-sport': seatSport,
  };
  let currentSeat: THREE.Group = seatStandard;
  let currentTrimMaterial: THREE.Material = fabricMaterial;

  const applyTrim = (): void => {
    for (const panel of trimPanels) {
      panel.material = currentTrimMaterial;
    }
  };

  const applyAmbient = (id: string, colorHex: string): void => {
    if (id === 'ambient-single') {
      strips.singleGroup.visible = true;
      strips.rgbGroup.visible = false;
      strips.singleMaterial.color.set(colorHex);
      return;
    }
    // RGB：主段循环变体色板（colorHex 顶掉第一段便于即时预览所选主色），
    // 脚部饰条一律 colorHex。
    const palette = ambientColorsById.get(id) ?? [];
    strips.singleGroup.visible = false;
    strips.rgbGroup.visible = true;
    strips.rgbSegmentMaterials.forEach((material, index) => {
      const paletteColor = palette[index % Math.max(palette.length, 1)];
      material.color.set(index === 0 ? colorHex : (paletteColor ?? colorHex));
    });
    for (const material of strips.rgbAccentMaterials) {
      material.color.set(colorHex);
    }
  };