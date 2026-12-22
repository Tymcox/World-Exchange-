(() => {
  const canvas = document.querySelector(".globe-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) return;

  // Simplified geographic outlines in [longitude, latitude] degrees.
  const land = [
    [[-168,72],[-145,70],[-130,55],[-124,48],[-117,32],[-106,23],[-98,18],[-83,9],[-78,24],[-80,32],[-70,45],[-58,52],[-62,61],[-83,67],[-105,72],[-130,72]],
    [[-81,12],[-70,10],[-60,-4],[-51,-2],[-44,-14],[-49,-27],[-55,-36],[-66,-55],[-74,-42],[-78,-20]],
    [[-11,71],[10,72],[30,66],[40,56],[28,48],[18,42],[5,36],[-8,36],[-16,50]],
    [[-17,35],[2,37],[24,32],[35,15],[43,5],[40,-12],[30,-30],[18,-35],[8,-29],[-1,-17],[-9,4],[-17,17]],
    [[28,70],[55,70],[80,62],[105,58],[130,52],[150,58],[170,52],[160,42],[142,36],[126,22],[112,8],[98,7],[85,20],[72,8],[58,24],[45,32],[34,43]],
    [[112,-11],[130,-10],[145,-16],[153,-27],[145,-39],[128,-35],[115,-25]],
    [[-8,58],[-3,58],[0,52],[-5,50],[-8,54]],
    [[47,-13],[51,-16],[50,-25],[46,-24]],
    [[-24,66],[-18,66],[-20,62],[-24,63]],
    [[130,32],[137,35],[141,40],[145,44],[141,39],[136,34]],
    [[-180,-72],[-120,-74],[-60,-72],[0,-75],[60,-72],[120,-74],[180,-72]]
  ];

  let width = 0, height = 0, radius = 0, rotation = 0, frame = 0;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function resize() {
    const box = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = Math.max(1, box.width);
    height = Math.max(1, box.height);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    radius = Math.min(width, height) * 0.465;
  }

  function project(lon, lat, cx, cy) {
    const lambda = (lon * Math.PI / 180) + rotation;
    const phi = lat * Math.PI / 180;
    const cosPhi = Math.cos(phi);
    const z = cosPhi * Math.cos(lambda);
    return {
      x: cx + radius * cosPhi * Math.sin(lambda),
      y: cy - radius * Math.sin(phi),
      z
    };
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    const cx = width / 2;
    const cy = height / 2;

    // Deep emerald body, shaded as a lit three-dimensional sphere.
    const sphere = ctx.createRadialGradient(cx - radius * .34, cy - radius * .42, radius * .04, cx, cy, radius * 1.18);
    sphere.addColorStop(0, "#8af0c8");
    sphere.addColorStop(.13, "#168d67");
    sphere.addColorStop(.48, "#075b43");
    sphere.addColorStop(.78, "#03382f");
    sphere.addColorStop(1, "#010e10");
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = sphere;
    ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

    // Longitude and latitude lines follow the spherical projection.
    ctx.lineWidth = Math.max(.55, radius * .003);
    ctx.strokeStyle = "rgba(207,244,220,.19)";
    for (let lat = -60; lat <= 60; lat += 30) {
      ctx.beginPath();
      let open = false;
      for (let lon = -180; lon <= 180; lon += 3) {
        const p = project(lon, lat, cx, cy);
        if (p.z > 0) {
          if (!open) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
          open = true;
        } else open = false;
      }
      ctx.stroke();
    }
    for (let lon = -180; lon < 180; lon += 30) {
      ctx.beginPath();
      let open = false;
      for (let lat = -90; lat <= 90; lat += 2) {
        const p = project(lon, lat, cx, cy);
        if (p.z > 0) {
          if (!open) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
          open = true;
        } else open = false;
      }
      ctx.stroke();
    }

    // Metallic gold continents, with a restrained embossed edge.
    const gold = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
    gold.addColorStop(0, "#fff1b2");
    gold.addColorStop(.32, "#e9c66d");
    gold.addColorStop(.7, "#b27b2e");
    gold.addColorStop(1, "#f7df91");
    ctx.fillStyle = gold;
    ctx.strokeStyle = "rgba(255,235,166,.8)";
    ctx.lineWidth = Math.max(.8, radius * .006);
    ctx.shadowColor = "rgba(236,190,91,.42)";
    ctx.shadowBlur = radius * .025;
    for (const polygon of land) {
      ctx.beginPath();
      let started = false;
      let visibleCount = 0;
      for (const [lon, lat] of polygon) {
        const p = project(lon, lat, cx, cy);
        if (p.z > .015) {
          if (!started) { ctx.moveTo(p.x, p.y); started = true; }
          else ctx.lineTo(p.x, p.y);
          visibleCount++;
        } else if (started) {
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          started = false;
        }
      }
      if (started && visibleCount > 2) { ctx.closePath(); ctx.fill(); ctx.stroke(); }
    }
    ctx.shadowBlur = 0;

    // Atmospheric rim and polished specular highlight.
    const rim = ctx.createRadialGradient(cx, cy, radius * .82, cx, cy, radius * 1.02);
    rim.addColorStop(0, "rgba(34,220,157,0)");
    rim.addColorStop(.78, "rgba(45,224,165,.05)");
    rim.addColorStop(1, "rgba(102,255,197,.55)");
    ctx.fillStyle = rim;
    ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

    const shine = ctx.createRadialGradient(cx - radius * .42, cy - radius * .48, 0, cx - radius * .3, cy - radius * .36, radius * .92);
    shine.addColorStop(0, "rgba(255,255,255,.34)");
    shine.addColorStop(.18, "rgba(188,255,226,.12)");
    shine.addColorStop(.55, "rgba(255,255,255,0)");
    shine.addColorStop(1, "rgba(0,0,0,.32)");
    ctx.fillStyle = shine;
    ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
    ctx.restore();

    // Fine gold edge around the sphere.
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(238,207,127,.9)";
    ctx.lineWidth = Math.max(1, radius * .009);
    ctx.stroke();

    if (!reducedMotion) rotation += .0022;
    frame = requestAnimationFrame(draw);
  }

  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  draw();
  window.addEventListener("pagehide", () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
  }, { once: true });
})();