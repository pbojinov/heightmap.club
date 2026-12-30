(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HeightmapTerrain = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  function smooth(t) { return t * t * t * (t * (t * 6 - 15) + 10); }
  function mix(a, b, t) { return a + (b - a) * t; }
  function fade(value) { return smooth(Math.max(0, Math.min(1, value))); }
  function lattice(x, y, seed) {
    var n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + seed;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  }
  function noise(x, y, seed) {
    var ix = Math.floor(x), iy = Math.floor(y), u = smooth(x - ix), v = smooth(y - iy);
    return mix(mix(lattice(ix, iy, seed), lattice(ix + 1, iy, seed), u), mix(lattice(ix, iy + 1, seed), lattice(ix + 1, iy + 1, seed), u), v);
  }
  function fbm(x, y, seed, octaves) {
    var value = 0, amplitude = 0.5, total = 0;
    for (var i = 0; i < octaves; i++) {
      value += noise(x, y, seed + i * 977) * amplitude; total += amplitude; amplitude *= 0.49;
      x = x * 2.03 + 7.4; y = y * 2.03 + 3.1;
    }
    return value / total;
  }
  function generate(options) {
    options = options || {};
    var size = options.size === undefined ? 129 : options.size, kind = options.kind || 'clouds', seed = options.seed >>> 0;
    if (!Number.isInteger(size) || size < 17 || size > 257) throw new RangeError('Height field size must be an integer between 17 and 257');
    if (['clouds', 'dunes', 'ridges'].indexOf(kind) === -1) throw new RangeError('Unknown landscape type');
    var heights = new Float32Array(size * size), maximum = 0, scale = 3.2 + lattice(0, 0, seed) * 1.5;
    for (var row = 0; row < size; row++) for (var col = 0; col < size; col++) {
      var x = col / (size - 1), y = row / (size - 1), u = x * scale + 17.2, v = y * scale + 41.8;
      var wx = fbm(u * 0.65, v * 0.65, seed + 1987, 3), wy = fbm(u * 0.65 + 4, v * 0.65 + 9, seed + 7231, 3);
      var cloud = fbm(u + wx * 1.7, v + wy * 1.7, seed, 5), value;
      if (kind === 'dunes') {
        var wave = (Math.sin((u * 1.15 + v * 0.32 + wx * 1.3) * Math.PI * 2) + 1) * 0.5;
        value = Math.pow(wave, 1.9) * 0.7 + cloud * 0.3;
      } else if (kind === 'ridges') {
        value = Math.pow(1 - Math.abs(2 * cloud - 1), 4.2) * (0.55 + 0.45 * fbm(u * 0.6, v * 0.6, seed + 4567, 3));
      } else value = Math.pow(fade((cloud - 0.16) / 0.68), 1.4);
      value *= fade(x / 0.17) * fade((1 - x) / 0.17) * fade(y / 0.17) * fade((1 - y) / 0.17);
      heights[row * size + col] = value; maximum = Math.max(maximum, value);
    }
    if (maximum > 0) for (var i = 0; i < heights.length; i++) heights[i] /= maximum;
    return { seed: seed, kind: kind, size: size, heights: heights };
  }
  return { generate: generate };
}));
