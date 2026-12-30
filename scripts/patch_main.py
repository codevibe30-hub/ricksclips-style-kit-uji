#!/usr/bin/env python3
"""Splice kampung world into kit engine main.js. Engine (cards/ink/dof/grade) untouched."""
import os, re
ROOT = os.path.expanduser("~/workspace/ricksclips-style-kit-uji")
src = open(f"{ROOT}/web/main.js").read()
world = open(f"{ROOT}/scripts/world_snippet.js").read()

# 1) replace world section: from "// ---------- world ----------" to "// ---------- cards ----------"
a = src.index("// ---------- world ----------")
b = src.index("// ---------- cards ----------")
src = src[:a] + world + "\n" + src[b:]

# 2) replace worldState function
ws = '''function worldState(S, f) {
  tutupPivot.rotation.z = -(S.lid || 0) * 1.85;
  beam.visible = !!S.beam;
  if (S.cartX != null) gerobak.position.x = S.cartX;
  rain.visible = !!S.rain;
  for (const ring of splashRings) ring.visible = !!S.rain;
  if (S.rain) {
    for (let i = 0; i < RAIN_N; i++) {
      const [x, y0, z, sp] = rainSeed[i];
      const y = 9 - ((y0 + f * 0.34 * sp) % 9);
      rainPos.set([x, y, z, x + 0.06, y - 0.42, z], i * 6);
    }
    rainGeo.attributes.position.needsUpdate = true;
    splashRings.forEach((ring, i) => { const t = ((f * 0.06 + i * 0.37) % 1); ring.scale.setScalar(0.5 + t * 1.9); ring.material.opacity = 0.8 * (1 - t); });
  }
  gentongHujan.water.position.y = 0.55 + (S.fill || 0) * 0.62;
  const dripPts = S.dripPts || [];
  drips.forEach((d, i) => {
    if (!dripPts.length) { d.visible = false; return; }
    const [x, yTop, yBot, z] = dripPts[i % dripPts.length];
    const t = ((f * 0.045 + i * 0.31) % 1);
    d.visible = true; d.position.set(x, yTop - t * (yTop - yBot), z);
  });
}
'''
src = re.sub(r"function worldState\(S, f\) \{.*?\n\}\n", ws, src, count=1, flags=re.S)

# 3) drop helmetState fn + call, water uniforms in applyLight
src = re.sub(r"const helmetState = \(h\) => \{.*?\n\};\n", "", src, count=1, flags=re.S)
src = src.replace("  helmetState(W_.helmet);\n", "")
src = src.replace("  waterU.deep.value.set(L.waterDeep); waterU.shal.value.set(L.waterShal); waterU.glint.value.set(L.glint);\n", "")
open(f"{ROOT}/web/main.js", "w").write(src)
print("patched", len(src))
