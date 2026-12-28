/* js/world.js */
/*
 * 屋中男友 · 世界系统
 * 官方只给了 UE 关卡（Lingchat.usmap），没有导出任何场景模型，
 * 所以这里用实体几何搭一座可走的日式小镇 + 一间可交互的室内：
 * 街道、鸟居、樱花树、石灯笼、池塘、和式房屋、庭院，室内有沙发/床/桌。
 * 角色可走、可跑、可坐、可传送，碰撞用 AABB。
 */
(function (global) {
  'use strict';
  const T = global.THREE;

  function mat(color, opt) {
    const m = new T.MeshLambertMaterial(Object.assign({ color: color }, opt || {}));
    return m;
  }
  function box(w, h, d, color, x, y, z, opt) {
    const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat(color, opt));
    m.position.set(x || 0, y == null ? h / 2 : y, z || 0);
    m.receiveShadow = true;
    return m;
  }
  function cyl(rt, rb, h, color, x, y, z, seg) {
    const m = new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg || 10), mat(color));
    m.position.set(x || 0, y == null ? h / 2 : y, z || 0);
    m.receiveShadow = true;
    return m;
  }
  function ball(r, color, x, y, z, flat) {
    const m = new T.Mesh(new T.SphereGeometry(r, 12, 10), mat(color, flat ? { flatShading: true } : null));
    m.position.set(x || 0, y || 0, z || 0);
    return m;
  }

  const World = {
    av: null,
    scene: null,
    root: null,
    town: null,
    room: null,
    mode: 'town',
    time: 'day',
    pos: new T.Vector3(0, 0, 7),
    yaw: Math.PI,
    keys: {},
    joy: { x: 0, y: 0, active: false },
    moveTarget: null,
    colliders: { town: [], room: [] },
    get col() { return this.colliders[this.mode] || this.colliders.town; },
    seats: [],
    spots: [],
    nearby: null,
    seated: null,
    speed: 0,
    gait: 0,
    hud: null,
    inited: false,
    groundMeshes: [],

    init(av) {
      if (this.inited) return this;
      this.av = av;
      this.scene = av.scene;
      this.root = new T.Group();
      this.root.name = 'world';
      this.scene.add(this.root);
      this.town = new T.Group();
      this.room = new T.Group();
      this.room.visible = false;
      this.root.add(this.town, this.room);
      // 旧示例小镇场景已移除：只保留电脑原版的室内场景（官方家具）
      this.buildZones();
      this.mode = 'town';
      this.buildRoom();
      this.mode = 'room';
      this.buildHud();
      this.bindInput();
      this.inited = true;
      this.enter('room');
      av.onTick = (dt) => this.update(dt);
      return this;
    },

    /* ---------------- 场景搭建 ---------------- */
    buildTown() {
      const g = this.town;
      const ground = new T.Mesh(new T.PlaneGeometry(200, 200), mat(0x55663f));
      ground.rotation.x = -Math.PI / 2;
      ground.receiveShadow = true;
      ground.name = '地面';
      g.add(ground);
      this.groundMeshes.push(ground);

      // 主街（石板）与侧巷
      const road = box(4.2, 0.06, 76, 0x8d8578, 0, 0.03, 0);
      road.name = '街道';
      g.add(road);
      this.groundMeshes.push(road);
      [-18, 14].forEach((z) => {
        const lane = box(26, 0.05, 3.2, 0x7f776a, 0, 0.025, z);
        g.add(lane);
        this.groundMeshes.push(lane);
      });

      // 两侧和式房屋
      const houseColors = [0xd9cdb6, 0xcfc0a6, 0xe0d5c0, 0xc9b99f];
      const roofColors = [0x3b3a40, 0x453a36, 0x33343c];
      const rows = [
        [-6.4, 2], [-6.4, -6], [-6.4, -14], [-6.4, -22], [-6.4, 10],
        [6.4, 2], [6.4, -6], [6.4, -14], [6.4, -22], [6.4, 10]
      ];
      rows.forEach((r, i) => {
        const h = this.house(houseColors[i % 4], roofColors[i % 3], i % 2 ? 1 : -1);
        h.position.set(r[0], 0, r[1]);
        g.add(h);
        const w = 3.4, d = 3.0;
        this.col.push({ minX: r[0] - w / 2, maxX: r[0] + w / 2, minZ: r[1] - d / 2, maxZ: r[1] + d / 2 });
      });

      // 鸟居
      const torii = new T.Group();
      const red = 0xb2372f;
      torii.add(cyl(0.16, 0.18, 3.4, red, -1.5, 1.7, 0));
      torii.add(cyl(0.16, 0.18, 3.4, red, 1.5, 1.7, 0));
      const beam = box(4.2, 0.24, 0.28, red, 0, 3.5, 0);
      torii.add(beam);
      torii.add(box(3.4, 0.18, 0.22, red, 0, 3.05, 0));
      torii.position.set(0, 0, -4);
      g.add(torii);
      this.col.push({ minX: -1.7, maxX: -1.3, minZ: -4.2, maxZ: -3.8 });
      this.col.push({ minX: 1.3, maxX: 1.7, minZ: -4.2, maxZ: -3.8 });
      this.spots.push({ id: 'torii', name: '鸟居', pos: new T.Vector3(0, 0, -4), yaw: Math.PI });

      // 樱花树
      const treePos = [
        [-3.6, 6], [3.6, 6], [-3.6, -2], [3.6, -2], [-3.8, -10], [3.8, -10],
        [-4.2, -18], [4.2, -18], [-9, -12], [9, -12], [-9, 12], [9, 12], [0, -30], [-2.8, -27]
      ];
      treePos.forEach((p) => {
        const t = this.cherry();
        t.position.set(p[0], 0, p[1]);
        g.add(t);
        this.col.push({ minX: p[0] - 0.35, maxX: p[0] + 0.35, minZ: p[1] - 0.35, maxZ: p[1] + 0.35 });
      });

      // 石灯笼
      [[-3.2, 0], [3.2, 0], [-3.2, -13], [3.2, -13], [-3.2, 12], [3.2, 12]].forEach((p) => {
        const l = this.lantern();
        l.position.set(p[0], 0, p[1]);
        g.add(l);
      });

      // 池塘 + 太鼓桥
      const pond = new T.Mesh(new T.CircleGeometry(5.2, 32), mat(0x2b4f63));
      pond.rotation.x = -Math.PI / 2;
      pond.position.set(12, 0.04, 26);
      g.add(pond);
      const rim = new T.Mesh(new T.RingGeometry(5.0, 5.6, 32), mat(0x6e6759));
      rim.rotation.x = -Math.PI / 2;
      rim.position.set(12, 0.05, 26);
      g.add(rim);
      const bridge = box(1.6, 0.18, 6.4, 0x8a5a3c, 12, 0.5, 26);
      g.add(bridge);
      this.spots.push({ id: 'pond', name: '池塘', pos: new T.Vector3(8.6, 0, 26), yaw: -Math.PI / 2 });

      // 围墙
      [-24, 24].forEach((x) => {
        const wall = box(0.3, 1.4, 46, 0x6c6455, x, 0.7, 0);
        g.add(wall);
        this.col.push({ minX: x - 0.2, maxX: x + 0.2, minZ: -23, maxZ: 23 });
      });
      [-26, 26].forEach((z) => {
        const wall = box(48, 1.4, 0.3, 0x6c6455, 0, 0.7, z);
        g.add(wall);
        this.col.push({ minX: -24, maxX: 24, minZ: z - 0.2, maxZ: z + 0.2 });
      });

      // 庭院石径
      for (let i = 0; i < 6; i++) {
        const s = box(0.9, 0.04, 0.7, 0x9a9384, -3 + i * 1.2, 0.04, 16 + (i % 2) * 0.4);
        g.add(s);
      }
      this.spots.push({ id: 'town', name: '小镇入口', pos: new T.Vector3(0, 0, 8), yaw: Math.PI });
    },

    house(wallColor, roofColor, flip) {
      const h = new T.Group();
      h.add(box(3.4, 2.4, 3.0, wallColor, 0, 1.2, 0));
      // 屋顶：两块斜板
      const r1 = box(2.0, 0.16, 3.4, roofColor, -0.8, 2.75, 0);
      r1.rotation.z = 0.42;
      const r2 = box(2.0, 0.16, 3.4, roofColor, 0.8, 2.75, 0);
      r2.rotation.z = -0.42;
      h.add(r1, r2);
      // 门与窗
      const door = box(0.9, 1.7, 0.1, 0x4a3526, 0, 0.85, 1.52 * (flip > 0 ? 1 : -1));
      h.add(door);
      const win = box(0.9, 0.7, 0.08, 0xffe0a8, -1.0, 1.55, 1.51 * (flip > 0 ? 1 : -1));
      win.material = new T.MeshBasicMaterial({ color: 0xffdca8 });
      h.add(win);
      // 檐下灯笼
      h.add(ball(0.14, 0xffcf8a, 1.1, 2.15, 1.5));
      return h;
    },

    cherry() {
      const t = new T.Group();
      t.add(cyl(0.12, 0.2, 2.4, 0x5b4436, 0, 1.2, 0, 8));
      t.add(ball(1.15, 0xf3b7cd, 0, 2.85, 0, true));
      t.add(ball(0.8, 0xf7cade, 0.75, 2.55, 0.25, true));
      t.add(ball(0.75, 0xeeb0c8, -0.7, 2.6, -0.2, true));
      t.add(ball(0.55, 0xffe0ea, 0.15, 3.3, 0.2, true));
      return t;
    },

    lantern() {
      const l = new T.Group();
      l.add(box(0.5, 0.18, 0.5, 0x8b8578, 0, 0.09, 0));
      l.add(cyl(0.1, 0.12, 0.8, 0x9a9488, 0, 0.5, 0, 6));
      l.add(box(0.46, 0.42, 0.46, 0xbfb9a8, 0, 1.05, 0));
      const glow = box(0.3, 0.24, 0.3, 0xffe6b0, 0, 1.05, 0);
      glow.material = new T.MeshBasicMaterial({ color: 0xffe0a0 });
      l.add(glow);
      l.add(box(0.62, 0.12, 0.62, 0x6f695d, 0, 1.32, 0));
      return l;
    },

    buildZones() {
      const g = this.town;

      // ---- 长街商铺 ----
      const shopCols = [0x8d6f52, 0x7a6a58, 0x9a8266];
      for (let i = 0; i < 6; i++) {
        const side = i % 2 ? 1 : -1;
        const z = -8 - i * 5;
        const x = side * 6.4;
        g.add(box(3.4, 2.6, 4.4, shopCols[i % 3], x, 1.3, z));
        g.add(box(3.9, 0.18, 4.9, 0x3a3a42, x, 2.72, z));
        g.add(box(2.4, 0.9, 0.08, 0xffdca6, x, 1.55, z + (side > 0 ? -2.23 : 2.23)));
        g.add(box(1.0, 1.9, 0.1, 0x4a3526, x + 1.0, 0.95, z + (side > 0 ? -2.23 : 2.23)));
        g.add(box(2.0, 0.5, 0.5, 0x6b5a48, x, 2.95, z));
        this.col.push({ minX: x - 1.9, maxX: x + 1.9, minZ: z - 2.4, maxZ: z + 2.4 });
      }

      // ---- 车站与电车 ----
      const sx = 28, sz = -6;
      g.add(box(12, 0.35, 18, 0x8f8b82, sx, 0.18, sz));
      g.add(box(0.2, 2.6, 18, 0x555a60, sx - 6, 1.4, sz));
      g.add(box(2.6, 0.15, 18, 0x3c3f44, sx - 4.6, 2.75, sz));
      g.add(box(2.2, 2.4, 16, 0xd7dde0, sx + 1.2, 1.35, sz));
      g.add(box(2.2, 1.4, 0.08, 0x2a3038, sx + 1.2, 1.55, sz + 8.02));
      for (let i = -7; i <= 7; i += 2) {
        g.add(box(2.24, 0.8, 1.0, 0x2d3a4a, sx + 1.2, 1.7, sz + i));
      }
      g.add(box(0.3, 0.2, 18, 0x4a4e52, sx + 0.05, 0.12, sz));
      this.col.push({ minX: sx - 1.0, maxX: sx + 2.4, minZ: sz - 8.2, maxZ: sz + 8.2 });

      // ---- 校园 ----
      const cx = -32, cz = -22;
      g.add(box(18, 0.3, 24, 0x9a9488, cx, 0.15, cz));
      g.add(box(16, 7.2, 10, 0xd9d3c6, cx, 3.6, cz - 12));
      g.add(box(16.6, 0.3, 10.6, 0x555a62, cx, 7.3, cz - 12));
      for (let i = -6; i <= 6; i += 3) {
        g.add(box(1.0, 1.4, 0.1, 0x33404e, cx + i, 2.2, cz - 6.94));
        g.add(box(1.0, 1.4, 0.1, 0x33404e, cx + i, 2.2, cz - 17.06));
      }
      g.add(box(5.2, 0.15, 12, 0x2f6b3a, cx + 9, 0.24, cz + 6));
      g.add(box(4.6, 0.12, 11.4, 0x4a8f52, cx + 9, 0.31, cz + 6));
      this.col.push({ minX: cx - 8.2, maxX: cx + 8.2, minZ: cz - 17.2, maxZ: cz - 6.8 });

      // ---- 操场看台 ----
      g.add(box(20, 0.6, 3, 0xb9b3a6, cx, 0.3, cz + 14));
      for (let r = 0; r < 3; r++) g.add(box(20, 0.4, 1.0, 0xb0aa9e, cx, 0.7 + r * 0.4, cz + 14 + r * 0.8));

      // ---- 教室（剖开的实景） ----
      const rx = cx, rz = cz + 22;
      g.add(box(9, 0.2, 7, 0xb08a60, rx, 0.1, rz));
      g.add(box(9, 3.2, 0.2, 0xd8d2c4, rx, 1.6, rz - 3.5));
      g.add(box(0.2, 3.2, 7, 0xd8d2c4, rx - 4.5, 1.6, rz));
      g.add(box(0.2, 3.2, 7, 0xd8d2c4, rx + 4.5, 1.6, rz));
      g.add(box(4.2, 1.5, 0.08, 0x243024, rx, 1.9, rz - 3.38));
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 2; j++) {
          const dx = rx - 2.6 + i * 2.6, dz = rz - 1.2 + j * 2.2;
          g.add(box(1.2, 0.08, 0.6, 0x8a6440, dx, 0.62, dz));
          g.add(box(1.2, 0.5, 0.06, 0x8a6440, dx, 0.9, dz - 0.28));
          g.add(cyl(0.03, 0.03, 0.6, 0x5c4630, dx - 0.5, 0.31, dz, 6));
          g.add(cyl(0.03, 0.03, 0.6, 0x5c4630, dx + 0.5, 0.31, dz, 6));
        }
      }
      this.col.push({ minX: rx - 4.6, maxX: rx + 4.6, minZ: rz - 3.6, maxZ: rz - 3.3 });
      this.col.push({ minX: rx - 4.6, maxX: rx - 4.3, minZ: rz - 3.6, maxZ: rz + 3.6 });
      this.col.push({ minX: rx + 4.3, maxX: rx + 4.6, minZ: rz - 3.6, maxZ: rz + 3.6 });

      // ---- 海上游轮 ----
      const bx = 0, bz = -62;
      g.add(box(6, 0.1, 60, 0x123048, bx, 0.02, bz));
      g.add(box(18, 1.6, 34, 0xdfe6ea, bx, 0.9, bz));
      g.add(box(16, 0.4, 32, 0xcfd6da, bx, 1.9, bz));
      g.add(box(10, 3.0, 14, 0xeef2f4, bx, 3.4, bz - 6));
      g.add(box(10.4, 0.35, 14.4, 0x9fb0b8, bx, 5.0, bz - 6));
      for (let i = -8; i <= 8; i++) {
        g.add(box(0.12, 0.9, 2.6, 0xffffff, bx + i * 1.0, 2.35, bz + 15.4));
      }
      for (let i = 0; i < 5; i++) {
        g.add(box(2.6, 1.0, 0.12, 0x8fb4c8, bx - 4 + i * 2.2, 3.0, bz - 12.9));
      }
      g.add(box(2, 0.6, 2, 0xffffff, bx, 0.5, bz + 14));
      this.col.push({ minX: bx - 9, maxX: bx + 9, minZ: bz - 17.2, maxZ: bz - 17.0 });

      // ---- 鸟居参道 ----
      for (let i = 0; i < 8; i++) {
        g.add(box(0.18, 1.6, 0.18, 0x8a4a3a, -1.9, 0.8, -4 - i * 1.8));
        g.add(box(0.18, 1.6, 0.18, 0x8a4a3a, 1.9, 0.8, -4 - i * 1.8));
        g.add(box(4.2, 0.12, 0.12, 0x8a4a3a, 0, 1.6, -4 - i * 1.8));
      }
    },

    /* 3DAssets.dev 的 CC0 成组场景（学校街区 / 城下町 / 铁道站台） */
    loadCC0Scenes() {
      if (!global.THREE || !T.GLTFLoader) return;
      const loader = new T.GLTFLoader();
      const list = [
        ['school_campus.glb', -32, -22, 34, 0],
        ['castle_town.glb', 60, 0, 58, 0],
        ['rail_station.glb', 30, -8, 45, 0]
      ];
      list.forEach(([file, x, z, span, ry]) => {
        loader.load('models/cc0/' + file, (gltf) => {
          const o = gltf.scene;
          o.name = 'cc0_' + file.replace('.glb', '');
          o.rotation.y = ry || 0;
          o.updateMatrixWorld(true);
          const b = new T.Box3().setFromObject(o);
          const size = new T.Vector3(); b.getSize(size);
          const k = span / Math.max(1, Math.max(size.x, size.z));
          o.scale.setScalar(k);
          o.updateMatrixWorld(true);
          b.setFromObject(o); b.getSize(size);
          o.position.x += x - (b.min.x + b.max.x) / 2;
          o.position.z += z - (b.min.z + b.max.z) / 2;
          o.position.y += 0.012 - b.min.y;
          o.traverse((n) => {
            if (!n.isMesh) return;
            n.castShadow = true;
            n.receiveShadow = true;
            const mats = Array.isArray(n.material) ? n.material : [n.material];
            mats.forEach((m) => { if (m) { m.side = T.FrontSide; m.needsUpdate = true; } });
          });
          this.town.add(o);
        }, undefined, (e) => console.warn('CC0 scene failed', file, e));
      });
    },

    buildRoom() {
      const g = this.room;
      const floor = new T.Mesh(new T.PlaneGeometry(9, 9), mat(0x6b4b34));
      floor.rotation.x = -Math.PI / 2;
      floor.name = '室内地板';
      floor.receiveShadow = true;
      g.add(floor);
      this.groundMeshes.push(floor);

      const wallColor = 0xd9cfc0;
      // 后墙 / 左墙 / 右墙
      g.add(box(9, 3.2, 0.16, wallColor, 0, 1.6, 4.5));
      g.add(box(0.16, 3.2, 9, wallColor, -4.5, 1.6, 0));
      g.add(box(0.16, 3.2, 9, wallColor, 4.5, 1.6, 0));
      // 前墙留 1.6m 门洞
      g.add(box(3.7, 3.2, 0.16, wallColor, -2.65, 1.6, -4.5));
      g.add(box(3.7, 3.2, 0.16, wallColor, 2.65, 1.6, -4.5));
      g.add(box(1.6, 0.9, 0.16, wallColor, 0, 2.75, -4.5));
      this.col.push({ minX: -4.6, maxX: 4.6, minZ: 4.3, maxZ: 4.7 });
      this.col.push({ minX: -4.7, maxX: -4.3, minZ: -4.6, maxZ: 4.6 });
      this.col.push({ minX: 4.3, maxX: 4.7, minZ: -4.6, maxZ: 4.6 });
      this.col.push({ minX: -4.6, maxX: -0.8, minZ: -4.7, maxZ: -4.3 });
      this.col.push({ minX: 0.8, maxX: 4.6, minZ: -4.7, maxZ: -4.3 });

      const ceil = box(9, 0.12, 9, 0xbdb4a4, 0, 3.22, 0);
      g.add(ceil);

      // 地毯
      const rug = new T.Mesh(new T.PlaneGeometry(5, 3.6), mat(0x4b3d5a));
      rug.rotation.x = -Math.PI / 2;
      rug.position.set(0, 0.02, 0.4);
      g.add(rug);

      // 沙发（可坐）
      const sofa = new T.Group();
      sofa.name = 'sofa_fallback';
      sofa.add(box(2.6, 0.42, 1.0, 0x5d4a63, 0, 0.28, 0));
      sofa.add(box(2.6, 0.75, 0.28, 0x4c3b52, 0, 0.65, -0.38));
      sofa.add(box(0.26, 0.56, 1.0, 0x4c3b52, -1.2, 0.5, 0));
      sofa.add(box(0.26, 0.56, 1.0, 0x4c3b52, 1.2, 0.5, 0));
      sofa.position.set(0, 0, -1.9);
      g.add(sofa);
      this.col.push({ minX: -1.35, maxX: 1.35, minZ: -2.45, maxZ: -1.35 });
      this.seats.push({ id: 'sofa', name: '沙发', pos: new T.Vector3(0, 0, -1.75), yaw: 0, clip: 'sit' });

      // 茶几
      g.add(box(1.5, 0.08, 0.8, 0x7a5a3e, 0, 0.44, -0.55));
      [[-0.62, -0.82], [0.62, -0.82], [-0.62, -0.28], [0.62, -0.28]].forEach((p) => {
        g.add(cyl(0.04, 0.04, 0.42, 0x5c442f, p[0], 0.21, p[1] + 0.27, 6));
      });
      this.col.push({ minX: -0.8, maxX: 0.8, minZ: -0.98, maxZ: -0.12 });

      // 床
      const bed = new T.Group();
      bed.add(box(2.0, 0.36, 2.8, 0x8b8071, 0, 0.2, 0));
      bed.add(box(2.0, 0.2, 2.8, 0xd9d2c4, 0, 0.46, 0));
      bed.add(box(1.7, 0.16, 0.5, 0xf2ece0, 0, 0.58, -1.1));
      bed.position.set(3.0, 0, 1.6);
      g.add(bed);
      this.col.push({ minX: 2.0, maxX: 4.0, minZ: 0.2, maxZ: 3.0 });
      // 床只保留为家具：官方 69 条动画里没有任何“平躺”动作（v1.28 这里引用的 sit_lean_back 根本不存在，
      // 所以点床上的“躺下”永远播不出来）。按要求直接移除躺下交互，“起身”仍由 sit()/stand() 负责沙发和椅子。

      // 椅子 + 桌
      const chair = new T.Group();
      chair.name = 'chair_fallback';
      chair.add(box(0.6, 0.08, 0.6, 0x6a4f38, 0, 0.44, 0));
      chair.add(box(0.6, 0.6, 0.08, 0x6a4f38, 0, 0.74, -0.26));
      [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]].forEach((p) => {
        chair.add(cyl(0.035, 0.035, 0.44, 0x513a29, p[0], 0.22, p[1], 6));
      });
      chair.position.set(-3.1, 0, 1.4);
      g.add(chair);
      this.seats.push({ id: 'chair', name: '椅子', pos: new T.Vector3(-3.1, 0, 1.4), yaw: Math.PI / 2, clip: 'sit' });

      g.add(box(1.3, 0.08, 0.9, 0x6a4f38, -2.9, 0.74, 2.2));
      g.add(cyl(0.06, 0.06, 0.74, 0x4f3a29, -3.4, 0.37, 2.5, 6));
      g.add(cyl(0.06, 0.06, 0.74, 0x4f3a29, -2.4, 0.37, 2.5, 6));
      this.col.push({ minX: -3.5, maxX: -2.3, minZ: 1.9, maxZ: 2.6 });

      // 窗（发光面）
      const win = new T.Mesh(new T.PlaneGeometry(2.2, 1.2), new T.MeshBasicMaterial({ color: 0xbfd8ee }));
      win.position.set(0, 1.7, 4.42);
      win.rotation.y = Math.PI;
      g.add(win);

      // 室内灯
      const lamp = new T.PointLight(0xffc890, 0.9, 9, 2);
      lamp.position.set(0, 2.6, 0.6);
      g.add(lamp);
      this.roomLamp = lamp;
      g.add(ball(0.2, 0xffdca6, 0, 2.55, 0.6));

      // 挂画
      g.add(box(1.2, 0.8, 0.05, 0x3f4a3a, 2.6, 1.9, -4.4));
      this.buildRoomExtra();
    },

    /* 从原版 pak 导出的官方客厅家具（sofa/tv/ps5/armchair…），异步装入并隐藏程序化替身 */
    loadOfficialProps() {
      if (!global.THREE || !T.GLTFLoader) return;
      const g = this.room;
      const BASE = 'models/official_props/';
      const loader = new T.GLTFLoader();
      const put = (file, name, x, y, z, ry, s, fallback) => {
        loader.load(BASE + file, (gltf) => {
          const o = gltf.scene;
          o.name = 'official_' + name;
          o.position.set(x, y, z);
          o.rotation.y = ry || 0;
          if (s) o.scale.setScalar(s);
          o.traverse((n) => {
            if (n.isMesh) {
              n.castShadow = true;
              n.receiveShadow = true;
              if (n.material) {
                n.material.side = T.FrontSide;
                if (n.material.map) n.material.map.anisotropy = 4;
              }
            }
          });
          g.add(o);
          if (this.roomScene) { try { this.setRoomScene(this.roomScene); } catch (e) {} }
          if (fallback) {
            const f = g.getObjectByName(fallback);
            if (f) f.visible = false;
          }
        }, undefined, (e) => console.warn('prop fail', file, e));
      };
      // 沙发正对镜头，保留原座位点
      put('sofa.glb', 'sofa', 0, 0, -1.9, 0, 1, 'sofa_fallback');
      put('cushions.glb', 'cushions', 0, 0.42, -1.95, 0, 1, null);
      put('rug.glb', 'rug', 0, 0.012, -0.45, 0, 1.45, null);
      put('coffee_table.glb', 'table', 0, 0.012, -0.35, 0, 1.15, null);
      put('armchair.glb', 'armchair', -2.0, 0, -0.2, 0.55, 1, 'chair_fallback');
      put('side_table.glb', 'side', 2.4, 0, -1.75, 0, 0.9, null);
      put('lamp.glb', 'lamp', 2.45, 0.42, -1.8, 0, 0.9, null);
      put('plant.glb', 'plant', 3.85, 0, -3.7, 0, 1, null);
      // 电视墙：左侧整面
      put('tv_cabinet.glb', 'tvcab', -4.24, 0, 1.35, Math.PI / 2, 1, null);
      put('tv.glb', 'tv', -4.16, 0.5, 1.35, Math.PI / 2, 1, null);
      put('ps5.glb', 'ps5', -4.05, 0.5, 2.4, Math.PI / 2, 1, null);
      // 挂画
      put('picture1.glb', 'pic1', -2.8, 1.75, -4.47, 0, 1, null);
      put('picture2.glb', 'pic2', 2.6, 1.75, -4.47, 0, 1, null);
    },

    buildRoomExtra() {
      const g = this.room;

      // ---- 房门（靠近自动推开） ----
      const door = new T.Group();
      door.position.set(0, 0, -4.42);
      const panel = box(1.52, 2.3, 0.07, 0x6b4a30, 0.78, 1.15, 0);
      panel.name = '房门';
      door.add(panel);
      door.add(ball(0.035, 0xd8c08a, 1.42, 1.05, 0.06));
      g.add(door);
      this.door = { group: door, open: 0 };

      // ---- 浴室隔间 ----
      g.add(box(0.08, 2.6, 2.7, 0xcfd8dc, 2.55, 1.3, -3.0));
      g.add(box(1.9, 0.08, 0.8, 0xb9c4c8, 3.45, 0.06, -3.0));
      g.add(cyl(0.32, 0.28, 0.08, 0xf2f5f6, 3.45, 0.9, -3.0, 16));
      g.add(cyl(0.05, 0.05, 0.85, 0x9aa4a8, 3.45, 0.5, -3.0, 8));
      g.add(box(0.5, 0.2, 0.4, 0xf2f5f6, 3.45, 0.82, -3.4));
      g.add(cyl(0.18, 0.2, 0.35, 0xf4f7f8, 3.45, 0.55, -2.3, 12));
      g.add(cyl(0.03, 0.03, 1.9, 0x9aa4a8, 3.45, 1.6, -3.85, 8));
      g.add(ball(0.09, 0xcfd6da, 3.45, 2.55, -3.85));
      // 浴帘
      const curtain = new T.Mesh(new T.PlaneGeometry(1.1, 1.9), mat(0xdfe8ea, { transparent: true, opacity: 0.36, side: T.DoubleSide }));
      curtain.position.set(2.95, 1.6, -3.9);
      curtain.rotation.y = Math.PI / 2;
      g.add(curtain);
      this.col.push({ minX: 2.5, maxX: 2.62, minZ: -4.3, maxZ: -1.7 });

      // ---- 全身镜（实时镜像） ----
      const rt = new T.WebGLRenderTarget(256, 512);
      rt.texture.minFilter = T.LinearFilter;
      rt.texture.magFilter = T.LinearFilter;
      const mirror = new T.Mesh(new T.PlaneGeometry(1.15, 2.2),
        new T.MeshBasicMaterial({ map: rt.texture }));
      mirror.position.set(-4.38, 1.22, 0.6);
      mirror.rotation.y = Math.PI / 2;
      g.add(mirror);
      const frame = box(1.32, 2.36, 0.05, 0x3b3027, -4.40, 1.22, 0.6);
      g.add(frame);
      this.mirror = { mesh: mirror, rt: rt, cam: new T.PerspectiveCamera(38, 0.5, 0.05, 24), tick: 0 };
      this.useSpots = this.useSpots || [];
      this.useSpots.push({ id: 'mirror', name: '照镜子', pos: new T.Vector3(-3.6, 0, 0.6), radius: 1.5 });
      this.useSpots.push({ id: 'laptop', name: '用电脑', pos: new T.Vector3(-2.6, 0, 2.0), radius: 1.4 });

      // ---- 书桌上的笔记本电脑 ----
      const lap = new T.Group();
      lap.position.set(-2.9, 0.78, 2.2);
      lap.add(box(0.46, 0.02, 0.3, 0x2a2d33, 0, 0.01, 0));
      const lid = box(0.44, 0.29, 0.015, 0x33373d, 0, 0.16, -0.14);
      lid.rotation.x = -0.18;
      lap.add(lid);
      const screen = new T.Mesh(new T.PlaneGeometry(0.39, 0.235), new T.MeshBasicMaterial({ color: 0x9fc8ff }));
      screen.position.set(0, 0.16, -0.13);
      screen.rotation.x = -0.18;
      lap.add(screen);
      g.add(lap);
      this.laptop = lap;

      // ---- 床头手机 ----
      const phone = box(0.075, 0.012, 0.15, 0x1b1e24, 2.2, 0.66, 1.0);
      phone.rotation.y = 0.4;
      g.add(phone);
      this.phoneProp = phone;
    },

    buildHud() {
      const stage = document.getElementById('stage');
      if (!stage) return;
      const hud = document.createElement('div');
      hud.id = 'worldHud';
      hud.className = 'world-hud';
      hud.innerHTML = [
        '<div class="joy" id="joy"><i class="joy-ring"></i><i class="joy-knob" id="joyKnob"></i></div>',
        '<div class="world-btns">',
        '  <button class="wbtn" id="wInteract" data-w="interact">坐下</button>',
        '  <button class="wbtn" id="wTime" data-w="time">白天</button>',
        '  <button class="wbtn" id="wCenter" data-w="center">回中</button>',
        '</div>'
      ].join('');
      stage.appendChild(hud);
      this.hud = hud;

      hud.addEventListener('click', (e) => {
        const b = e.target.closest('[data-w]');
        if (!b) return;
        const k = b.dataset.w;
        if (k === 'interact') this.interact();
        else if (k === 'time') this.cycleTime();
        else if (k === 'center') this.av.resetCamera(), this.centered = true;
      });

      const joy = hud.querySelector('#joy');
      const knob = hud.querySelector('#joyKnob');
      const start = (e) => {
        e.preventDefault();
        joy.setPointerCapture && joy.setPointerCapture(e.pointerId);
        this.joy.active = true;
        this.moveJoy(e, joy, knob);
      };
      const move = (e) => { if (this.joy.active) this.moveJoy(e, joy, knob); };
      const end = () => {
        this.joy.active = false;
        this.joy.x = 0; this.joy.y = 0;
        if (knob) knob.style.transform = 'translate(-50%,-50%)';
      };
      joy.addEventListener('pointerdown', start);
      joy.addEventListener('pointermove', move);
      joy.addEventListener('pointerup', end);
      joy.addEventListener('pointercancel', end);
      joy.addEventListener('pointerleave', end);

      // 直接点家具也能交互：沙发/床/椅子坐下，电视柜打开电脑
      const cv = document.getElementById('view');
      if (cv && !cv.dataset.tapBound) {
        cv.dataset.tapBound = '1';
        let sx = 0, sy = 0, moved = 0;
        cv.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; moved = 0; });
        cv.addEventListener('pointermove', (e) => { moved = Math.max(moved, Math.hypot(e.clientX - sx, e.clientY - sy)); });
        cv.addEventListener('pointerup', (e) => {
          if (moved > 10 || this.mode !== 'room' || this.seated) return;
          const r = cv.getBoundingClientRect();
          const p = new T.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
          const ray = new T.Raycaster();
          ray.setFromCamera(p, this.av.camera);
          const hits = ray.intersectObjects(this.room.children, true);
          if (!hits.length) return;
          let o = hits[0].object, name = '';
          while (o && o !== this.room) { name += ' ' + (o.name || ''); o = o.parent; }
          name = name.toLowerCase();
          let id = '';
          if (name.indexOf('sofa') >= 0) id = 'sofa';
          else if (name.indexOf('chair') >= 0 || name.indexOf('armchair') >= 0) id = 'chair';
          if (id) {
            const seat = this.seats.find((s) => s.id === id);
            if (seat) { this.sit(seat); return; }
          }
          if (name.indexOf('tv') >= 0 && window.LingDevices) { window.LingDevices.openPC(); }
        });
      }
    },

    moveJoy(e, joy, knob) {
      const r = joy.getBoundingClientRect();
      let dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
      let dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
      const len = Math.hypot(dx, dy);
      if (len > 1) { dx /= len; dy /= len; }
      this.joy.x = dx;
      this.joy.y = dy;
      if (knob) knob.style.transform = 'translate(calc(-50% + ' + dx * 26 + 'px), calc(-50% + ' + dy * 26 + 'px))';
    },

    bindInput() {
      const keymap = { KeyW: 1, KeyS: 1, KeyA: 1, KeyD: 1, ArrowUp: 1, ArrowDown: 1, ArrowLeft: 1, ArrowRight: 1, ShiftLeft: 1, Space: 1 };
      global.addEventListener('keydown', (e) => {
        const tag = (e.target && e.target.tagName || '').toLowerCase();
        if (tag === 'input' || tag === 'textarea') return;
        if (!keymap[e.code]) return;
        this.keys[e.code] = true;
        if (e.code === 'Space') { e.preventDefault(); this.jump(); }
      });
      global.addEventListener('keyup', (e) => { this.keys[e.code] = false; });

      const canvas = this.av && this.av.canvas;
      if (!canvas) return;
      let down = null;
      canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
      canvas.addEventListener('pointerup', (e) => {
        if (!down) return;
        const dx = e.clientX - down.x, dy = e.clientY - down.y;
        const dt = performance.now() - down.t;
        down = null;
        if (dt > 320 || Math.hypot(dx, dy) > 8) return;
        if (this.mode !== 'town' && this.mode !== 'room') return;
        this.tapMove(e.clientX, e.clientY);
      });
    },

    tapMove(cx, cy) {
      const r = this.av.canvas.getBoundingClientRect();
      const ndc = new T.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
      const ray = new T.Raycaster();
      ray.setFromCamera(ndc, this.av.camera);
      const hits = ray.intersectObjects(this.groundMeshes.filter((m) => m.parent && this.isVisible(m)), false);
      if (!hits.length) return;
      const p = hits[0].point;
      this.moveTarget = new T.Vector3(p.x, 0, p.z);
    },

    isVisible(o) {
      let p = o;
      while (p) { if (!p.visible) return false; p = p.parent; }
      return true;
    },

    /* ---------------- 模式与传送 ---------------- */
    enter(mode) {
      this.mode = mode;
      if (mode === 'room' && !this.propsLoaded) {
        this.propsLoaded = true;
        this.loadOfficialProps();
      }
      const av = this.av;
      this.stand();
      this.town.visible = mode === 'town';
      this.room.visible = mode === 'room';
      const stage = document.getElementById('stage');
      if (stage) stage.classList.add('world');
      const hud = document.getElementById('worldHud');
      if (hud) hud.classList.add('on');
      document.querySelectorAll('.bg-layer,.bg-room,.floor-glow,.ring').forEach((el) => { if (el) el.style.opacity = '0'; });
      if (this.av.showFloor) { /* 展示圆环保留在展示模式 */ }

      av.mode = 'follow';
      av.theta = 0;
      av.phi = 1.28;
      av.radius = 4.2;
      av.pan.set(0, 0, 0);
      if (mode === 'town') {
        this.pos.set(0, 0, 7);
        this.yaw = Math.PI;
        this.sky(0x7fb0e0, 0x9fc4e0, 30, 85);
        av.setScene('default');
        av.clampBox = null;
      } else {
        this.pos.set(0, 0, 2.6);
        this.yaw = Math.PI;
        this.sky(0x1c1622, 0x241a24, 10, 18);
        this.roomScene = global.__currentScene || this.roomScene || 'default';
        av.setScene(this.roomScene);
        if (this.propsLoaded) { try { this.setRoomScene(this.roomScene); } catch (e) {} }
        // 房间 9×9，相机锁在墙体以内，不会穿墙看见屋顶。
        av.clampBox = { minX: -4.32, maxX: 4.32, minZ: -4.32, maxZ: 4.32, maxY: 3.12 };
      }
      this.applyPos();
      this.buildTeleports();
      this.setTime(this.time || 'day');
      this.updateHint();
    },

    exit() {
      this.stand();
      this.mode = 'orbit';
      const av = this.av;
      av.mode = 'orbit';
      av.target.set(0, 0.58, 0);
      av.radius = 4.1;
      av.phi = 1.38;
      av.groupOffset.set(0, 0, 0);
      av.groupYaw = 0;
      av.clampBox = null;
      this.scene.background = null;
      this.scene.fog = null;
      const stage = document.getElementById('stage');
      if (stage) stage.classList.remove('world');
      const hud = document.getElementById('worldHud');
      if (hud) hud.classList.remove('on');
      document.querySelectorAll('.bg-layer,.bg-room,.floor-glow').forEach((el) => { if (el) el.style.opacity = ''; });
      av.setScene('default');
    },

    sky(top, fog, near, far) {
      this.scene.background = new T.Color(top);
      this.scene.fog = new T.Fog(fog, near, far);
    },

    teleport(id) {
      if ((id === 'sofa' || id === 'chair') && this.mode !== 'room') {
        this.enter('room');
        const seat = this.seats.find((x) => x.id === id);
        if (seat) { this.pos.copy(seat.pos); this.yaw = seat.yaw; this.applyPos(); }
        return true;
      }
      let s = this.spots.find((x) => x.id === id);
      if (!s) {
        const seat = this.seats.find((x) => x.id === id);
        if (seat) s = seat;
      }
      if (!s) return false;
      this.pos.copy(s.pos);
      this.yaw = s.yaw;
      this.applyPos();
      this.moveTarget = null;
      return true;
    },

    buildTeleports() {
      this.spots = this.mode === 'room'
        ? [{ id: 'sofa', name: '沙发', pos: new T.Vector3(0, 0, -1.75), yaw: 0 },
           { id: 'chair', name: '椅子', pos: new T.Vector3(-3.1, 0, 1.4), yaw: Math.PI / 2 },
           { id: 'door', name: '门口', pos: new T.Vector3(0, 0, -3.4), yaw: 0 }]
        : [{ id: 'town', name: '小镇入口', pos: new T.Vector3(0, 0, 8), yaw: Math.PI },
           { id: 'torii', name: '鸟居', pos: new T.Vector3(0, 0, -1.6), yaw: Math.PI },
           { id: 'pond', name: '池塘', pos: new T.Vector3(8.6, 0, 26), yaw: -Math.PI / 2 },
           { id: 'market', name: '长街', pos: new T.Vector3(0, 0, -16), yaw: Math.PI },
           { id: 'station', name: '车站', pos: new T.Vector3(26, 0, 4), yaw: Math.PI },
           { id: 'school', name: '校园', pos: new T.Vector3(-32, 0, -14), yaw: Math.PI },
           { id: 'field', name: '操场', pos: new T.Vector3(-23, 0, 4), yaw: -Math.PI / 2 },
           { id: 'classroom', name: '教室', pos: new T.Vector3(-32, 0, 2.0), yaw: Math.PI },
           { id: 'castle', name: '城下町', pos: new T.Vector3(60, 0, 34), yaw: Math.PI },
           { id: 'cruise', name: '游轮', pos: new T.Vector3(0, 0, -50), yaw: Math.PI }];
    },

    /* ---------------- 移动 ---------------- */
    applyPos() {
      const av = this.av;
      if (!av) return;
      av.groupOffset.set(this.pos.x, 0, this.pos.z);
      av.groupYaw = this.yaw;
    },

    jump() {
      if (this.seated) return;
      if (this.jumping) return;
      this.jumping = { v: 3.1, y: 0 };
    },

    blocked(x, z) {
      const r = 0.34;
      const list = this.col || [];
      for (let i = 0; i < list.length; i++) {
        const c = list[i];
        if (x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ) return true;
      }
      return false;
    },

    update(dt) {
      if (this.mode !== 'town' && this.mode !== 'room') return;
      const av = this.av;
      if (!av || !av.ready) return;

      let ix = 0, iz = 0;
      if (this.keys.KeyW || this.keys.ArrowUp) iz -= 1;
      if (this.keys.KeyS || this.keys.ArrowDown) iz += 1;
      if (this.keys.KeyA || this.keys.ArrowLeft) ix -= 1;
      if (this.keys.KeyD || this.keys.ArrowRight) ix += 1;
      if (this.joy.active) { ix += this.joy.x; iz += this.joy.y; }

      // 相机朝向决定“前”
      const ct = av.theta;
      const fx = -Math.sin(ct), fz = -Math.cos(ct);
      const rx = Math.cos(ct), rz = -Math.sin(ct);
      let dx = fx * (-iz) + rx * ix;
      let dz = fz * (-iz) + rz * ix;
      let len = Math.hypot(dx, dz);

      if (this.moveTarget) {
        const mx = this.moveTarget.x - this.pos.x;
        const mz = this.moveTarget.z - this.pos.z;
        const md = Math.hypot(mx, mz);
        if (md < 0.28) { this.moveTarget = null; }
        else { dx = mx / md; dz = mz / md; len = 1; }
      }

      if (this.seated) {
        this.speed = 0;
        av.groupOffset.set(this.pos.x, 0, this.pos.z);
        av.groupYaw = this.yaw;
        if (len > 0.2) this.stand();
        else { this.updateCameraTarget(); return; }
      }

      const run = !!(this.keys.ShiftLeft);
      const target = len > 0.01 ? (run ? 3.6 : 1.55) : 0;
      this.speed += (target - this.speed) * Math.min(1, dt * 9);
      if (this.speed < 0.01) this.speed = 0;

      if (len > 0.01) {
        const nx = this.pos.x + dx * this.speed * dt;
        const nz = this.pos.z + dz * this.speed * dt;
        if (!this.blocked(nx, this.pos.z)) this.pos.x = nx;
        if (!this.blocked(this.pos.x, nz)) this.pos.z = nz;
        const want = Math.atan2(dx, dz);
        let d = want - this.yaw;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        this.yaw += d * Math.min(1, dt * 10);
        this.moveTarget = null;
      }
      this.applyPos();

      // 跳跃
      if (this.jumping) {
        const j = this.jumping;
        j.v -= 8.5 * dt;
        j.y += j.v * dt;
        if (j.y <= 0) { j.y = 0; this.jumping = null; }
        av.groupOffset.y = j.y;
      }

      this.updateGait(dt, len > 0.01 ? this.speed : 0);
      this.updateCameraTarget();
      this.updateNearby();
      this.updateDoor(dt);
      this.updateMirror();
    },

    updateCameraTarget() {
      const av = this.av;
      av.mode = 'follow';
      av.target.set(this.pos.x, 1.34 + (this.jumping ? this.jumping.y : 0), this.pos.z);
      if (this.centered) {
        av.theta = this.yaw + Math.PI;
        this.centered = false;
      }
    },

    updateGait(dt, speed) {
      // 官方 69 条剪辑里没有任何行走/跑步动作（只有待机、坐、跪、互动、表情）。
      // 之前自己写的程序化摆腿/摆臂步态会和官方待机/坐姿动画抢骨骼，手机上看起来就是走路怪、动作变形。
      // 按要求手机端不自创任何官方没有的动作：移动时只平移/转向角色位置，骨骼姿态保持官方待机动作。
      const av = this.av;
      if (!av) return;
      const jumpY = this.jumping ? this.jumping.y : 0;
      if (av.customActive && av.customOwnPlay) { av.groupOffset.y = jumpY; return; }
      const moving = speed > 0.25;
      // 坐着时一动就切回官方站立（stand 播的是官方基准姿态）
      if (moving && av.overlaySeat) { this.stand(true); }
      if (!this.jumping) av.groupOffset.y = 0;
    },

    updateNearby() {
      let best = null, bd = 3.4;
      let use = null, ud = 99;
      if (this.mode === 'room') {
        this.seats.forEach((s) => {
          const d = Math.hypot(s.pos.x - this.pos.x, s.pos.z - this.pos.z);
          if (d < bd) { bd = d; best = s; }
        });
        (this.useSpots || []).forEach((s) => {
          const d = Math.hypot(s.pos.x - this.pos.x, s.pos.z - this.pos.z);
          if (d < s.radius && d < ud) { ud = d; use = s; }
        });
      }
      this.nearby = best;
      this.nearUse = use;
      const btn = document.getElementById('wInteract');
      if (btn) {
        if (this.seated) { btn.textContent = '起身'; btn.classList.add('on'); }
        else if (use) { btn.textContent = use.name; btn.classList.add('on'); }
        else if (best) { btn.textContent = '坐下'; btn.classList.add('on'); }
        else { btn.textContent = '互动'; btn.classList.remove('on'); }
      }
    },

    interact() {
      if (this.seated) { this.stand(); return; }
      if (this.nearUse) { this.use(this.nearUse.id); return; }
      const s = this.nearby;
      if (!s) return;
      this.sit(s);
    },

    use(id) {
      if (id === 'laptop') {
        if (window.LingDevices) window.LingDevices.openPC();
        return;
      }
      if (id === 'mirror') {
        const av = this.av;
        av.theta = Math.PI;
        av.phi = 1.34;
        av.radius = 2.4;
        av.target.set(this.pos.x, 1.15, this.pos.z);
        return;
      }
    },

    updateDoor(dt) {
      if (!this.door) return;
      const near = Math.hypot(this.pos.x - 0, this.pos.z + 4.0) < 2.0;
      const want = near ? -1.12 : 0;
      this.door.open += (want - this.door.open) * Math.min(1, dt * 4);
      this.door.group.rotation.y = this.door.open;
    },

    updateMirror() {
      const m = this.mirror;
      if (!m || this.mode !== 'room') return;
      m.tick = (m.tick + 1) % 2;
      if (m.tick) return;
      const av = this.av;
      if (!av || !av.renderer) return;
      const cam = av.camera;
      const r = av.renderer, sc = av.scene;
      const px = -4.35;
      m.cam.fov = cam.fov;
      m.cam.aspect = 0.5;
      m.cam.near = cam.near;
      m.cam.far = cam.far;
      m.cam.position.set(px * 2 - cam.position.x, cam.position.y, cam.position.z);
      m.cam.up.set(0, 1, 0);
      m.cam.lookAt(px * 2 - av.target.x, av.target.y, av.target.z);
      m.cam.updateProjectionMatrix();
      m.mesh.visible = false;
      const prevTarget = r.getRenderTarget();
      r.setRenderTarget(m.rt);
      r.render(sc, m.cam);
      r.setRenderTarget(prevTarget);
      m.mesh.visible = true;
    },

    sit(seat) {
      this.seated = seat;
      this.pos.set(seat.pos.x, 0, seat.pos.z);
      this.yaw = seat.yaw;
      this.applyPos();
      this.speed = 0;
      const av = this.av;
      av.mode = 'follow';
      av.theta = seat.yaw + Math.PI;
      av.phi = 1.25;
      av.radius = 2.8;
      av.playAction(seat.clip || 'sit').then((ok) => {
        if (this.seated !== seat) return;
        if (ok) {
          av.overlaySeat = true;
          av.overlayHold = 1e9;
        } else {
          this.seated = null;
          av.overlayHold = 0;
        }
        this.updateNearby();
      });
      // 让坐姿立刻定格到末帧
      setTimeout(() => { if (this.seated && av.overlay) { av.overlayTime = 3.0; av.overlayHold = 1e9; } }, 420);
      this.updateNearby();
    },

    stand(quiet) {
      if (!this.seated) return;
      this.seated = null;
      const av = this.av;
      av.overlay = null;
      av.overlayHold = 0;
      av.overlayTime = 0;
      av.overlaySeat = false;
      if (!quiet) this.pos.z += 0.35;
      this.applyPos();
      av.groupOffset.y = 0;
      this.updateNearby();
    },

    cycleTime() {
      const order = ['day', 'sunset', 'night'];
      this.setTime(order[(order.indexOf(this.time) + 1) % 3]);
    },

    setTime(t) {
      this.time = t || 'day';
      const btn = document.getElementById('wTime');
      if (btn) btn.textContent = { day: '白天', sunset: '黄昏', night: '夜晚' }[this.time] || '白天';
      const room = this.mode === 'room';
      // 必须先把角色场景的基础灯光铺好，再按时间覆盖；
      // 之前顺序反了，setScene 会把夜晚的亮度整段冲掉，天色变了场景还亮着。
      this.av.setScene(room ? 'indoor' : 'default');
      const l = this.av.lights;
      const exp = this.av.renderer ? this.av.renderer.toneMappingExposure : 1;
      if (this.time === 'day') {
        this.sky(room ? 0x1c1622 : 0x7fb0e0, room ? 0x241a24 : 0x9fc4e0, room ? 10 : 30, room ? 18 : 85);
        l.hemi.intensity = room ? 0.42 : 0.6;
        l.hemi.color.set(0xcfe2ff);
        l.key.intensity = room ? 0.95 : 1.05;
        l.key.color.set(0xfff1dd);
        l.fill.intensity = 0.35;
        l.rim.intensity = 0.45;
        l.warm.intensity = room ? 0.25 : 0.15;
        if (this.av.renderer) this.av.renderer.toneMappingExposure = 1.0;
      } else if (this.time === 'sunset') {
        this.sky(0xe6a06c, 0xd08a64, 14, 55);
        l.hemi.intensity = room ? 0.34 : 0.46;
        l.hemi.color.set(0xffb98a);
        l.key.intensity = room ? 0.75 : 1.15;
        l.key.color.set(0xff9a52);
        l.fill.intensity = 0.28;
        l.rim.intensity = 0.7;
        l.warm.intensity = room ? 0.55 : 0.35;
        if (this.av.renderer) this.av.renderer.toneMappingExposure = 0.96;
      } else {
        this.sky(0x0a0e1c, 0x0e1526, 8, 40);
        l.hemi.intensity = room ? 0.16 : 0.2;
        l.hemi.color.set(0x6f86bd);
        l.key.intensity = room ? 0.18 : 0.28;
        l.key.color.set(0x9fb4e8);
        l.fill.intensity = 0.12;
        l.rim.intensity = 0.3;
        l.warm.intensity = room ? 0.8 : 0.12;
        if (this.av.renderer) this.av.renderer.toneMappingExposure = 0.82;
      }
      if (this.roomLamp) {
        this.roomLamp.intensity = this.time === 'day' ? 0.45 : (this.time === 'sunset' ? 0.95 : 1.5);
      }
    },

    teleportSpots() {
      this.buildTeleports();
      return this.spotsFor(this.mode);
    },

    spotsFor(mode) {
      return mode === 'room'
        ? [{ id: 'sofa', name: '沙发' }, { id: 'chair', name: '椅子' }, { id: 'door', name: '门口' }]
        : [{ id: 'town', name: '入口' }, { id: 'torii', name: '鸟居' }, { id: 'pond', name: '池塘' },
           { id: 'market', name: '长街' }, { id: 'station', name: '车站' }, { id: 'school', name: '校园' },
           { id: 'field', name: '操场' }, { id: 'classroom', name: '教室' }, { id: 'castle', name: '城下町' }, { id: 'cruise', name: '游轮' }];
    },

    updateHint() {
      const el = document.getElementById('stageHint');
      if (el) {
        el.textContent = this.mode === 'town' ? '摇杆 / WASD 走 · 拖视角 · 双指缩放' : '点地面走 · 拖视角转镜头 · 靠近沙发/椅子可坐';
        el.classList.remove('hide');
        setTimeout(() => el.classList.add('hide'), 4200);
      }
    }
  };


  /* 1.35：不同场景切换真实家具布局与灯光（默认房间 / 客厅 / 废弃楼房） */
  World.setRoomScene = function (id) {
    this.roomScene = id || 'default';
    if (!this.room) return;
    const room = this.room;
    const props = {};
    room.traverse((o) => {
      if (o && o.name && o.name.indexOf('official_') === 0) props[o.name.slice(9)] = o;
    });
    const put = (name, x, y, z, ry, sx, sy, sz, vis) => {
      const o = props[name]; if (!o) return;
      o.visible = vis !== false;
      o.position.set(x, y, z);
      o.rotation.set(0, ry || 0, 0);
      if (sx != null) o.scale.set(sx, sy == null ? sx : sy, sz == null ? sx : sz);
    };
    const layouts = {
      // 默认房间：温馨卧室布局（沙发靠左墙，电视移到左侧，书桌区留空）
      default: {
        sofa: [-2.45, 0, -1.55, 0.62, 0.92], cushions: [-2.48, 0.39, -1.6, 0.62, 0.92],
        rug: [1.0, 0.012, 0.35, 0.1, 1.15], table: [-2.1, 0.012, -0.45, 0.25, 0.82],
        armchair: [2.85, 0, 2.25, -2.35, 0.95], side: [-4.02, 0, 0.9, 1.3, 0.85],
        lamp: [-4.0, 0.4, 0.95, 0, 0.85], plant: [3.82, 0, -3.65, 0.5, 0.95],
        tvcab: [-4.24, 0, -2.2, Math.PI / 2, 1], tv: [-4.16, 0.5, -2.2, Math.PI / 2, 1],
        ps5: [-4.05, 0.5, -1.15, Math.PI / 2, 1],
        pic1: [2.6, 1.75, -4.47, 0, 1], pic2: [-2.8, 1.75, -4.47, 0, 1],
        bed: true, warm: [0x2b2133, 0x38283a, 16, 0xffc890, 0.95]
      },
      // 客厅：会客布局（沙发居中，扶手椅在右，电视墙左侧，茶几/地毯/植物换位）
      indoor: {
        sofa: [0, 0, -1.9, 0, 1], cushions: [0, 0.42, -1.95, 0, 1],
        rug: [0, 0.012, -0.45, 0, 1.45], table: [0, 0.012, -0.35, 0, 1.15],
        armchair: [2.25, 0, -0.35, -0.72, 1], side: [2.6, 0, -1.85, -0.4, 0.9],
        lamp: [2.62, 0.42, -1.9, 0, 0.9], plant: [-3.75, 0, -3.6, 0.2, 1],
        tvcab: [-4.24, 0, 1.35, Math.PI / 2, 1], tv: [-4.16, 0.5, 1.35, Math.PI / 2, 1],
        ps5: [-4.05, 0.5, 2.4, Math.PI / 2, 1],
        pic1: [-2.8, 1.75, -4.47, 0, 1], pic2: [2.6, 1.75, -4.47, 0, 1],
        bed: false, warm: [0x1c1622, 0x241a24, 10, 0xffc890, 0.9]
      },
      // 废弃楼房：家具搬空/倒伏，只剩破椅、翻倒茶几与枯植物，冷色破败灯光 + 碎木板
      ruin: {
        sofa: [0, 0, -1.9, 0, 1, 1, 1, false], cushions: [0, 0.42, -1.95, 0, 1, 1, 1, false],
        rug: [0, 0.012, -0.45, 0, 1.45, 1, 1, false], table: [1.25, 0.42, -0.55, 0.3, 0.95, 0.55, 0.95],
        armchair: [-1.65, 0.18, 0.25, 1.05, 0.95, 0.95, 1.15],
        side: [2.7, 0.25, -1.85, 0.8, 0.85, 0.85, 0.85], lamp: [2.6, 0.02, -1.9, 1.2, 0.75],
        plant: [-3.55, 0, -3.45, 1.4, 0.8, 1.05, 0.8],
        tvcab: [-4.24, 0, 1.35, Math.PI / 2, 1, 1, 1, false], tv: [-4.16, 0.5, 1.35, Math.PI / 2, 1, 1, 1, false],
        ps5: [-4.05, 0.5, 2.4, Math.PI / 2, 1, 1, 1, false],
        pic1: [-2.8, 1.52, -4.44, 0.28, 1], pic2: [2.6, 1.42, -4.46, -0.18, 1],
        bed: false, warm: [0x0c1118, 0x141a22, 6, 0x9db6cf, 0.32]
      }
    };
    const L = layouts[this.roomScene] || layouts.default;
    Object.keys(L).forEach((k) => {
      if (k === 'bed' || k === 'warm') return;
      const a = L[k];
      put(k, a[0], a[1], a[2], a[3], a[4] == null ? 1 : a[4],
        a[5] == null ? (a[4] == null ? 1 : a[4]) : a[5],
        a[6] == null ? (a[4] == null ? 1 : a[4]) : a[6], a[7] !== false);
    });
    // 程序化床：只有默认卧室显示
    room.traverse((o) => {
      if (o && o.isMesh && o.geometry && o.geometry.parameters && o.geometry.parameters.width === 2 && o.geometry.parameters.height === 0.36 && o.geometry.parameters.depth === 2.8) {
        o.visible = !!L.bed; if (o.parent && o.parent !== room && o.parent.children.length > 1) o.parent.visible = !!L.bed;
      }
    });
    // 破败碎片只属于废弃楼房
    if (!this._ruinDebris) {
      const d = new T.Group(); d.name = 'ruin_debris';
      const m1 = new T.MeshStandardMaterial({ color: 0x3d342b, roughness: 0.96 });
      const m2 = new T.MeshStandardMaterial({ color: 0x2b2a2c, roughness: 0.98 });
      const add = (w, h, dep, x, y, z, rz, mat) => {
        const mm = new T.Mesh(new T.BoxGeometry(w, h, dep), mat);
        mm.position.set(x, y, z); mm.rotation.z = rz || 0; mm.castShadow = true; mm.receiveShadow = true; d.add(mm);
      };
      add(1.7, 0.06, 0.18, -1.9, 0.07, 1.9, 0.22, m1); add(1.2, 0.05, 0.14, 1.6, 0.08, 2.1, -0.35, m1);
      add(0.9, 0.08, 0.22, 2.8, 0.12, 0.6, 0.7, m2); add(0.7, 0.06, 0.16, -2.8, 0.06, -0.8, -0.4, m1);
      add(0.5, 0.3, 0.4, 3.2, 0.15, -2.4, 0.5, m2); add(0.28, 0.5, 0.28, -3.1, 0.25, -2.6, 1.1, m2);
      d.visible = false; room.add(d); this._ruinDebris = d;
    }
    if (this._ruinDebris) this._ruinDebris.visible = this.roomScene === 'ruin';
    // 灯光 / 天空随场景切换
    const w = L.warm;
    if (this.sky) { try { this.sky(w[0], w[1], w[2], this.roomScene === 'ruin' ? 11 : 18); } catch (e) {} }
    if (this.roomLamp) { this.roomLamp.color.setHex(w[3]); this.roomLamp.intensity = w[4] * 1.1; }
    if (this.av && this.av.setScene && this.roomScene !== 'indoor') { /* 背景由 app 控制，这里只改 3D 房间 */ }
  };

  global.World = World;
})(window);



