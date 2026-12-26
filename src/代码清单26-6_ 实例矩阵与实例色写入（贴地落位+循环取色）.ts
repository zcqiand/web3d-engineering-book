    const matrix = new THREE.Matrix4();
    const color = new THREE.Color();
    let instanceIndex = 0;
    for (const prop of doc.props) {
      if (prop.kind !== kind) continue;
      matrix.makeTranslation(
        toWorld(prop.x),
        prop.height * HEIGHT_SCALE + KIND_Y_OFFSET[kind],
        toWorld(prop.y),
      );
      mesh.setMatrixAt(instanceIndex, matrix);
      color.set(palette[instanceIndex % palette.length] ?? palette[0] ?? '#8b6f47');
      mesh.setColorAt(instanceIndex, color);
      instanceIndex += 1;
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor !== null) mesh.instanceColor.needsUpdate = true;
    group.add(mesh);