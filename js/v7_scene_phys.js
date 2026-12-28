/* js/v7_scene_phys.js — v7 场景柔性物体物理（窗帘、纱帘、绿植、吊灯） */
(function(){
  const T = window.THREE; if (!T) return;
  let last = 0, t0 = performance.now();
  function tick(now){
    requestAnimationFrame(tick);
    if (now - last < 33) return; // ~30fps，低开销
    last = now;
    const room = window.__room; if (!room) return;
    let active = false;
    try { active = !!(window.__V5Room && window.__V5Room.active); } catch (e) {}
    if (!active) return;
    const t = (now - t0) / 1000;
    let wind = 0.28; // v8：微风级别，植物/窗帘只轻微摆动
    try { const mv = window.__move21 && window.__move21.state; if (mv && mv.moving) wind += 0.10; } catch (e) {}
    const swayList = room.userData.__v7Sways || (room.userData.__v7Sways = []);
    if (!swayList.length) {
      room.traverse((o) => { if (o.userData && o.userData.__v7Sway) { o.userData.__v7Sway.__obj = o; swayList.push(o.userData.__v7Sway); } });
    }
    for (let k = 0; k < swayList.length; k++) {
      const s = swayList[k], o = s.__obj; if (!o) continue;
      if (s.type === 'curtain') {
        const mesh = o, pos = mesh.geometry && mesh.geometry.attributes && mesh.geometry.attributes.position;
        if (!pos || !s.base || s.base.length !== pos.array.length) continue;
        const arr = pos.array, base = s.base, H = 2.74;
        for (let i = 0; i < pos.count; i++) {
          const bx = base[i * 3], by = base[i * 3 + 1], bz = base[i * 3 + 2];
          const hf = (by + H / 2) / H; // 底部摆幅最大，顶部挂在窗帘杆上不动
          const f = hf * hf * (3 - 2 * hf);
          const gust = Math.sin(t * 0.9 + s.phase) * 0.55 + Math.sin(t * 1.9 + s.phase * 1.7 + bx * 2.4) * 0.25 + Math.sin(t * 3.3 + bx * 5.0 + by * 1.5) * 0.12;
          arr[i * 3 + 2] = bz + gust * s.amp * wind * f;
          arr[i * 3] = bx + Math.sin(t * 1.1 + s.phase + by * 0.8) * s.amp * 0.25 * f;
        }
        pos.needsUpdate = true;
      } else if (s.type === 'pendant') {
        o.rotation.z = Math.sin(t * 0.85 + s.phase) * s.amp * 0.5 + Math.sin(t * 2.1 + s.phase) * s.amp * 0.09;
        o.rotation.x = Math.sin(t * 1.15 + s.phase * 1.6) * s.amp * 0.55;
      } else if (s.type === 'leaf') {
        const a = s.amp * (0.35 + 0.20 * wind);
        o.rotation.x = s.baseAngleX + Math.sin(t * 1.35 + s.phase) * a + Math.sin(t * 3.7 + s.phase * 2.3) * a * 0.26;
        o.rotation.z = s.baseAngleZ + Math.sin(t * 1.75 + s.phase * 0.7) * a * 0.8 + Math.sin(t * 4.3 + s.phase) * a * 0.18;
      }
    }
  }
  requestAnimationFrame(tick);
})();
