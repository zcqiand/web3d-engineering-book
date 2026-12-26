describe('quotePrice', () => {
  it('全标准选配 → total=basePrice=258000，lines 3 条且全 0 价', () => {
    const quote = quotePrice(baseDoc, allStandard);
    expect(quote).toEqual({
      ok: true,
      basePrice: 258000,
      total: 258000,
      currency: 'CNY',
      lines: [
        { id: 'seat-standard', label: '标准座椅', price: 0 },
        { id: 'trim-fabric', label: '织物内饰', price: 0 },
        { id: 'ambient-single', label: '单色氛围灯', price: 0, },
      ],
    });
  });

  it('sport+leather+rgb → total=284000，lines 价格与 catalog 一致', () => {
    const quote = quotePrice(baseDoc, {
      seatId: 'seat-sport',
      trimId: 'trim-leather',
      ambientLightId: 'ambient-rgb',
    });
    expect(quote.ok).toBe(true);
    if (!quote.ok) return;
    expect(quote.total).toBe(284000);
    expect(quote.basePrice).toBe(258000);
    expect(quote.lines.map((line) => line.price)).toEqual([12000, 8000, 6000]);
    expect(quote.lines.map((line) => line.id)).toEqual([
      'seat-sport',
      'trim-leather',
      'ambient-rgb',
    ]);
  });

  it('未知 seatId → UNKNOWN_OPTION', () => {
    const quote = quotePrice(baseDoc, { ...allStandard, seatId: 'seat-gold' });
    expect(quote).toMatchObject({ ok: false, code: 'UNKNOWN_OPTION' });
  });

  it('sport×fabric → INCOMPATIBLE，message 含 reason', () => {
    const quote = quotePrice(baseDoc, { ...allStandard, seatId: 'seat-sport' });
    expect(quote).toMatchObject({ ok: false, code: 'INCOMPATIBLE' });
    if (quote.ok) return;
    expect(quote.message).toContain('运动座椅仅适配真皮或 Alcantara 内饰');
  });
});