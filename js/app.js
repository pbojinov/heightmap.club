(function () {
  'use strict';
  var host = document.getElementById('scene');
  var field, surface, lines, camera, controls, renderer, scene;
  var kind = 'clouds', view = 'surface';
  var palettes = {
    clouds: { colors: [0x164c59, 0x7aafa9, 0xeee9ce], title: 'Cloud studies.', copy: 'Soft peaks and quiet valleys. A different world every time.' },
    dunes: { colors: [0x4d3530, 0xc88c58, 0xf7d9a4], title: 'Dune studies.', copy: 'A few waves of noise, folded into a shifting sea of sand.' },
    ridges: { colors: [0x293650, 0x8b8eac, 0xeae1e5], title: 'Ridge studies.', copy: 'Long contours and sharp crests, drawn from the same noise.' }
  };
  var width = 132, depth = 112, relief = 27;
  var center = new THREE.Vector3();
  var defaultDirection = new THREE.Vector3(1.05, 1.35, 1.7).normalize();
  var up = new THREE.Vector3(0, 1, 0), renderQueued = false;

  function render() {
    if (!renderer || renderQueued) return;
    renderQueued = true;
    requestAnimationFrame(function () { renderQueued = false; renderer.render(scene, camera); });
  }
  function makeSurface(data) {
    var size = data.size, count = size * size;
    var positions = new Float32Array(count * 3), colors = new Float32Array(count * 3);
    var indices = new Uint16Array((size - 1) * (size - 1) * 6), cursor = 0;
    var stops = palettes[kind].colors;
    var low = new THREE.Color(stops[0]), middle = new THREE.Color(stops[1]), high = new THREE.Color(stops[2]);
    for (var y = 0; y < size; y++) for (var x = 0; x < size; x++) {
      var i = y * size + x, value = data.heights[i];
      var color = value < 0.48 ? low.clone().lerp(middle, value / 0.48) : middle.clone().lerp(high, (value - 0.48) / 0.52);
      positions[i * 3] = (x / (size - 1) - 0.5) * width;
      positions[i * 3 + 1] = value * relief;
      positions[i * 3 + 2] = (y / (size - 1) - 0.5) * depth;
      colors[i * 3] = color.r; colors[i * 3 + 1] = color.g; colors[i * 3 + 2] = color.b;
      if (x < size - 1 && y < size - 1) {
        var a = i, b = i + 1, c = i + size, d = i + size + 1;
        indices[cursor++] = a; indices[cursor++] = c; indices[cursor++] = b;
        indices[cursor++] = b; indices[cursor++] = c; indices[cursor++] = d;
      }
    }
    var geometry = new THREE.BufferGeometry();
    geometry.addAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.addAttribute('color', new THREE.BufferAttribute(colors, 3));
    geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    geometry.computeVertexNormals(); geometry.computeBoundingBox();
    return geometry;
  }
  function makeLines(data, positions) {
    var values = [], size = data.size;
    function segment(a, b) {
      values.push(positions[a * 3], positions[a * 3 + 1] + 0.09, positions[a * 3 + 2],
        positions[b * 3], positions[b * 3 + 1] + 0.09, positions[b * 3 + 2]);
    }
    for (var y = 0; y < size; y += 4) for (var x = 1; x < size; x++) segment(y * size + x - 1, y * size + x);
    for (var col = 0; col < size; col += 4) for (var row = 1; row < size; row++) segment((row - 1) * size + col, row * size + col);
    var geometry = new THREE.BufferGeometry();
    geometry.addAttribute('position', new THREE.BufferAttribute(new Float32Array(values), 3));
    return geometry;
  }
  function fitView(reset) {
    if (!surface || !host.clientWidth || !host.clientHeight) return;
    var box = surface.geometry.boundingBox;
    center.set(0, relief * 0.28, 0);
    var direction = reset ? defaultDirection.clone() : camera.position.clone().sub(controls.target).normalize();
    var right = new THREE.Vector3().crossVectors(up, direction).normalize();
    var vertical = new THREE.Vector3().crossVectors(direction, right).normalize();
    var tangent = Math.tan(camera.fov * Math.PI / 360), distance = 0;
    for (var x = 0; x < 2; x++) for (var y = 0; y < 2; y++) for (var z = 0; z < 2; z++) {
      var corner = new THREE.Vector3(x ? box.max.x : box.min.x, y ? box.max.y : box.min.y, z ? box.max.z : box.min.z).sub(center);
      distance = Math.max(distance, corner.dot(direction) + Math.abs(corner.dot(right)) / (tangent * camera.aspect * 0.86),
        corner.dot(direction) + Math.abs(corner.dot(vertical)) / (tangent * 0.86));
    }
    controls.target.copy(center);
    camera.position.copy(center).add(direction.multiplyScalar(distance));
    controls.minDistance = distance * 0.52; controls.maxDistance = distance * 2.3;
    controls.update(); controls.saveState(); render();
  }
  function resize() {
    var w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix(); fitView(false);
  }
  function paintPreview() {
    var canvas = document.getElementById('texture-preview'), context = canvas.getContext('2d');
    var pixels = context.createImageData(canvas.width, canvas.height);
    for (var y = 0; y < canvas.height; y++) for (var x = 0; x < canvas.width; x++) {
      var sample = field.heights[Math.round(y / (canvas.height - 1) * (field.size - 1)) * field.size + Math.round(x / (canvas.width - 1) * (field.size - 1))];
      var i = (y * canvas.width + x) * 4, value = Math.round(sample * 235 + 12);
      pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = value; pixels.data[i + 3] = 255;
    }
    context.putImageData(pixels, 0, 0);
  }
  function setView(next) {
    view = next;
    if (surface) surface.visible = view === 'surface';
    if (lines) lines.material.opacity = view === 'surface' ? 0.12 : 0.8;
    document.querySelectorAll('[data-view]').forEach(function (button) { button.setAttribute('aria-pressed', String(button.dataset.view === view)); });
    render();
  }
  function generate() {
    var seed = Math.floor(Math.random() * 4294967296) >>> 0;
    if (field && seed === field.seed) seed = (seed + 1) >>> 0;
    field = HeightmapTerrain.generate({ seed: seed, kind: kind });
    if (surface) { scene.remove(surface); surface.geometry.dispose(); surface.material.dispose(); }
    if (lines) { scene.remove(lines); lines.geometry.dispose(); lines.material.dispose(); }
    var geometry = makeSurface(field);
    surface = new THREE.Mesh(geometry, new THREE.MeshPhongMaterial({ vertexColors: THREE.VertexColors, side: THREE.DoubleSide, shininess: 22, specular: 0x294a48, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
    lines = new THREE.LineSegments(makeLines(field, geometry.attributes.position.array), new THREE.LineBasicMaterial({ color: 0xc1e4d5, transparent: true, opacity: 0.12 }));
    scene.add(surface); scene.add(lines); paintPreview();
    document.getElementById('study-title').textContent = palettes[kind].title;
    document.getElementById('study-description').textContent = palettes[kind].copy;
    document.getElementById('seed-label').textContent = '#' + seed.toString(16).padStart(8, '0');
    document.getElementById('announcement').textContent = 'New ' + kind + ' landscape generated.';
    document.querySelectorAll('[data-kind]').forEach(function (button) { button.setAttribute('aria-pressed', String(button.dataset.kind === kind)); });
    setView(view); fitView(true);
  }
  function initialize() {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.setClearColor(0x081a23, 0); renderer.gammaOutput = true;
    renderer.domElement.tabIndex = 0;
    renderer.domElement.setAttribute('role', 'img');
    renderer.domElement.setAttribute('aria-label', 'Interactive three-dimensional landscape. Arrow keys rotate; plus and minus zoom.');
    host.insertBefore(renderer.domElement, host.firstChild);
    scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(39, 1, 0.1, 2000);
    camera.position.copy(defaultDirection).multiplyScalar(200);
    controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enablePan = false; controls.enableKeys = false; controls.enableDamping = false;
    controls.minPolarAngle = 0.2; controls.maxPolarAngle = Math.PI * 0.47; controls.rotateSpeed = 0.7;
    controls.addEventListener('change', render);
    scene.add(new THREE.HemisphereLight(0xddeef1, 0x15313a, 0.8));
    var sun = new THREE.DirectionalLight(0xffe8ca, 1.05); sun.position.set(-60, 90, 35); scene.add(sun);
    var fill = new THREE.DirectionalLight(0x8fbccd, 0.45); fill.position.set(65, 40, -50); scene.add(fill);
    var grid = new THREE.GridHelper(500, 40, 0x204450, 0x173742);
    grid.position.y = -3; grid.material.transparent = true; grid.material.opacity = 0.19; scene.add(grid);
    scene.fog = new THREE.FogExp2(0x0c2530, 0.0012);
    resize(); generate();
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(resize).observe(host);
    else window.addEventListener('resize', resize);
    document.getElementById('regenerate').addEventListener('click', generate);
    document.getElementById('reset-view').addEventListener('click', function () { fitView(true); });
    document.querySelectorAll('[data-kind]').forEach(function (button) { button.addEventListener('click', function () { kind = button.dataset.kind; generate(); }); });
    document.querySelectorAll('[data-view]').forEach(function (button) { button.addEventListener('click', function () { setView(button.dataset.view); }); });
    renderer.domElement.addEventListener('keydown', function (event) {
      var offset = camera.position.clone().sub(controls.target);
      var radius = offset.length(), angle = Math.atan2(offset.x, offset.z), polar = Math.acos(offset.y / radius);
      if (event.key === 'ArrowLeft') angle -= 0.12;
      else if (event.key === 'ArrowRight') angle += 0.12;
      else if (event.key === 'ArrowUp') polar -= 0.1;
      else if (event.key === 'ArrowDown') polar += 0.1;
      else if (event.key === '+' || event.key === '=') radius *= 0.9;
      else if (event.key === '-') radius *= 1.1;
      else return;
      event.preventDefault();
      polar = Math.max(controls.minPolarAngle, Math.min(controls.maxPolarAngle, polar));
      radius = Math.max(controls.minDistance, Math.min(controls.maxDistance, radius));
      camera.position.set(controls.target.x + radius * Math.sin(polar) * Math.sin(angle), controls.target.y + radius * Math.cos(polar), controls.target.z + radius * Math.sin(polar) * Math.cos(angle));
      controls.update(); render();
    });
  }
  try { initialize(); }
  catch (error) {
    if (renderer) renderer.domElement.remove();
    document.getElementById('fallback').hidden = false;
    document.querySelectorAll('button').forEach(function (button) { button.disabled = true; });
    console.error('Heightmap could not initialize:', error);
  }
}());
