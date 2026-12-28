/* js/avatar.js */
/*
 * 屋中男友 · 原版 757 角色系统
 * 直接加载官方 UE 导出的 body_morph.glb / 发型 / 服装 / 配饰，
 * 不做 UV 改写、不压裆部几何、不加遮羞球。
 * 所有骨骼动画来自官方 UE 动画导出 JSON（已做 UE→glTF 坐标换算）。
 */
(function (global) {
  'use strict';

  const BASE = 'models/orig/';
  // 默认满精度身体；调试时可用 ?body=body_morph_opt.glb 换轻量模型快速验证界面
  let bodyFile = 'body_morph.glb';
  try {
    const q = new URLSearchParams(global.location.search).get('body');
    if (q && /^[\w.-]+\.glb$/.test(q)) bodyFile = q;
  } catch (e) {}
  const FILES = {
    body: BASE + bodyFile,
    hair1: BASE + 'hair1.glb',
    hair2: BASE + 'hair2.glb',
    // 新发型复用官方发片，按比例/走向重排，不引入外部模型。
    hair3: BASE + 'hair1.glb',
    hair4: BASE + 'hair1.glb',
    hair5: BASE + 'hair2.glb',
    hair6: BASE + 'hair1.glb'
  };
  const HAIR_STYLES = ['hair1', 'hair2', 'hair3', 'hair4', 'hair5', 'hair6'];

  const CLOTHES = {
    shirt:        { name: '白色衬衫', file: 'shirt.glb', slot: 'top' },
    shirt_jacket: { name: '白衬衫 + 黑皮衣', file: 'shirt_jacket.glb', slot: 'top' },
    jacket:       { name: '黑色皮衣', file: 'jacket.glb', slot: 'top' },
    sport:        { name: '运动服', file: 'sport.glb', slot: 'top' },
    pants:        { name: '黑色长裤', file: 'pants.glb', slot: 'bottom' },
    sportpants:   { name: '运动裤', file: 'sportpants.glb', slot: 'bottom' },
    boots:        { name: '黑色皮靴', file: 'boots.glb', slot: 'shoes', tint: '#000000' },
    sneakers:     { name: '运动鞋', file: 'sneakers.glb', slot: 'shoes' },
    sneakers_socks:{ name: '运动鞋 + 袜子', file: 'sneakers_socks.glb', slot: 'shoes' },
    socks:        { name: '袜子', file: 'socks.glb', slot: 'socks', tint: '#f0f0f2' },
    earring:      { name: '耳环', file: 'earring.glb', slot: 'accessory' },
    stud:         { name: '方块耳钉', file: 'stud.glb', slot: 'accessory' },
    metal:        { name: '金属耳坠', file: 'metal.glb', slot: 'accessory' },
    collar:       { name: '项圈', file: 'collar.glb', slot: 'accessory' },
    devil:        { name: '小恶魔', file: 'devil.glb', slot: 'accessory' }
  };

  // 官方发束网格每张卡片只有约 0.07~0.12 的 UV 宽度，只采样贴图的一小条。
  // 把发丝贴图在 U 方向平铺 3.2 次后，每张刘海卡片能分到约 120~160 根细丝，而不是 20 根粗条。
  const HAIR_U_TILE = 3.2;

  const MORPH_PAIRS = [
    { key: 'faceW',  label: '脸宽 / 脸窄', plus: '脸宽', minus: '脸窄' },
    { key: 'jaw',    label: '下颌线', plus: '下颌线高', minus: '下颌线低' },
    { key: 'chin',   label: '下巴长 / 短', plus: '下巴长', minus: '下巴短' },
    { key: 'cheek',  label: '脸颊胖 / 瘦', plus: '脸颊胖', minus: '脸颊瘦' },
    { key: 'forehead', label: '额头高 / 低', plus: '额头高', minus: '额头低' },
    { key: 'bridge', label: '鼻梁高 / 低', plus: '鼻梁高', minus: '鼻梁低' },
    { key: 'noseWing', label: '鼻翼大 / 小', plus: '鼻翼大', minus: '鼻翼小' },
    { key: 'nosePos', label: '鼻子上 / 下', plus: '鼻子上移', minus: '鼻子下移' },
    { key: 'lipUp',  label: '上唇厚 / 薄', plus: '上唇厚', minus: '上唇薄' },
    { key: 'lipLow', label: '下唇厚 / 薄', plus: '下唇厚', minus: '下唇薄' },
    { key: 'pupil',  label: '瞳孔大 / 小', plus: '瞳孔放大', minus: '瞳孔缩小' },
    { key: 'chest',  label: '胸部厚 / 薄', plus: '胸大', minus: '胸小' },
    { key: 'waist',  label: '腰粗 / 细', plus: '腰粗', minus: '腰细' },
    { key: 'back',   label: '背厚 / 薄', plus: '背厚', minus: '背薄' },
    { key: 'hip',    label: '胯宽 / 窄', plus: '胯宽', minus: '胯窄' },
    { key: 'arm',    label: '手臂粗 / 细', plus: '手臂粗', minus: '手臂细' },
    { key: 'thigh',  label: '大腿粗 / 细', plus: '大腿粗', minus: '大腿细' },
    { key: 'chestW', label: '胸宽 / 窄', plus: '胸宽', minus: '胸窄' }
  ];

  const SHAPE_FIELDS = [
    { key: 'overall', label: '整体身高' },
    { key: 'head',    label: '头围' },
    { key: 'neck',    label: '脖颈长度' },
    { key: 'shoulder',label: '肩宽' },
    { key: 'torso',   label: '躯干长度' },
    { key: 'waist',   label: '腰围' },
    { key: 'hip',     label: '胯宽' },
    { key: 'arm',     label: '上臂长度' },
    { key: 'forearm', label: '小臂长度' },
    { key: 'hand',    label: '手掌大小' },
    { key: 'thigh',   label: '大腿长度' },
    { key: 'calf',    label: '小腿长度' },
    { key: 'foot',    label: '脚掌大小' }
  ];

  // 九轴捏脸节点表（骨相 9 + 五官 29）：每个节点都支持 3 翻转 / 3 缩放 / 3 位移 + 统一缩放。
  // c/r 是模型空间里的椭球作用范围（米）；成对节点按 ±x 镜像，编辑时左右独立，可开对称锁或复制对侧。
  // 数值全部 0–100、50=中立；换算：v=(slider-50)/50，旋转=v*30°，缩放=1+v*0.75，位移=v*12mm。
  const SCULPT_NODES = [
    { id: 'SKULL', name: '颅面', group: 'bone', pair: false, c: [0, 1.690, 0.020], r: [0.110, 0.130, 0.120] },
    { id: 'FOREHEAD', name: '额头', group: 'bone', pair: false, c: [0, 1.752, 0.055], r: [0.075, 0.038, 0.060] },
    { id: 'GLABELLA', name: '印堂', group: 'bone', pair: false, c: [0, 1.716, 0.095], r: [0.026, 0.020, 0.032] },
    { id: 'BROW_BONE', name: '眉弓', group: 'bone', pair: true, c: [0.033, 1.714, 0.090], r: [0.036, 0.022, 0.032] },
    { id: 'ZYGOMA', name: '颧骨', group: 'bone', pair: true, c: [0.052, 1.682, 0.072], r: [0.034, 0.028, 0.042] },
    { id: 'CHEEK', name: '脸颊', group: 'bone', pair: true, c: [0.045, 1.660, 0.072], r: [0.038, 0.036, 0.046] },
    { id: 'JAW_ANGLE', name: '下颌角', group: 'bone', pair: true, c: [0.060, 1.622, 0.030], r: [0.030, 0.036, 0.050] },
    { id: 'CHIN', name: '下巴', group: 'bone', pair: false, c: [0, 1.590, 0.080], r: [0.042, 0.028, 0.038] },
    { id: 'JAWLINE', name: '下颌缘', group: 'bone', pair: true, c: [0.048, 1.605, 0.055], r: [0.036, 0.024, 0.046] },

    { id: 'BROW', name: '眉毛', group: 'feat', pair: true, c: [0.033, 1.727, 0.088], r: [0.032, 0.017, 0.030] },
    { id: 'EYE', name: '眼睛整体', group: 'feat', pair: true, c: [0.033, 1.700, 0.080], r: [0.036, 0.028, 0.033] },
    { id: 'LID_UP_IN', name: '上眼皮·内', group: 'feat', pair: true, c: [0.023, 1.706, 0.082], r: [0.015, 0.012, 0.024] },
    { id: 'LID_UP_OUT', name: '上眼皮·外', group: 'feat', pair: true, c: [0.042, 1.705, 0.078], r: [0.015, 0.012, 0.022] },
    { id: 'LID_LOW', name: '下眼皮', group: 'feat', pair: true, c: [0.033, 1.693, 0.082], r: [0.028, 0.011, 0.022] },
    { id: 'CANTH_IN', name: '内眼角', group: 'feat', pair: true, c: [0.019, 1.699, 0.080], r: [0.013, 0.013, 0.022] },
    { id: 'CANTH_OUT', name: '外眼角', group: 'feat', pair: true, c: [0.046, 1.699, 0.076], r: [0.013, 0.013, 0.020] },
    { id: 'CREASE', name: '双眼皮', group: 'feat', pair: true, c: [0.033, 1.708, 0.083], r: [0.028, 0.009, 0.022] },
    { id: 'AEGYO', name: '卧蚕', group: 'feat', pair: true, c: [0.033, 1.695, 0.083], r: [0.026, 0.008, 0.020] },
    { id: 'EYEBAG', name: '眼袋', group: 'feat', pair: true, c: [0.033, 1.688, 0.080], r: [0.028, 0.011, 0.024] },
    { id: 'EYEBALL', name: '眼球 / 瞳孔', group: 'feat', pair: true, c: [0.033, 1.700, 0.080], r: [0.021, 0.019, 0.032] },
    { id: 'LASH_UP', name: '上睫毛', group: 'feat', pair: true, c: [0.033, 1.707, 0.086], r: [0.028, 0.013, 0.024] },
    { id: 'LASH_LOW', name: '下睫毛', group: 'feat', pair: true, c: [0.033, 1.691, 0.082], r: [0.027, 0.011, 0.022] },

    { id: 'NOSE', name: '鼻子整体', group: 'feat', pair: false, c: [0, 1.668, 0.100], r: [0.030, 0.040, 0.046] },
    { id: 'NOSE_ROOT', name: '山根', group: 'feat', pair: false, c: [0, 1.700, 0.095], r: [0.026, 0.023, 0.040] },
    { id: 'NOSE_BRIDGE', name: '鼻梁', group: 'feat', pair: false, c: [0, 1.680, 0.102], r: [0.022, 0.032, 0.042] },
    { id: 'NOSE_TIP', name: '鼻头', group: 'feat', pair: false, c: [0, 1.655, 0.112], r: [0.026, 0.024, 0.036] },
    { id: 'ALA', name: '鼻翼', group: 'feat', pair: true, c: [0.018, 1.655, 0.100], r: [0.017, 0.019, 0.028] },
    { id: 'NOSTRIL', name: '鼻孔', group: 'feat', pair: true, c: [0.010, 1.651, 0.104], r: [0.013, 0.013, 0.022] },
    { id: 'COLUMELLA', name: '鼻小柱', group: 'feat', pair: false, c: [0, 1.648, 0.106], r: [0.011, 0.016, 0.022] },
    { id: 'PHILTRUM', name: '人中', group: 'feat', pair: false, c: [0, 1.639, 0.100], r: [0.019, 0.015, 0.026] },
    { id: 'LIP_UP_MID', name: '上唇·中', group: 'feat', pair: false, c: [0, 1.632, 0.098], r: [0.025, 0.011, 0.026] },
    { id: 'LIP_UP_SIDE', name: '上唇·两侧', group: 'feat', pair: true, c: [0.020, 1.631, 0.094], r: [0.021, 0.011, 0.024] },
    { id: 'LIP_LOW_MID', name: '下唇·中', group: 'feat', pair: false, c: [0, 1.620, 0.096], r: [0.026, 0.013, 0.027] },
    { id: 'LIP_LOW_SIDE', name: '下唇·两侧', group: 'feat', pair: true, c: [0.020, 1.621, 0.092], r: [0.021, 0.013, 0.024] },
    { id: 'MOUTH_CORNER', name: '嘴角', group: 'feat', pair: true, c: [0.032, 1.626, 0.088], r: [0.015, 0.015, 0.024] },
    { id: 'MOUTH', name: '嘴巴整体', group: 'feat', pair: false, c: [0, 1.626, 0.095], r: [0.042, 0.025, 0.038] },
    { id: 'EAR', name: '耳朵', group: 'feat', pair: true, c: [0.086, 1.700, 0.002], r: [0.034, 0.045, 0.052] },
    { id: 'EARLOBE', name: '耳垂', group: 'feat', pair: true, c: [0.082, 1.672, 0.005], r: [0.022, 0.024, 0.032] }
  ];
  const SKIN_NODES = [
    { id: 'SKIN', name: '肤质' }, { id: 'MAKEUP_BROW', name: '眉妆' }, { id: 'MAKEUP_EYE', name: '眼妆' },
    { id: 'IRIS', name: '美瞳 / 虹膜' }, { id: 'MAKEUP_LASH', name: '睫毛妆' }, { id: 'BLUSH', name: '腮红' },
    { id: 'LIPS', name: '唇妆' }, { id: 'DECAL', name: '贴花 / 面纹' }
  ];
  const NODE_AXES = [
    { key: 'rot_x', label: '前后翻转 ROT_X', hint: '>50 上端前倾 / 下压，<50 后仰' },
    { key: 'rot_y', label: '左右翻转 ROT_Y', hint: '>50 向右转，<50 向左转' },
    { key: 'rot_z', label: '上下翻转 ROT_Z', hint: '>50 上挑 / 逆时针，<50 下压' },
    { key: 'scl_x', label: '左右缩放 SCL_X', hint: '>50 变宽，<50 变窄' },
    { key: 'scl_y', label: '上下缩放 SCL_Y', hint: '>50 变长，<50 变短' },
    { key: 'scl_z', label: '前后缩放 SCL_Z', hint: '>50 变厚 / 凸出，<50 变薄 / 内收' },
    { key: 'pos_x', label: '左右位移 POS_X', hint: '>50 右移，<50 左移' },
    { key: 'pos_y', label: '上下位移 POS_Y', hint: '>50 上移，<50 下移' },
    { key: 'pos_z', label: '前后位移 POS_Z', hint: '>50 前移 / 凸出，<50 后移' }
  ];

  const ANIMS = {
    idle:       'LING_daiji1.json',
    idle2:      'LING_daiji2.json',
    breathe:    'LING_huxi.json',
    happy:      'smile.json',
    shy:        'shy.json',
    surprise:   'surprise.json',
    sad:        'unhappy.json',
    angry:      'angry.json',
    smirk:      'smirk.json',
    confused:   'puzzled.json',
    pout:       'pout.json',
    squint:     'squint_smile.json',
    aggrieved:  'confused.json',
    angry_teeth:'angry_teeth.json',
    angry_surprise:'angry_surprise.json',
    angry_glance_l:'angry_glance_l.json',
    angry_glance_r:'angry_glance_r.json',
    disdain_r:  'disdain_r.json',
    guilty_r:   'guilty_r.json',
    glance_down_r:'glance_down_r.json',
    wink_l:     'wink_l.json',
    wink_r:     'wink_r.json',
    hip:        'hands_hips.json',
    scratch:    'scratch.json',
    look_l:     'turn_left.json',
    look_r:     'turn_right.json',
    bow:        'look_down.json',
    lean:       'look_down_shoulders.json',
    tilt_l:     'tilt_l.json',
    tilt_r:     'tilt_r.json',
    sit:        'pose_sit.json',
    sit_slouch: 'sit_lean_back.json',
    bow_b:      'sit_look_down.json',
    tilt_b:     'sit_tilt.json',
    sit_turn_l: 'sit_turn_left.json',
    sit_turn_r: 'sit_turn_right.json',
    kneel:      'pose_kneel.json',
    kneel_hip:  'kneel_hip.json',
    kneel_tilt: 'kneel_tilt.json',
    kneel_turn_l:'kneel_turn_l.json',
    kneel_turn_r:'kneel_turn_r.json',
    kneel_look_down:'kneel_look_down.json',
    blink_l:    'blink_l.json',
    blink_r:    'blink_r.json',
    eye_track:  'eye_left.json',
    eye_up_lid: 'eye_up_lid.json',
    eye_up_ball:'eye_up_ball.json',
    eye_down:   'eye_down_ball.json',
    eye_down_lid:'eye_down_lid.json',
    eye_down_ball:'eye_down_ball.json',
    blink:      'blink_l.json',
    eye_left:   'eye_left.json',
    eye_right:  'eye_right.json',
    eye_left_lid:'eye_left_lid.json',
    eye_right_lid:'eye_right_lid.json',
    close_l:    'blink_l.json',
    close_r:    'blink_r.json',
    chair:      'pose_chair.json',
    chair_look_down:'chair_look_down.json',
    chair_bury_head:'chair_bury_head.json',
    chair_turn_l:'chair_turn_left.json',
    chair_turn_r:'chair_turn_right.json',
    chair_tilt: 'chair_tilt.json',
    touch1:     'touch_private_1.json',
    touch2:     'touch_private_2.json',
    sit_touch1: 'sit_touch_private_1.json',
    sit_touch2: 'sit_touch_private_2.json',
    chair_touch1:'chair_touch_private_1.json',
    chair_touch2:'chair_touch_private_2.json',
    kneel_touch1:'kneel_touch_private_1.json',
    kneel_touch2:'kneel_touch_private_2.json',
    eye_ref:    'eye_tracking_refpose.json',
    gil_hard:   'gil_hard.json',
    gil_soft:   'gil_soft.json'
  };


  const ANIM_LABELS = {
    idle:'官方待机 1', idle2:'官方待机 2', breathe:'官方呼吸待机',
    happy:'微笑', shy:'害羞', surprise:'惊讶', sad:'不开心', angry:'生气',
    smirk:'哼笑', confused:'疑惑', pout:'气鼓鼓', squint:'眯眼笑',
    aggrieved:'纠结', angry_teeth:'生气呲牙', angry_surprise:'生气惊讶',
    angry_glance_l:'生气左瞥', angry_glance_r:'生气右瞥',
    disdain_r:'嫌弃右瞥', guilty_r:'心虚右看', glance_down_r:'右下瞥',
    wink_l:'左 wink', wink_r:'右 wink',
    hip:'叉腰', scratch:'挠头', look_l:'左转头', look_r:'右转头',
    bow:'低头', lean:'低头沉肩', tilt_l:'左偏头', tilt_r:'右偏头',
    sit:'沙发坐', sit_slouch:'向后瘫仰', bow_b:'坐姿低头', tilt_b:'坐姿歪头',
    sit_turn_l:'坐姿左转', sit_turn_r:'坐姿右转',
    kneel:'背手跪姿', kneel_hip:'跪姿顶胯', kneel_tilt:'跪姿歪头',
    kneel_turn_l:'跪姿左转', kneel_turn_r:'跪姿右转', kneel_look_down:'跪姿低头',
    blink:'眨眼', blink_l:'闭左眼', blink_r:'闭右眼',
    chair:'椅子反坐', chair_look_down:'椅子低头', chair_bury_head:'椅子埋头',
    chair_turn_l:'椅子左转', chair_turn_r:'椅子右转', chair_tilt:'椅子歪头',
    touch1:'抚摸私处 1', touch2:'抚摸私处 2',
    sit_touch1:'坐姿抚摸 1', sit_touch2:'坐姿抚摸 2',
    chair_touch1:'椅子抚摸 1', chair_touch2:'椅子抚摸 2',
    kneel_touch1:'跪姿抚摸 1', kneel_touch2:'跪姿抚摸 2',
    eye_ref:'眼神基准姿态',
    gil_hard:'吉尔·硬（鸡儿勃起）', gil_soft:'吉尔·软（疲软）'
  };

  // 原版表情曲线没有随 pak 的骨骼轨道导出，这里在 757 原始面部骨架上补足可动表情。
  // 位移单位是米，旋转单位是弧度；只动面部骨，不影响身体、服装和世界坐标。
  const FACE_PARTS = {
    smile: [
      ['c_lips_smile_l', 0, 0, -0.012], ['c_lips_smile_r', 0, 0, 0.012],
      ['c_lips_corner_mini_l', 0, 0, -0.007], ['c_lips_corner_mini_r', 0, 0, 0.007],
      ['c_lips_top_l', 0, 0, -0.004], ['c_lips_top_r', 0, 0, -0.004],
      ['c_cheek_smile_l', 0, 0, -0.005], ['c_cheek_smile_r', 0, 0, -0.005],
      ['c_eyebrow_01_l', 0, 0, -0.002], ['c_eyebrow_01_r', 0, 0, -0.002]
    ],
    smirk_l: [
      ['c_lips_smile_l', 0, 0, -0.014], ['c_lips_corner_mini_l', 0, 0, -0.008],
      ['c_cheek_smile_l', 0, 0, -0.004], ['c_eyebrow_01_l', 0, 0, -0.003]
    ],
    smirk_r: [
      ['c_lips_smile_r', 0, 0, 0.014], ['c_lips_corner_mini_r', 0, 0, 0.008],
      ['c_cheek_smile_r', 0, 0, 0.004], ['c_eyebrow_01_r', 0, 0, -0.003]
    ],
    corners_down: [
      ['c_lips_smile_l', 0, 0, 0.008], ['c_lips_smile_r', 0, 0, -0.008],
      ['c_lips_corner_mini_l', 0, 0, 0.005], ['c_lips_corner_mini_r', 0, 0, -0.005],
      ['c_lips_top_l', 0, 0, 0.002], ['c_lips_top_r', 0, 0, 0.002]
    ],
    brows_down: [
      ['c_eyebrow_01_l', 0, 0, 0.004], ['c_eyebrow_01_r', 0, 0, 0.004],
      ['c_eyebrow_full_l', 0, 0, 0.002], ['c_eyebrow_full_r', 0, 0, 0.002]
    ],
    brows_up: [
      ['c_eyebrow_01_l', 0, 0, -0.005], ['c_eyebrow_01_r', 0, 0, -0.005]
    ],
    brow_up_l: [['c_eyebrow_01_l', 0, 0, -0.005]],
    brow_down_r: [['c_eyebrow_01_r', 0, 0, 0.004]],
    jaw_open: [['c_jawbone_x', 0, 0, 0, 0.16, 0, 0]],
    jaw_half: [['c_jawbone_x', 0, 0, 0, 0.08, 0, 0]],
    lips_open: [
      ['c_lips_top_l', 0, 0, -0.004], ['c_lips_top_r', 0, 0, -0.004],
      ['c_lips_bot_l', 0, 0, 0.004], ['c_lips_bot_r', 0, 0, 0.004]
    ],
    eyes_wide: [
      ['eyelid_top_l', 0, 0.004, 0], ['eyelid_top_r', 0, 0.004, 0],
      ['eyelid_bot_l', 0, -0.003, 0], ['eyelid_bot_r', 0, -0.003, 0]
    ],
    squint: [
      ['eyelid_top_l', 0, -0.006, 0], ['eyelid_top_r', 0, -0.006, 0],
      ['eyelid_bot_l', 0, 0.003, 0], ['eyelid_bot_r', 0, 0.003, 0]
    ],
    blink_l: [
      ['eyelid_top_l', 0, -0.011, 0], ['eyelid_bot_l', 0, 0.005, 0]
    ],
    blink_r: [
      ['eyelid_top_r', 0, -0.011, 0], ['eyelid_bot_r', 0, 0.005, 0]
    ],
    pout: [
      ['c_lips_smile_l', 0.008, -0.004, -0.003], ['c_lips_smile_r', -0.008, -0.004, 0.003],
      ['c_lips_top_l', 0.006, -0.003, 0], ['c_lips_top_r', -0.006, -0.003, 0],
      ['c_lips_bot_l', 0.006, 0.003, 0], ['c_lips_bot_r', -0.006, 0.003, 0]
    ],
    sad_brows: [
      ['c_eyebrow_01_l', 0, 0, -0.003], ['c_eyebrow_01_r', 0, 0, -0.003]
    ]
  };

  const FACE_POSES = {
    happy: FACE_PARTS.smile,
    shy: FACE_PARTS.smile.concat(FACE_PARTS.squint),
    surprise: FACE_PARTS.jaw_open.concat(FACE_PARTS.lips_open, FACE_PARTS.brows_up, FACE_PARTS.eyes_wide),
    sad: FACE_PARTS.corners_down.concat(FACE_PARTS.sad_brows),
    angry: FACE_PARTS.corners_down.concat(FACE_PARTS.brows_down),
    smirk: FACE_PARTS.smirk_r,
    confused: FACE_PARTS.brow_up_l.concat(FACE_PARTS.brow_down_r, [['c_lips_smile_l', 0, 0, -0.006]]),
    pout: FACE_PARTS.pout,
    squint: FACE_PARTS.smile.concat(FACE_PARTS.squint),
    squint_smile: FACE_PARTS.smile.concat(FACE_PARTS.squint),
    aggrieved: FACE_PARTS.corners_down.concat(FACE_PARTS.sad_brows, FACE_PARTS.pout),
    angry_teeth: FACE_PARTS.corners_down.concat(FACE_PARTS.brows_down, FACE_PARTS.jaw_half, FACE_PARTS.lips_open),
    angry_surprise: FACE_PARTS.corners_down.concat(FACE_PARTS.brows_down, FACE_PARTS.jaw_open),
    angry_glance_l: FACE_PARTS.corners_down.concat(FACE_PARTS.brows_down),
    angry_glance_r: FACE_PARTS.corners_down.concat(FACE_PARTS.brows_down),
    disdain_r: FACE_PARTS.smirk_r.concat(FACE_PARTS.brow_up_l),
    guilty_r: FACE_PARTS.brows_up.concat([['c_lips_smile_r', 0, 0, 0.004]]),
    glance_down_r: FACE_PARTS.sad_brows.concat(FACE_PARTS.squint),
    wink_l: FACE_PARTS.blink_l,
    wink_r: FACE_PARTS.blink_r,
    blink_l: FACE_PARTS.blink_l,
    blink_r: FACE_PARTS.blink_r,
    // 双眼同步：左右睑一起落，不再一只一只眨。
    blink: FACE_PARTS.blink_l.concat(FACE_PARTS.blink_r)
  };

  // ---- 原版面部曲线（UE5.8 pak 里解出的 UAnimSequence 曲线，按原版数值驱动幅度）----
  // 每个分组对应一组 UE 曲线名；幅度 = 原版曲线值 / 该曲线在全部表情里的最大绝对值。
  // 方向沿用原程序化表，幅度来自原版曲线 → 表情强弱与原版一致（例如“生气”只有眉毛压低，嘴角幅度几乎为 0）。
  const CURVE_DRIVE = {
    smile: ['mouthsmileleft', 'mouthsmileright'],
    smirk_l: ['mouthsmileleft'],
    smirk_r: ['mouthsmileright'],
    corners_down: ['mouthfrownleft', 'mouthfrownright'],
    brows_down: ['browdownleft', 'browdownright'],
    brows_up: ['browinnerup'],
    sad_brows: ['browinnerup'],
    brow_up_l: ['browinnerup'],
    brow_down_r: ['browdownright'],
    jaw_open: ['jawopen'],
    jaw_half: ['jawopen'],
    lips_open: ['mouthstretchleft', 'mouthstretchright'],
    pout: ['mouthpucker'],
    squint: ['cheeksquintright'],
    eyes_wide: ['eyelookdownleft', 'eyelookdownright']
  };

  // 表情 → 分组（保留分组边界，才能按原版曲线分别缩放）
  const FACE_POSE_GROUPS = {
    happy: ['smile'],
    shy: ['smile', 'squint'],
    surprise: ['jaw_open', 'lips_open', 'brows_up', 'eyes_wide'],
    sad: ['corners_down', 'sad_brows'],
    angry: ['corners_down', 'brows_down'],
    smirk: ['smirk_r'],
    confused: ['brow_up_l', 'brow_down_r'],
    pout: ['pout'],
    squint: ['smile', 'squint'],
    squint_smile: ['smile', 'squint'],
    aggrieved: ['corners_down', 'sad_brows', 'pout'],
    angry_teeth: ['corners_down', 'brows_down', 'jaw_half', 'lips_open'],
    angry_surprise: ['corners_down', 'brows_down', 'jaw_open'],
    angry_glance_l: ['corners_down', 'brows_down'],
    angry_glance_r: ['corners_down', 'brows_down'],
    disdain_r: ['smirk_r', 'brow_up_l'],
    guilty_r: ['brows_up'],
    glance_down_r: ['sad_brows', 'squint'],
    wink_l: ['blink_l'],
    wink_r: ['blink_r']
  };

  const PC_MAP = {
    FaceRow0_0: 'faceW',
    FaceRow0_3: 'cheek',
    FaceRow0_4: 'cheek',
    FaceRow1_0: 'bridge',
    FaceRow2_0: 'nosePos',
    FaceRow2_1: 'noseWing',
    FaceRow2_3: 'lipLow',
    BodyRow0_0: 'chest',
    BodyRow0_1: 'waist',
    BodyRow1_0: 'hip',
    BodyRow1_1: 'back',
    PropShoulder: 'shoulder',
    PropOverall: 'overall',
    PropHead: 'head',
    PropNeck: 'neck',
    PropUpperArm: 'arm',
    PropForearm: 'forearm',
    PropThigh: 'thigh',
    PropCalf: 'calf',
    PropTorso: 'torso',
    PropHand: 'hand',
    PropFoot: 'foot',
    EyePupil: 'pupil'
  };

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function hexToRgb(hex) {
    const n = parseInt(String(hex).replace('#', ''), 16);
    return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
  }

  class Avatar {
    constructor() {
      this.ready = false;
      this.group = null;
      this.modelRoot = null;
      this.scene = null;
      this.camera = null;
      this.renderer = null;
      this.clock = null;
      this.parts = {};
      this.cache = {};
      this.body = null;
      this.morphMeshes = [];
      this.morphNames = new Set();
      this.bones = [];
      this.clips = {};
      this.baseClip = null;
      this.baseTime = 0;
      this.overlay = null;
      this.overlayTime = 0;
      this.overlayHold = 0;
      this.overlayFacial = false;
      this.faceKey = null;
      this.faceCurves = null;
      this.faceCurveNorm = {};
      this.faceTime = 0;
      this.faceHold = 0;
      this.lastOverlay = '';
      this.blinkTimer = 4;
      this.theta = 0;
      this.phi = 1.38;
      this.radius = 4.1;
      this.target = new THREE.Vector3(0, 0.58, 0);
      this.dragging = false;
      this.lastX = 0;
      this.lastY = 0;
      this.pinch = 0;
      this.lastInteract = 0;
      this.morphValues = {};
      this.shapeValues = {};
      this.shapeMul = {};
      this.colors = { skin: '#ffffff', hair: '#000000', eye: '#2b4356', brow: '#000000', lash: '#141014' };
      this.currentHair = 'hair1';
      this.currentOutfit = ['shirt', 'pants', 'sneakers_socks'];
      this.outfitToken = 0;
      this.lights = {};
      this.sceneId = 'default';
      this.onProgress = null;
      this.onLog = null;
      this.pointerBound = false;
      this.disposed = false;
      // 世界模式：角色整体位移/朝向由 World 控制，相机跟随
      this.groupOffset = new THREE.Vector3(0, 0, 0);
      this.groupYaw = 0;
      this.pan = new THREE.Vector3(0, 0, 0);
      this.mode = 'orbit';          // orbit | follow | free
      this.playMode = 'once';        // once | hold | loop
      this.overlayLoop = false;
      this.followHeight = 1.35;
      this.showFloor = true;
      // 镜头模式：all 综合(单指旋转/双指缩放+平移) | ud 上下平移 | lr 左右平移 | zoom 缩放
      this.camMode = 'all';
      // 自建 3D 模型（Studio 导入）：走同一套姿态管线或自带 AnimationMixer
      this.custom = null;
      this.customActive = false;
      this.customOwnPlay = false;
      this.customCompat = false;
      // 面部细片校正：只在深度方向贴合皮肤表面，不再整体上移睫毛（会跑出眼眶）
      this.lashLift = 0;
      this.browOffset = 0;
      // 捏脸部位 6 向微调：左右X/上下Y/前后Z(mm)、缩放、旋转Y/倾斜X/侧倾Z(度)
      this.partTransforms = {};
      this._partBases = null;
      this._partWeights = null;
      this._partMeshes = null;
      // 九轴节点捏脸：{ 'BROW_L': {rot_x:50,...}, ... }；未写的轴默认 50
      this.sculptNodes = {};
      // 自定义选区：套索 / 圆形 / 方形 / 椭圆（模型空间中心 + 半径半轴 + 旋转）
      this.region = null;
      this.regionDabs = [];       // 兼容旧版参数
      this._lassoMask = new Map();
      this._customW = new Map();
      this.selectMode = false;    // 只有套索绘制期间为 true；结束后恢复单指旋转镜头
      this.selectRadius = 0.045;
      this._nodeW = new Map();
      this._selGroup = null;
      this._selHidden = false;
      this._selDrag = null;
      this._lassoActive = false;
      this._lassoPts = [];
      this._lassoPid = -1;
      this._lassoCanvas = null;
      this._lastSelectAt = 0;
      this.onSelectionChange = null;
      this.onSelectModeChange = null;
      this._irisBase = [];
      this._faceZAt = null;
      this.skinAdj = { hue: 0, sat: 1, contrast: 1, brightness: 1, warm: 0 };
      this.hairFx = { density: 1, thickness: 0.55 };
      this._rootBaseScale = null;
      this._rootBasePos = null;
      this._hairFxTex = [];
      this.skinGloss = 0.55;       // 水光肌强度 0~1（仅 sssEnabled 开启时生效）
      this._faceGrid = null;
      this._gaitAxis = null;
    }

    log(msg, type) {
      if (this.onLog) this.onLog(msg, type || 'info');
      if (type === 'error') console.error('[AV]', msg); else console.log('[AV]', msg);
    }

    progress(p, text) {
      if (this.onProgress) this.onProgress(p, text);
    }

    init(canvas) {
      this.canvas = canvas;
      this.renderer = new THREE.WebGLRenderer({
        canvas: canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: true
      });
      this.renderer.setPixelRatio(Math.min(global.devicePixelRatio || 1, 2));
      this.renderer.outputEncoding = THREE.sRGBEncoding;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 0.95;
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(38, 1, 0.012, 60);
      this.clock = new THREE.Clock();

      this.group = new THREE.Group();
      this.group.position.set(0, 0, 0);
      this.scene.add(this.group);
      this.modelRoot = new THREE.Group();
      this.group.add(this.modelRoot);

      this.browMeshes = [];
      this._browApplied = this.browOffset || 0;
      this.buildLights();
      this.buildEnv();
      this.buildFloor();
      // 自动降配：默认开，帧率过低逐级降画质；水光肌默认关，由设置面板开启
      this.autoQuality = true;
      this.sssEnabled = false;
      this._fpsAcc = 0; this._fpsFrames = 0; this._fpsWindow = 0;
      this._autoDowngraded = false;
      this.bindPointer();
      this.resize();
      global.addEventListener('resize', () => this.resize());

      this.renderer.setAnimationLoop(() => this.tick());
      let savedQ = null;
      try { savedQ = localStorage.getItem('ling_quality'); } catch (e) {}
      // 默认「高清」：手机壁纸级 DPR 下不会像极致档那样直接拉满 2.5 倍像素（发热掉帧）
      this.setQuality(savedQ || 'high');
      try {
        const pm = localStorage.getItem('ling_playmode');
        if (pm) this.playMode = pm;
        const cm = localStorage.getItem('ling_cammode');
        if (cm && ['all', 'ud', 'lr', 'zoom'].indexOf(cm) >= 0) this.camMode = cm;
      } catch (e) {}
      this.log('渲染器就绪 · three ' + THREE.REVISION);
    }

    setQuality(level) {
      const dpr = (global.devicePixelRatio || 1);
      const table = {
        low: { ratio: 0.85, shadow: false, aniso: 1 },
        mid: { ratio: 1.0, shadow: true, aniso: 2 },
        high: { ratio: Math.min(dpr, 1.5), shadow: true, aniso: 4 },
        ultra: { ratio: Math.min(2.0, Math.max(1.5, dpr * 1.25)), shadow: true, aniso: 8 }
      };
      const conf = table[level] || table.ultra;
      this.quality = table[level] ? level : 'ultra';
      try {
        if (this.renderer) {
          this.renderer.setPixelRatio(conf.ratio);
          this.renderer.shadowMap.enabled = conf.shadow;
        }
        if (this.scene) {
          this.scene.traverse((o) => {
            if (!o.isMesh && !o.isSkinnedMesh) return;
            const mats = Array.isArray(o.material) ? o.material : [o.material];
            mats.forEach((m) => {
              if (!m) return;
              ['map', 'normalMap', 'emissiveMap'].forEach((k) => {
                if (m[k]) { m[k].anisotropy = conf.aniso; m[k].needsUpdate = true; }
              });
              m.needsUpdate = true;
            });
          });
        }
        if (this.renderer && this.scene && this.camera) this.resize();
      } catch (e) {}
      try { localStorage.setItem('ling_quality', this.quality); } catch (e) {}
      return this.quality;
    }

    buildLights() {
      const hemi = new THREE.HemisphereLight(0xc8d4ff, 0x1a1024, 0.4);
      this.scene.add(hemi);

      const key = new THREE.DirectionalLight(0xffe6d0, 1.05);
      key.position.set(2.4, 3.2, 2.6);
      key.castShadow = true;
      key.shadow.mapSize.set(2048, 2048);
      key.shadow.camera.left = -2.2;
      key.shadow.camera.right = 2.2;
      key.shadow.camera.top = 3.2;
      key.shadow.camera.bottom = -0.4;
      key.shadow.camera.near = 0.1;
      key.shadow.camera.far = 10;
      key.shadow.bias = -0.0006;
      key.shadow.normalBias = 0.02;
      this.scene.add(key);

      const fill = new THREE.DirectionalLight(0x8fa8ff, 0.28);
      fill.position.set(-2.6, 1.8, 1.7);
      this.scene.add(fill);

      const rim = new THREE.DirectionalLight(0xc39bff, 0.42);
      rim.position.set(-0.4, 2.5, -2.6);
      this.scene.add(rim);

      const warm = new THREE.PointLight(0xff9edb, 0.1, 8, 2);
      warm.position.set(0.6, 1.15, 1.7);
      this.scene.add(warm);

      this.lights = { hemi, key, fill, rim, warm };
    }

    buildFloor() {
      const shadow = new THREE.Mesh(
        new THREE.CircleGeometry(3.2, 64),
        new THREE.ShadowMaterial({ color: 0x000000, opacity: 0.34 })
      );
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = -0.002;
      shadow.receiveShadow = true;
      this.scene.add(shadow);

      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.78, 0.80, 96),
        new THREE.MeshBasicMaterial({ color: 0xb79cff, transparent: true, opacity: 0.16, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.001;
      this.scene.add(ring);

      const ring2 = new THREE.Mesh(
        new THREE.CircleGeometry(1.55, 64),
        new THREE.MeshBasicMaterial({ color: 0x6b4dff, transparent: true, opacity: 0.045, side: THREE.DoubleSide })
      );
      ring2.rotation.x = -Math.PI / 2;
      ring2.position.y = 0.0005;
      this.scene.add(ring2);
    }

    setCamMode(m) {
      const ok = ['all', 'ud', 'lr', 'zoom'];
      this.camMode = ok.indexOf(m) >= 0 ? m : 'all';
      try { localStorage.setItem('ling_cammode', this.camMode); } catch (e) {}
      const names = { all: '综合（单指旋转 · 双指缩放+拖动）', ud: '上下平移', lr: '左右平移', zoom: '缩放' };
      this.log('镜头模式 → ' + names[this.camMode]);
      return this.camMode;
    }

    bindPointer() {
      if (this.pointerBound) return;
      this.pointerBound = true;
      const el = this.canvas;
      const pts = new Map();
      let mid = null, pinch = 0;
      let selecting = false, selectPid = -1;
      const brushOn = () => !!(global.Studio && global.Studio.brush && global.Studio.brush.on);
      const hideHint = () => {
        const hint = document.getElementById('stageHint');
        if (hint) hint.classList.add('hide');
      };
      el.addEventListener('pointerdown', (e) => {
        pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pts.size === 1) {
          // 上色模式 / 自定义选区模式：单指用来在模型上涂，不能同时转镜头（双指仍可缩放）
          if (this.selectMode) {
            selecting = true; selectPid = e.pointerId;
            this.dragging = false;
            this.selectAt(e.clientX, e.clientY, e.shiftKey || e.button === 2);
          } else if (brushOn()) {
            this.dragging = false;
          } else {
            this.dragging = true;
            this.lastX = e.clientX;
            this.lastY = e.clientY;
            this.lastInteract = performance.now();
          }
        } else {
          this.dragging = false;
          selecting = false;
        }
        el.setPointerCapture && el.setPointerCapture(e.pointerId);
      });
      el.addEventListener('pointermove', (e) => {
        if (!pts.has(e.pointerId)) return;
        const prevPt = pts.get(e.pointerId);
        pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (selecting && e.pointerId === selectPid && pts.size === 1) {
          if (Math.hypot(e.clientX - prevPt.x, e.clientY - prevPt.y) > 9) {
            this.selectAt(e.clientX, e.clientY, e.shiftKey || (e.buttons & 2) !== 0);
          }
          return;
        }
        if (pts.size >= 2) {
          selecting = false;
          const arr = Array.from(pts.values());
          const d = Math.hypot(arr[0].x - arr[1].x, arr[0].y - arr[1].y);
          const cx = (arr[0].x + arr[1].x) / 2;
          const cy = (arr[0].y + arr[1].y) / 2;
          if (pinch) {
            // 双指：捏合=缩放；拖动=按当前模式平移（综合/上下/左右）
            this.zoomBy(pinch / Math.max(1, d));
            const cdx = (cx - mid.x) * 0.85, cdy = (cy - mid.y) * 0.85;
            if (this.camMode === 'all') this.panBy(cdx, cdy);
            else if (this.camMode === 'ud') this.panBy(0, cdy);
            else if (this.camMode === 'lr') this.panBy(cdx, 0);
          }
          pinch = d; mid = { x: cx, y: cy };
          this.lastInteract = performance.now();
          hideHint();
          return;
        }
        if (brushOn() && pts.size === 1) return;
        if (!this.dragging || !e.isPrimary) return;
        const dx = e.clientX - this.lastX;
        const dy = e.clientY - this.lastY;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
        if (this.camMode === 'ud') {
          this.panBy(0, dy * 1.1);
        } else if (this.camMode === 'lr') {
          this.panBy(dx * 1.1, 0);
        } else if (this.camMode === 'zoom') {
          this.zoomBy(1 + dy * 0.007);
        } else {
          // 综合模式：单指 360° 环绕；水平不设限，垂直只挡住“钻到地板下”的极端角度
          this.theta -= dx * 0.006;
          this.phi = clamp(this.phi - dy * 0.005, 0.12, 1.66);
        }
        this.lastInteract = performance.now();
        hideHint();
      });
      const end = (e) => {
        pts.delete(e.pointerId);
        if (e.pointerId === selectPid) selecting = false;
        if (pts.size < 2) { pinch = 0; mid = null; }
        if (!pts.size) { this.dragging = false; selecting = false; }
      };
      el.addEventListener('pointerup', end);
      el.addEventListener('pointercancel', end);
      el.addEventListener('pointerleave', end);
      el.addEventListener('wheel', (e) => {
        e.preventDefault();
        this.zoomBy(1 + e.deltaY * 0.0022);
      }, { passive: false });
      el.addEventListener('touchmove', (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
    }

    zoomBy(f) {
      this.radius = clamp(this.radius * f, 0.6, 9);
      try { localStorage.setItem('ling_radius', String(this.radius)); } catch (e) {}
    }

    panBy(dx, dy) {
      // 镜头平移偏移单独存在 pan 里：跟随模式每帧会重设 target，直接改 target 会被覆盖
      const k = Math.max(0.6, this.radius) * 0.0019;
      const right = _tgt.set(Math.cos(this.theta), 0, -Math.sin(this.theta));
      this.pan.addScaledVector(right, -dx * k);
      this.pan.y += dy * k;
      const maxH = 3.4;
      const h = Math.hypot(this.pan.x, this.pan.z);
      if (h > maxH) { this.pan.x *= maxH / h; this.pan.z *= maxH / h; }
      this.pan.y = clamp(this.pan.y, -1.25, 1.75);
    }

    resetCamera() {
      this.theta = 0;
      this.phi = 1.38;
      this.radius = 4.1;
      this.target.set(0, 0.58, 0);
      this.pan.set(0, 0, 0);
      this._glide = null;
      if (this.mode !== 'follow') this.mode = 'orbit';
      try { localStorage.setItem('ling_radius', '4.1'); } catch (e) {}
    }

    focusOn(v3, dist) {
      this.target.copy(v3);
      if (dist) this.radius = clamp(dist, 0.6, 9);
    }

    // 让镜头平滑地对准某个区域（捏脸分区用）
    glideTo(target, radius, phi) {
      this._glide = {
        t: 0,
        fromT: this.target.clone(), toT: target.clone(),
        fromR: this.radius, toR: radius || this.radius,
        fromP: this.phi, toP: phi == null ? this.phi : phi
      };
    }

    resize() {
      if (!this.renderer) return;
      const w = this.canvas.clientWidth || this.canvas.parentElement.clientWidth;
      const h = this.canvas.clientHeight || this.canvas.parentElement.clientHeight;
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / Math.max(1, h);
      this.camera.updateProjectionMatrix();
    }

    updateCamera() {
      if (this._glide) {
        const g = this._glide;
        g.t = Math.min(1, g.t + 0.08);
        const k = g.t < 0.5 ? 2 * g.t * g.t : 1 - Math.pow(-2 * g.t + 2, 2) / 2;
        this.target.lerpVectors(g.fromT, g.toT, k);
        this.radius = g.fromR + (g.toR - g.fromR) * k;
        this.phi = g.fromP + (g.toP - g.fromP) * k;
        if (g.t >= 1) this._glide = null;
      }
      const r = this.radius;
      const sp = Math.sin(this.phi), cp = Math.cos(this.phi);
      // 观察点 = 目标 + 平移偏移（pan）
      const tg = _tgt.copy(this.target).add(this.pan);
      if (this.clampBox) {
        // 室内：相机不许穿墙、不许钻到屋顶外，避免“上帝视角只看见屋顶”。
        const b = this.clampBox;
        tg.x = clamp(tg.x, b.minX + 0.25, b.maxX - 0.25);
        tg.z = clamp(tg.z, b.minZ + 0.25, b.maxZ - 0.25);
        tg.y = clamp(tg.y, 0.35, b.maxY - 0.18);
      }
      this.camera.position.set(
        tg.x + r * sp * Math.sin(this.theta),
        tg.y + r * cp,
        tg.z + r * sp * Math.cos(this.theta)
      );
      if (this.clampBox) {
        const b = this.clampBox;
        this.camera.position.x = clamp(this.camera.position.x, b.minX + 0.18, b.maxX - 0.18);
        this.camera.position.z = clamp(this.camera.position.z, b.minZ + 0.18, b.maxZ - 0.18);
        this.camera.position.y = clamp(this.camera.position.y, 0.35, b.maxY - 0.12);
      }
      this.camera.lookAt(tg);
      const dial = document.querySelector('.dial-needle');
      if (dial) dial.style.transform = 'rotate(' + (this.theta * 22) + 'deg)';
    }

    tick() {
      if (this.disposed) return;
      const dt = Math.min(this.clock.getDelta(), 0.06);
      this.autoQualityTick(dt);
      this.updateAnim(dt);
      if (this.onTick) this.onTick(dt);
      this.updateCamera();
      this.renderer.render(this.scene, this.camera);
    }

    // 程序化环境贴图（官方 HDRI 的 BC6H 块序尚未解出前，用它给皮肤/眼球/发丝提供反射与轮廓光）
    buildEnv() {
      try {
        const W = 64, H = 32;
        const data = new Uint8Array(W * H * 4);
        for (let y = 0; y < H; y++) {
          const t = y / (H - 1);              // 0 = 天顶
          const up = 1 - t;
          for (let x = 0; x < W; x++) {
            const az = x / W * Math.PI * 2;
            const sun = Math.pow(Math.max(0, Math.cos(az - 1.1) * Math.cos((t - 0.35) * 2.4)), 26);
            const sky = 0.18 + 0.5 * Math.pow(up, 1.4);
            const warm = 0.10 * Math.max(0, Math.sin(az * 0.7)) * (1 - up);
            const i = (y * W + x) * 4;
            data[i] = Math.min(255, (sky * 0.62 + warm * 1.5 + sun * 2.6) * 255);
            data[i + 1] = Math.min(255, (sky * 0.72 + warm * 1.1 + sun * 2.4) * 255);
            data[i + 2] = Math.min(255, (sky * 0.95 + warm * 0.6 + sun * 2.0) * 255);
            data[i + 3] = 255;
          }
        }
        const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
        tex.mapping = THREE.EquirectangularReflectionMapping;
        tex.needsUpdate = true;
        const pmrem = new THREE.PMREMGenerator(this.renderer);
        pmrem.compileEquirectangularShader();
        this.envRT = pmrem.fromEquirectangular(tex);
        this.scene.environment = this.envRT.texture;
        this.scene.environmentIntensity = 0.85;
        tex.dispose();
        pmrem.dispose();
      } catch (e) {
        this.log('环境贴图初始化失败 ' + (e && e.message ? e.message : e), 'error');
      }
    }

    // 运行中调整眉毛高度（滑杆）
    reloadBrow() {
      if (!this.browMeshes) return;
      const applied = this._browApplied || 0;
      const delta = (this.browOffset || 0) - applied;
      if (!delta) return;
      this.browMeshes.forEach((o) => {
        o.geometry.translate(0, delta, 0);
        o.geometry.computeBoundingBox();
        o.geometry.computeBoundingSphere();
      });
      this._browApplied = this.browOffset || 0;
    }

    /* ---------------- 捏脸部位微调（平移 / 等比缩放 / 轴向拉伸 / 单面拉伸 / 旋转倾斜） ---------------- */
    partDefaults() {
      return {
        tx: 0, ty: 0, tz: 0,
        s: 1, sx: 1, sy: 1, sz: 1,
        rx: 0, ry: 0, rz: 0,
        su: 0, sd: 0, sl: 0, sr: 0, sf: 0, sb: 0
      };
    }

    partActive(t) {
      if (!t) return false;
      const nz = (v) => Math.abs(Number(v) || 0) > 1e-4;
      const ns = (v) => Math.abs((v == null ? 1 : Number(v)) - 1) > 1e-4;
      return nz(t.tx) || nz(t.ty) || nz(t.tz) || nz(t.rx) || nz(t.ry) || nz(t.rz) ||
        ns(t.s) || ns(t.sx) || ns(t.sy) || ns(t.sz) ||
        nz(t.su) || nz(t.sd) || nz(t.sl) || nz(t.sr) || nz(t.sf) || nz(t.sb);
    }

    partPivots() {
      const P = {
        brow: [0, 1.708, 0.090], lash: [0, 1.702, 0.090], eye: [0, 1.702, 0.078],
        nose: [0, 1.668, 0.100], mouth: [0, 1.635, 0.090], ear: [0, 1.700, 0.000],
        jaw: [0, 1.615, 0.040], cheek: [0, 1.675, 0.075], forehead: [0, 1.735, 0.070],
        face: [0, 1.700, 0.040], hair: [0, 1.700, 0.000], body: [0, 0.900, 0.000]
      };
      if (!this._partPivotVec) {
        this._partPivotVec = {};
        Object.keys(P).forEach((k) => { this._partPivotVec[k] = new THREE.Vector3(P[k][0], P[k][1], P[k][2]); });
      }
      return this._partPivotVec;
    }

    // 各部位在 X/Y/Z 三个方向的参考半宽（米），用来把「单面拉伸 mm」换算成该侧的比例增量
    partHalves() {
      return {
        brow: [0.045, 0.014, 0.012], lash: [0.045, 0.012, 0.012], eye: [0.050, 0.020, 0.035],
        nose: [0.020, 0.024, 0.040], mouth: [0.032, 0.012, 0.030], ear: [0.020, 0.030, 0.025],
        jaw: [0.070, 0.035, 0.060], cheek: [0.035, 0.035, 0.045], forehead: [0.060, 0.035, 0.045],
        face: [0.095, 0.140, 0.110], hair: [0.100, 0.120, 0.120], body: [0.360, 1.720, 0.240]
      };
    }

    partEulerQuat(t) {
      const e = new THREE.Euler((t.rx || 0) * Math.PI / 180, (t.ry || 0) * Math.PI / 180, (t.rz || 0) * Math.PI / 180, 'XYZ');
      return new THREE.Quaternion().setFromEuler(e);
    }

    partMatrix(t, pivot, out) {
      const tx = (t.tx || 0) / 1000, ty = (t.ty || 0) / 1000, tz = (t.tz || 0) / 1000;
      const s = t.s == null ? 1 : Math.max(0.2, Math.min(3, Number(t.s) || 1));
      const sx = s * Math.max(0.2, Math.min(3, t.sx == null ? 1 : (Number(t.sx) || 1)));
      const sy = s * Math.max(0.2, Math.min(3, t.sy == null ? 1 : (Number(t.sy) || 1)));
      const sz = s * Math.max(0.2, Math.min(3, t.sz == null ? 1 : (Number(t.sz) || 1)));
      const e = new THREE.Euler((t.rx || 0) * Math.PI / 180, (t.ry || 0) * Math.PI / 180, (t.rz || 0) * Math.PI / 180, 'XYZ');
      const m = new THREE.Matrix4().makeTranslation(pivot.x + tx, pivot.y + ty, pivot.z + tz)
        .multiply(new THREE.Matrix4().makeRotationFromEuler(e))
        .multiply(new THREE.Matrix4().makeScale(sx, sy, sz))
        .multiply(new THREE.Matrix4().makeTranslation(-pivot.x, -pivot.y, -pivot.z));
      if (out) out.copy(m);
      return m;
    }

    // 单点完整形变：先按所选面做单侧拉伸（只拉一个面、对侧锚定），再做三轴/等比缩放、旋转、平移
    partPoint(id, t, pivot, q, px, py, pz, out) {
      let dx = px - pivot.x, dy = py - pivot.y, dz = pz - pivot.z;
      const half = id === 'custom' ? (this.region && this.region.size ? this.region.size : [0.060, 0.060, 0.060]) : this.partHalves()[id];
      if (half) {
        const fac = (amt, h) => Math.max(0.15, Math.min(4.0, 1 + ((Number(amt) || 0) / 1000) / Math.max(0.005, h)));
        if (dx >= 0 && t.sr) dx *= fac(t.sr, half[0]);
        else if (dx < 0 && t.sl) dx *= fac(t.sl, half[0]);
        if (dy >= 0 && t.su) dy *= fac(t.su, half[1]);
        else if (dy < 0 && t.sd) dy *= fac(t.sd, half[1]);
        if (dz >= 0 && t.sf) dz *= fac(t.sf, half[2]);
        else if (dz < 0 && t.sb) dz *= fac(t.sb, half[2]);
      }
      const s = t.s == null ? 1 : Math.max(0.2, Math.min(3, Number(t.s) || 1));
      const sx = s * Math.max(0.2, Math.min(3, t.sx == null ? 1 : (Number(t.sx) || 1)));
      const sy = s * Math.max(0.2, Math.min(3, t.sy == null ? 1 : (Number(t.sy) || 1)));
      const sz = s * Math.max(0.2, Math.min(3, t.sz == null ? 1 : (Number(t.sz) || 1)));
      dx *= sx; dy *= sy; dz *= sz;
      out.set(dx, dy, dz);
      if (q) out.applyQuaternion(q);
      out.x += pivot.x + (t.tx || 0) / 1000;
      out.y += pivot.y + (t.ty || 0) / 1000;
      out.z += pivot.z + (t.tz || 0) / 1000;
      return out;
    }

    /* ---------------- 九轴节点捏脸 + 任意区域涂抹选区 ---------------- */
    nodeStorageKey(spec, sign) {
      return spec.pair ? spec.id + (sign >= 0 ? '_L' : '_R') : spec.id;
    }

    nodeActive(t) {
      if (!t) return false;
      return NODE_AXES.some((a) => Math.abs((t[a.key] == null ? 50 : Number(t[a.key])) - 50) > 0.01) ||
        Math.abs((t.uni == null ? 50 : Number(t.uni)) - 50) > 0.01;
    }

    _nodeActiveNodes() {
      const store = this.sculptNodes || {};
      const out = [];
      for (let i = 0; i < SCULPT_NODES.length; i++) {
        const spec = SCULPT_NODES[i];
        const signs = spec.pair ? [1, -1] : [0];
        for (let si = 0; si < signs.length; si++) {
          const sign = signs[si];
          const key = this.nodeStorageKey(spec, sign);
          const vals = store[key];
          if (!vals || !this.nodeActive(vals)) continue;
          const g = (k) => {
            const n = Number(vals[k]);
            return isFinite(n) ? Math.max(0, Math.min(100, n)) : 50;
          };
          const v = (k) => (g(k) - 50) / 50;
          const sx = spec.pair ? sign : 1;
          const px = spec.c[0] * sx, py = spec.c[1], pz = spec.c[2];
          const sclX = Math.max(0.2, Math.min(2.6, (1 + v('scl_x') * 0.75) * (1 + v('uni') * 0.5)));
          const sclY = Math.max(0.2, Math.min(2.6, (1 + v('scl_y') * 0.75) * (1 + v('uni') * 0.5)));
          const sclZ = Math.max(0.2, Math.min(2.6, (1 + v('scl_z') * 0.75) * (1 + v('uni') * 0.5)));
          const e = new THREE.Euler(v('rot_x') * 30 * Math.PI / 180, v('rot_y') * 30 * Math.PI / 180, v('rot_z') * 30 * Math.PI / 180, 'XYZ');
          out.push({
            spec, key, sign: sx,
            pivot: new THREE.Vector3(px, py, pz),
            q: new THREE.Quaternion().setFromEuler(e),
            sx: sclX, sy: sclY, sz: sclZ,
            px: v('pos_x') * 0.012, py: v('pos_y') * 0.012, pz: v('pos_z') * 0.012
          });
        }
      }
      return out;
    }

    _nodePoint(nd, x, y, z, out) {
      const p = nd.pivot;
      const dx = (x - p.x) * nd.sx, dy = (y - p.y) * nd.sy, dz = (z - p.z) * nd.sz;
      out.set(dx, dy, dz).applyQuaternion(nd.q);
      out.x += p.x + nd.px;
      out.y += p.y + nd.py;
      out.z += p.z + nd.pz;
      return out;
    }

    _nodeSkinWeights(mesh, nd) {
      let map = this._nodeW.get(mesh);
      if (!map) { map = new Map(); this._nodeW.set(mesh, map); }
      let arr = map.get(nd.key);
      if (arr) return arr;
      const base = this._partBases && this._partBases.get(mesh);
      if (!base) return null;
      const n = base.length / 3;
      arr = new Float32Array(n);
      const c = nd.spec.c, r = nd.spec.r, sx = nd.spec.pair ? nd.sign : 1;
      const cx = c[0] * sx, cy = c[1], cz = c[2];
      const rx = r[0], ry = r[1], rz = r[2];
      const invx = 1 / rx, invy = 1 / ry, invz = 1 / rz;
      for (let i = 0; i < n; i++) {
        const i3 = i * 3;
        const a = (base[i3] - cx) * invx, b = (base[i3 + 1] - cy) * invy, cc = (base[i3 + 2] - cz) * invz;
        const d = Math.sqrt(a * a + b * b + cc * cc);
        if (d >= 1) continue;
        let t = (1 - d) / 0.35;
        t = t > 1 ? 1 : t;
        arr[i] = t * t * (3 - 2 * t);
      }
      map.set(nd.key, arr);
      return arr;
    }

    _nodeMeshWeight(kind, nd, x, y, z) {
      if (!kind) return 0;
      const side = x >= 0 ? 'L' : 'R';
      const id = nd.spec.id;
      const sameSide = !nd.spec.pair || nd.key.endsWith('_' + side);
      if (kind === 'brow') {
        if (!sameSide) return 0;
        if (id === 'BROW') return 1;
        if (id === 'BROW_BONE') return 0.25;
        return 0;
      }
      if (kind === 'lash') {
        if (!sameSide) return 0;
        if (id === 'LASH_UP') return y > 1.6995 ? 1 : 0;
        if (id === 'LASH_LOW') return y <= 1.6995 ? 1 : 0;
        if (id === 'EYE' || id === 'EYEBALL') return 0.35;
        return 0;
      }
      if (kind === 'eye') {
        if (!sameSide) return 0;
        if (id === 'EYEBALL') return 1;
        if (id === 'EYE') return 0.35;
        return 0;
      }
      if (kind === 'mouth') {
        return id === 'MOUTH' ? 1 : 0;
      }
      return 0;
    }

    setSculptNodes(map) {
      const out = {};
      if (map && typeof map === 'object') {
        Object.keys(map).forEach((k) => {
          const v = map[k];
          if (!v || typeof v !== 'object') return;
          const one = {};
          NODE_AXES.forEach((a) => {
            const n = Number(v[a.key]);
            one[a.key] = isFinite(n) ? Math.max(0, Math.min(100, n)) : 50;
          });
          const u = Number(v.uni);
          one.uni = isFinite(u) ? Math.max(0, Math.min(100, u)) : 50;
          if (this.nodeActive(one)) out[k] = one;
        });
      }
      this.sculptNodes = out;
      this.applyPartSculpt();
      this.applyHairVariant();
      return out;
    }

    setRegionDabs(dabs) {
      this.regionDabs = Array.isArray(dabs) ? dabs.filter((d) => d && isFinite(d.x) && isFinite(d.y) && isFinite(d.z)).map((d) => ({
        x: Number(d.x), y: Number(d.y), z: Number(d.z), r: Math.max(0.008, Math.min(0.25, Number(d.r) || 0.045))
      })) : [];
      this.invalidateCustom();
      this._updateSelMarkers();
      this.applyPartSculpt();
    }

    invalidateCustom() {
      this._customW.clear();
    }

    _customWeights(mesh) {
      if (!this.regionDabs || !this.regionDabs.length) return null;
      if (this._customW.has(mesh)) return this._customW.get(mesh);
      const base = this._partBases && this._partBases.get(mesh);
      if (!base) return null;
      const n = base.length / 3;
      const arr = new Float32Array(n);
      const dabs = this.regionDabs;
      for (let i = 0; i < n; i++) {
        const i3 = i * 3;
        const x = base[i3], y = base[i3 + 1], z = base[i3 + 2];
        let best = 0;
        for (let k = 0; k < dabs.length; k++) {
          const d = dabs[k];
          const dx = x - d.x, dy = y - d.y, dz = z - d.z;
          const dist2 = dx * dx + dy * dy + dz * dz;
          const r2 = d.r * d.r;
          if (dist2 >= r2) continue;
          const dist = Math.sqrt(dist2);
          const inner = d.r * 0.55;
          let t = dist <= inner ? 1 : (d.r - dist) / Math.max(1e-5, d.r - inner);
          t = t * t * (3 - 2 * t);
          if (t > best) best = t;
        }
        arr[i] = best;
      }
      this._customW.set(mesh, arr);
      return arr;
    }

    _updateSelMarkers() {
      if (!this.modelRoot) return;
      if (!this._selGroup) {
        this._selGroup = new THREE.Group();
        this._selGroup.name = 'region-selection';
        this.modelRoot.add(this._selGroup);
        this._selSphereGeo = new THREE.SphereGeometry(1, 10, 8);
        this._selMat = new THREE.MeshBasicMaterial({ color: 0x6df0b0, transparent: true, opacity: 0.24, depthWrite: false, wireframe: true });
      }
      const g = this._selGroup;
      while (g.children.length) g.remove(g.children[0]);
      const dabs = this.regionDabs || [];
      for (let i = 0; i < dabs.length; i++) {
        const d = dabs[i];
        const m = new THREE.Mesh(this._selSphereGeo, this._selMat);
        m.position.set(d.x, d.y, d.z);
        m.scale.setScalar(d.r * 0.82);
        m.renderOrder = 2;
        g.add(m);
      }
      g.visible = dabs.length > 0;
    }

    setSelectMode(on) {
      this.selectMode = !!on;
      if (this.canvas) this.canvas.style.cursor = this.selectMode ? 'crosshair' : '';
      if (!this.selectMode) this.applyPartSculpt();
      return this.selectMode;
    }

    selectAt(cx, cy, erase) {
      if (!this.body || !this.body.meshes || !this.camera || !this.canvas) return false;
      const now = performance.now();
      if (!erase && now - this._lastSelectAt < 24) return false;
      this._lastSelectAt = now;
      const rect = this.canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return false;
      const ndc = new THREE.Vector2(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1);
      const ray = new THREE.Raycaster();
      ray.setFromCamera(ndc, this.camera);
      const meshes = (this._partMeshes && this._partMeshes.all) || this.body.meshes;
      const hits = ray.intersectObjects(meshes, false);
      if (!hits.length) return false;
      if (this.modelRoot) this.modelRoot.updateMatrixWorld(true);
      const p = hits[0].point.clone();
      if (this.modelRoot) this.modelRoot.worldToLocal(p);
      const r = Math.max(0.01, Math.min(0.2, this.selectRadius || 0.045));
      if (erase) {
        this.regionDabs = (this.regionDabs || []).filter((d) => Math.hypot(d.x - p.x, d.y - p.y, d.z - p.z) > r * 1.15);
      } else {
        const dabs = this.regionDabs || (this.regionDabs = []);
        // 避免同一处反复叠点，同时限制最多 80 个笔触防止参数串过长
        const near = dabs.findIndex((d) => Math.hypot(d.x - p.x, d.y - p.y, d.z - p.z) < r * 0.28);
        const dab = { x: +p.x.toFixed(4), y: +p.y.toFixed(4), z: +p.z.toFixed(4), r: +r.toFixed(4) };
        if (near >= 0) dabs[near] = dab; else dabs.push(dab);
        if (dabs.length > 80) dabs.shift();
      }
      this.invalidateCustom();
      this._updateSelMarkers();
      if (this.onSelectionChange) this.onSelectionChange(this.regionDabs.length);
      return true;
    }

    clearRegionSelection() {
      this.regionDabs = [];
      this.invalidateCustom();
      this._updateSelMarkers();
      if (this.partTransforms && this.partTransforms.custom) {
        delete this.partTransforms.custom;
      }
      this.applyPartSculpt();
      if (this.onSelectionChange) this.onSelectionChange(0);
    }

    _smoothW(d, fade) {
      if (d >= 1) return 0;
      let t = (1 - d) / (fade || 0.35);
      t = Math.max(0, Math.min(1, t));
      return t * t * (3 - 2 * t);
    }

    _ellipW(x, y, z, cx, cy, cz, rx, ry, rz) {
      const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz;
      const d = Math.sqrt(a * a + b * b + c * c);
      return this._smoothW(d, 0.35);
    }

    _headFaceW(y) {
      let t = (y - 1.475) / 0.095;
      t = Math.max(0, Math.min(1, t));
      return t * t * (3 - 2 * t);
    }

    // 区域权重：所有连续皮肤网格都按原顶点坐标生成柔和的重量遮罩，避免接缝撕裂
    _regionWeight(id, x, y, z) {
      if (id === 'face') return this._headFaceW(y);
      if (id === 'nose') return this._ellipW(x, y, z, 0, 1.671, 0.100, 0.027, 0.040, 0.050);
      if (id === 'mouth') return this._ellipW(x, y, z, 0, 1.633, 0.085, 0.041, 0.021, 0.038);
      if (id === 'ear') {
        const cx = x >= 0 ? 0.086 : -0.086;
        return this._ellipW(x, y, z, cx, 1.700, 0.002, 0.032, 0.043, 0.052);
      }
      if (id === 'jaw') return this._ellipW(x, y, z, 0, 1.610, 0.040, 0.076, 0.034, 0.076);
      if (id === 'cheek') {
        const cx = x >= 0 ? 0.050 : -0.050;
        return this._ellipW(x, y, z, cx, 1.675, 0.070, 0.034, 0.040, 0.050);
      }
      if (id === 'forehead') return this._ellipW(x, y, z, 0, 1.736, 0.066, 0.066, 0.040, 0.050);
      return 0;
    }

    initPartSculpt() {
      if (!this.body || !this.body.meshes) return;
      const bases = new Map();
      const weights = new Map();
      const full = { brow: [], lash: [], eye: [], mouth: [] };
      const skin = [];
      const all = [];
      this.body.meshes.forEach((mesh) => {
        const g = mesh && mesh.geometry;
        if (!g || !g.attributes || !g.attributes.position) return;
        const p = g.attributes.position;
        const arr = new Float32Array(p.count * 3);
        for (let i = 0; i < p.count; i++) {
          arr[i * 3] = p.getX(i); arr[i * 3 + 1] = p.getY(i); arr[i * 3 + 2] = p.getZ(i);
        }
        bases.set(mesh, arr);
        all.push(mesh);
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        const names = mats.map((m) => (m && m.name) || '');
        const has = (re) => names.some((n) => re.test(n));
        if (has(/eyebrow|brow/i)) { full.brow.push(mesh); return; }
        if (has(/^jiemao$|lash/i)) { full.lash.push(mesh); return; }
        if (names.some((n) => /^eyes$/i.test(n) || n === '透明')) { full.eye.push(mesh); return; }
        if (has(/TONGUE|Teeth|Material_005/i)) { full.mouth.push(mesh); return; }
        if (names.some((n) => n === '皮肤')) {
          skin.push(mesh);
          const w = {};
          ['face', 'nose', 'mouth', 'ear', 'jaw', 'cheek', 'forehead'].forEach((id) => {
            const a = new Float32Array(p.count);
            for (let i = 0; i < p.count; i++) {
              const x = arr[i * 3], y = arr[i * 3 + 1], z = arr[i * 3 + 2];
              if (id === 'face') { a[i] = this._regionWeight('face', x, y, z); continue; }
              if (y < 1.56 || y > 1.82 || z < -0.02) continue;
              a[i] = this._regionWeight(id, x, y, z);
            }
            w[id] = a;
          });
          weights.set(mesh, w);
        }
      });
      this._partBases = bases;
      this._partWeights = weights;
      this._partMeshes = { full, skin, all };
      this._nodeW = new Map();
      this._customW = new Map();
      this.partPivots();
      this._updateSelMarkers();
    }

applyPartSculpt() {
      if (!this._partBases) this.initPartSculpt();
      if (!this._partBases || !this._partMeshes) return;
      const T = this.partTransforms || {};
      const piv = this.partPivots();
      const active = {};
      const qmap = {};
      ['brow', 'lash', 'eye', 'nose', 'mouth', 'ear', 'jaw', 'cheek', 'forehead', 'face'].forEach((id) => {
        if (!this.partActive(T[id])) return;
        active[id] = Object.assign(this.partDefaults(), T[id]);
        qmap[id] = this.partEulerQuat(active[id]);
      });
      // 自定义选区变换：以选区中心为轴心，支持平移/缩放/旋转/单面拉伸
      let custom = null;
      const ct = T.custom;
      const reg = this.region;
      if (this.partActive(ct) && reg) {
        const t = Object.assign(this.partDefaults(), ct);
        custom = { t, pivot: new THREE.Vector3(reg.center[0], reg.center[1], reg.center[2]), q: this.partEulerQuat(t) };
      }
      const hasCustom = !!custom;
      const nodes = this._nodeActiveNodes();
      const touched = new Set();
      const v = new THREE.Vector3();
      const applyFull = (mesh, id) => {
        const base = this._partBases.get(mesh);
        const g = mesh.geometry, p = g && g.attributes && g.attributes.position;
        if (!base || !p) return;
        const tf = active[id] || null;
        const ff = active.face || null;
        if (!tf && !ff && !hasCustom && !nodes.length) {
          for (let i = 0; i < p.count; i++) {
            const i3 = i * 3;
            p.setXYZ(i, base[i3], base[i3 + 1], base[i3 + 2]);
          }
        } else {
          const cwArr = hasCustom ? this._customWeights(mesh) : null;
          for (let i = 0; i < p.count; i++) {
            const i3 = i * 3;
            const px = base[i3], py = base[i3 + 1], pz = base[i3 + 2];
            let x = px, y = py, z = pz;
            if (tf) {
              this.partPoint(id, tf, piv[id], qmap[id], x, y, z, v);
              x = v.x; y = v.y; z = v.z;
            }
            if (ff) {
              this.partPoint('face', ff, piv.face, qmap.face, x, y, z, v);
              x = v.x; y = v.y; z = v.z;
            }
            if (hasCustom) {
              const w = cwArr ? cwArr[i] : 0;
              if (w > 0) {
                this.partPoint('custom', custom.t, custom.pivot, custom.q, x, y, z, v);
                x += (v.x - x) * w; y += (v.y - y) * w; z += (v.z - z) * w;
              }
            }
            for (let k = 0; k < nodes.length; k++) {
              const nd = nodes[k];
              const w = this._nodeMeshWeight(id, nd, px, py, pz);
              if (w <= 0) continue;
              this._nodePoint(nd, x, y, z, v);
              x += (v.x - x) * w; y += (v.y - y) * w; z += (v.z - z) * w;
            }
            p.setXYZ(i, x, y, z);
          }
        }
        p.needsUpdate = true;
        touched.add(mesh);
      };
      ['brow', 'lash', 'eye', 'mouth'].forEach((id) => {
        (this._partMeshes.full[id] || []).forEach((m) => applyFull(m, id));
      });
      // 连续脸部/身体皮肤：按部件权重叠加位移（先由基点算出每个部件的位移，再乘权重相加）
      const skinParts = ['forehead', 'cheek', 'ear', 'nose', 'mouth', 'jaw'].filter((id) => active[id]);
      const ff = active.face || null;
      (this._partMeshes.skin || []).forEach((mesh) => {
        const base = this._partBases.get(mesh);
        const wmap = this._partWeights.get(mesh);
        const g = mesh.geometry, p = g && g.attributes && g.attributes.position;
        if (!base || !wmap || !p) return;
        const wlists = skinParts.map((id) => wmap[id]);
        const fw = wmap.face;
        const cwArr = hasCustom ? this._customWeights(mesh) : null;
        const nodeW = nodes.length ? nodes.map((nd) => this._nodeSkinWeights(mesh, nd)) : null;
        for (let i = 0; i < p.count; i++) {
          const i3 = i * 3;
          const px = base[i3], py = base[i3 + 1], pz = base[i3 + 2];
          let x = px, y = py, z = pz;
          for (let k = 0; k < skinParts.length; k++) {
            const wl = wlists[k]; const w = wl ? wl[i] : 0;
            if (w <= 0) continue;
            this.partPoint(skinParts[k], active[skinParts[k]], piv[skinParts[k]], qmap[skinParts[k]], px, py, pz, v);
            x += (v.x - px) * w; y += (v.y - py) * w; z += (v.z - pz) * w;
          }
          if (ff && fw) {
            const w = fw[i];
            if (w > 0) {
              this.partPoint('face', ff, piv.face, qmap.face, x, y, z, v);
              x += (v.x - x) * w; y += (v.y - y) * w; z += (v.z - z) * w;
            }
          }
          if (hasCustom) {
            const w = cwArr ? cwArr[i] : 0;
            if (w > 0) {
              this.partPoint('custom', custom.t, custom.pivot, custom.q, x, y, z, v);
              x += (v.x - x) * w; y += (v.y - y) * w; z += (v.z - z) * w;
            }
          }
          if (nodeW) {
            for (let k = 0; k < nodes.length; k++) {
              const wl = nodeW[k];
              const w = wl ? wl[i] : 0;
              if (w <= 0) continue;
              this._nodePoint(nodes[k], x, y, z, v);
              x += (v.x - x) * w; y += (v.y - y) * w; z += (v.z - z) * w;
            }
          }
          p.setXYZ(i, x, y, z);
        }
        p.needsUpdate = true;
        touched.add(mesh);
      });
      // 眼睛独立虹膜层：把模型空间的眼部/头型/九轴眼球节点变换换算到 head 骨的局部空间
      const eyeNodes = nodes.filter((nd) => nd.spec.id === 'EYEBALL' || nd.spec.id === 'EYE');
      if ((active.eye || active.face || eyeNodes.length) && this.irisNodes && this.irisNodes.length && this._irisHeadRestInv && this._irisHeadRest) {
        let M0 = active.eye ? this.partMatrix(active.eye, piv.eye) : null;
        if (active.face) {
          const fm = this.partMatrix(active.face, piv.face);
          M0 = M0 ? new THREE.Matrix4().multiplyMatrices(fm, M0) : fm;
        }
        const baseIris = this._irisBase || [];
        if (baseIris.length === this.irisNodes.length) {
          baseIris.forEach((entry, idx) => {
            const n = this.irisNodes[idx];
            if (!n || !n.group) return;
            let M = M0 ? M0.clone() : null;
            if (eyeNodes.length) {
              const side = (entry.pos.x >= 0 ? '_L' : '_R');
              eyeNodes.forEach((nd) => {
                if (nd.spec.pair && !nd.key.endsWith(side)) return;
                const nm = new THREE.Matrix4()
                  .makeTranslation(nd.pivot.x + nd.px, nd.pivot.y + nd.py, nd.pivot.z + nd.pz)
                  .multiply(new THREE.Matrix4().makeRotationFromQuaternion(nd.q))
                  .multiply(new THREE.Matrix4().makeScale(nd.sx, nd.sy, nd.sz))
                  .multiply(new THREE.Matrix4().makeTranslation(-nd.pivot.x, -nd.pivot.y, -nd.pivot.z));
                M = M ? M.clone().multiply(nm) : nm;
              });
            }
            const local = new THREE.Matrix4().multiplyMatrices(this._irisHeadRestInv, M || new THREE.Matrix4()).multiply(this._irisHeadRest);
            const q = new THREE.Quaternion(), sc = new THREE.Vector3(), pos = new THREE.Vector3();
            local.decompose(pos, q, sc);
            const p2 = entry.pos.clone().applyMatrix4(local);
            n.group.position.copy(p2);
            n.group.quaternion.copy(q);
            n.group.scale.copy(sc);
          });
        }
      }
      touched.forEach((mesh) => {
        const g = mesh.geometry;
        if (g && g.computeBoundingBox) { g.computeBoundingBox(); g.computeBoundingSphere(); }
      });
      this.applyBodyTransform();
    }
    applyBodyTransform() {
      const root = this.modelRoot;
      if (!root || !this._rootBaseScale || !this._rootBasePos) return;
      const t = Object.assign(this.partDefaults(), (this.partTransforms || {}).body || {});
      if (this.customActive || !this.partActive(t)) {
        root.scale.copy(this._rootBaseScale);
        root.position.copy(this._rootBasePos);
        return;
      }
      const s = t.s == null ? 1 : Math.max(0.2, Math.min(3, Number(t.s) || 1));
      let sx = s * Math.max(0.2, Math.min(3, t.sx == null ? 1 : (Number(t.sx) || 1)));
      let sy = s * Math.max(0.2, Math.min(3, t.sy == null ? 1 : (Number(t.sy) || 1)));
      let sz = s * Math.max(0.2, Math.min(3, t.sz == null ? 1 : (Number(t.sz) || 1)));
      const f = (amt, span) => Math.max(0.1, Math.min(4, 1 + ((Number(amt) || 0) / 1000) / span));
      sx *= f((t.sl || 0) + (t.sr || 0), 0.36);
      sy *= f((t.su || 0) + (t.sd || 0), 1.72);
      sz *= f((t.sf || 0) + (t.sb || 0), 0.24);
      root.scale.set(this._rootBaseScale.x * sx, this._rootBaseScale.y * sy, this._rootBaseScale.z * sz);
      root.position.set(
        this._rootBasePos.x * sx + (t.tx || 0) / 1000,
        this._rootBasePos.y * sy + (t.ty || 0) / 1000,
        this._rootBasePos.z * sz + (t.tz || 0) / 1000
      );
      root.updateMatrixWorld(true);
    }

    setPartTransform(id, t) {
      if (!id) return null;
      const cur = Object.assign(this.partDefaults(), this.partTransforms[id] || {}, t || {});
      this.partTransforms[id] = cur;
      if (id === 'hair') this.applyHairVariant();
      else if (id === 'body') this.applyBodyTransform();
      else {
        this.applyPartSculpt();
        if (id === 'face') this.applyHairVariant();
      }
      return cur;
    }

    setPartTransforms(map) {
      const out = {};
      if (map && typeof map === 'object') {
        Object.keys(map).forEach((id) => {
          if (!map[id]) return;
          out[id] = Object.assign(this.partDefaults(), map[id]);
        });
      }
      this.partTransforms = out;
      this.applyPartSculpt();
      this.applyHairVariant();
      return out;
    }

    // 水光肌（皮肤油光/次表面感）：默认关闭；关闭时皮肤是纯哑光，不反灯光高光。
    // strength 0~1 只在开启时生效：控制高光强度（粗糙度 / 清漆层 / sheen / 环境反射）。
    applySkinSettings(on, strength) {
      this.sssEnabled = !!on;
      if (strength !== undefined && strength !== null) {
        const s = Number(strength);
        this.skinGloss = isNaN(s) ? 0.55 : clamp(s, 0, 1);
      }
      const k = this.sssEnabled ? clamp(this.skinGloss == null ? 0.55 : this.skinGloss, 0, 1) : 0;
      const root = this.modelRoot;
      if (!root) return;
      root.traverse((o) => {
        if (!o.isMesh && !o.isSkinnedMesh) return;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((m) => {
          if (!m || (m.name || '') !== '皮肤') return;
          // 关键：官方皮肤打包贴图 R=粗糙度，脸部数值只有 0.60~0.65；
          // 只把 roughnessFactor 设 1 仍会乘出 0.63 的粗糙度，手机灯光下就是一层油。
          // 关闭水光肌时直接把粗糙度贴图摘掉并归零高光，皮肤变成纯漫反射哑光；
          // 打开水光肌再恢复贴图，由强度控制光泽。
          if (k <= 0.0001) {
            if (m.roughnessMap) {
              if (!m.userData.skinRoughMap) m.userData.skinRoughMap = m.roughnessMap;
              m.roughnessMap = null;
            }
            if (m.metalnessMap) {
              if (!m.userData.skinMetalMap) m.userData.skinMetalMap = m.metalnessMap;
              m.metalnessMap = null;
            }
            m.roughness = 1.0;
            m.clearcoat = 0.0;
            m.clearcoatRoughness = 0.5;
            m.sheen = 0.0;
            m.envMapIntensity = 0.0;
            if (m.specularIntensity !== undefined) m.specularIntensity = 0.0;
            if (m.specularColor && m.specularColor.set) m.specularColor.set(0x000000);
            if (m.reflectivity !== undefined) m.reflectivity = 0.0;
            if (m.metalness !== undefined) m.metalness = 0;
          } else {
            if (!m.roughnessMap && m.userData.skinRoughMap) m.roughnessMap = m.userData.skinRoughMap;
            if (!m.metalnessMap && m.userData.skinMetalMap) m.metalnessMap = m.userData.skinMetalMap;
            m.roughness = 0.92 - 0.32 * k;
            m.clearcoat = 0.14 * k;
            m.clearcoatRoughness = 0.52 - 0.14 * k;
            m.sheen = 0.20 * k;
            if (m.sheenColor && m.sheenColor.set) m.sheenColor.set(0xffd2b8);
            m.sheenRoughness = 0.85;
            m.envMapIntensity = 0.55 * k;
            if (m.specularIntensity !== undefined) m.specularIntensity = 0.35 + 0.65 * k;
            if (m.specularColor && m.specularColor.set) m.specularColor.set(0xffffff);
            if (m.metalness !== undefined) m.metalness = 0;
          }
          m.needsUpdate = true;
        });
      });
    }

    // 自动降配：统计帧率，低于阈值就降一级（极致→高清→均衡→流畅），只降不升
    autoQualityTick(dt) {
      if (!this.autoQuality) return;
      this._fpsAcc += dt; this._fpsFrames++;
      this._fpsWindow += dt;
      if (this._fpsWindow < 2) return;
      const fps = this._fpsFrames / Math.max(0.001, this._fpsAcc);
      this._fpsAcc = 0; this._fpsFrames = 0; this._fpsWindow = 0;
      const order = ['ultra', 'high', 'mid', 'low'];
      const i = order.indexOf(this.quality);
      if (fps < 28 && i >= 0 && i < order.length - 1) {
        const next = order[i + 1];
        this.setQuality(next);
        this.log('自动降配 · 帧率 ' + fps.toFixed(1) + ' → 画质降至 ' + next, 'warn');
      }
      this._lastFps = fps;
    }

    // 皮肤/眼球用更贴近 UE 的着色：眼球加清漆高光（湿润角膜），皮肤加轻微 sheen（轮廓散射）
    upgradeBodyMaterials(mesh, kind) {
      if (kind !== 'body') return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const hasSkinMat = mats.some((mm) => mm && (mm.name || '') === '皮肤');
      const next = mats.map((m) => {
        if (!m) return m;
        const nm = m.name || '';
        const wantEye = /^eyes$/i.test(nm);
        const wantSkin = nm === '皮肤';
        const wantBrow = /eyebrow|brow/i.test(nm);
        const wantLash = /^jiemao$|lash/i.test(nm);
        if (wantBrow || wantLash) {
          // 眉毛 / 睫毛是极细的暗色 alpha 遮罩片：用不受灯光染色的 Basic 材质，
          // 避免被紫/蓝补光打成发紫的涂鸦条，手机和电脑渲染一致。
          const nb = new THREE.MeshBasicMaterial({
            color: m.color ? m.color.clone() : new THREE.Color(0x1a1512),
            map: m.map || null,
            alphaTest: 0.3,
            side: THREE.DoubleSide,
            transparent: false,
            depthWrite: true,
            depthTest: true
          });
          nb.name = nm;
          nb.fog = false;
          return nb;
        }
        if (!wantEye && !wantSkin) return m;
        try {
          const skinU = wantSkin ? {
            uSkinHue: { value: 0 }, uSkinSat: { value: 1 }, uSkinCon: { value: 1 },
            uSkinBri: { value: 1 }, uSkinWarm: { value: 0 }
          } : null;
          const p = new THREE.MeshPhysicalMaterial({
            color: m.color, map: m.map || null, normalMap: m.normalMap || null,
            roughnessMap: m.roughnessMap || null, metalnessMap: m.metalnessMap || null,
            aoMap: m.aoMap || null, alphaMap: m.alphaMap || null,
            // 官方贴图打包：R=粗糙度 G=金属度 B=AO（与 glTF 约定相反），在着色器里换回来
            onBeforeCompile: (shader) => {
              shader.fragmentShader = shader.fragmentShader
                .replace('texelRoughness.g', 'texelRoughness.r')
                .replace('texelMetalness.b', 'texelMetalness.g')
                .replace('texelOcclusion.r', 'texelOcclusion.b');
              if (wantSkin && skinU) {
                Object.keys(skinU).forEach((k) => { shader.uniforms[k] = skinU[k]; });
                shader.fragmentShader = shader.fragmentShader.replace(
                  'void main() {',
                  'uniform float uSkinHue;\nuniform float uSkinSat;\nuniform float uSkinCon;\nuniform float uSkinBri;\nuniform float uSkinWarm;\nvoid main() {'
                ).replace(
                  '#include <color_fragment>',
                  '#include <color_fragment>\n' +
                  'float skA = uSkinHue * 6.28318530718;\n' +
                  'vec3 skK = vec3(0.577350269);\n' +
                  'vec3 skC = diffuseColor.rgb;\n' +
                  'skC = skC * cos(skA) + cross(skK, skC) * sin(skA) + skK * dot(skK, skC) * (1.0 - cos(skA));\n' +
                  'skC += vec3(uSkinWarm * 0.055, uSkinWarm * 0.012, -uSkinWarm * 0.055);\n' +
                  'float skL = dot(skC, vec3(0.2126, 0.7152, 0.0722));\n' +
                  'skC = mix(vec3(skL), skC, uSkinSat);\n' +
                  'skC = (skC - 0.5) * uSkinCon + 0.5;\n' +
                  'skC *= uSkinBri;\n' +
                  'diffuseColor.rgb = clamp(skC, vec3(0.0), vec3(1.5));\n'
                );
              }
            },
            emissive: m.emissive || new THREE.Color(0x000000), emissiveMap: m.emissiveMap || null,
            emissiveIntensity: m.emissiveIntensity != null ? m.emissiveIntensity : 1,
            transparent: !!m.transparent, alphaTest: m.alphaTest || 0,
            side: m.side, depthWrite: m.depthWrite, opacity: m.opacity,
            envMapIntensity: wantEye ? 1.6 : 0.18,
            roughness: wantEye ? 0.12 : 0.9,
            // 皮肤默认纯哑光：clearcoat/sheen 都是 0，只有用户打开「水光肌」才按强度加
            metalness: 0.0,
            clearcoat: wantEye ? 1.0 : 0.0,
            clearcoatRoughness: wantEye ? 0.03 : 0.5,
            sheen: 0,
            sheenColor: new THREE.Color(0xffd2b8),
            sheenRoughness: 0.85
          });
          p.name = nm;
          if (wantSkin && skinU) {
            p.userData.skinU = skinU;
            p.userData.skinRoughMap = m.roughnessMap || null;
            p.userData.skinMetalMap = m.metalnessMap || null;
          }
          p.polygonOffset = m.polygonOffset;
          p.polygonOffsetFactor = m.polygonOffsetFactor;
          p.polygonOffsetUnits = m.polygonOffsetUnits;
          if (m.map) { m.map.encoding = THREE.sRGBEncoding; }
          if (m.normalMap) { m.normalMap.encoding = THREE.LinearEncoding; }
          return p;
        } catch (e) {
          return m;
        }
      });
      mesh.material = Array.isArray(mesh.material) ? next : next[0];
      if (hasSkinMat) this.applySkinGrade();
    }

    loadGLB(url) {
      if (this.cache[url]) return Promise.resolve(this.cache[url]);
      return new Promise((resolve, reject) => {
        const loader = new THREE.GLTFLoader();
        loader.load(url, (gltf) => {
          this.cache[url] = gltf;
          resolve(gltf);
        }, (xhr) => {
          if (xhr && xhr.total) this.progress(xhr.loaded / xhr.total, null);
        }, (err) => reject(err));
      });
    }

    prepare(scene, kind) {
      const bones = {};
      const base = {};
      const meshes = [];
      if (kind === 'body') {
        this._prepSkin = []; this._prepBrows = []; this._prepLashes = [];
        this.browMeshes = []; this.lashMeshes = [];
      }
      scene.updateMatrixWorld(true);
      scene.traverse((o) => {
        if (o.isBone) {
          bones[o.name] = o;
          base[o.name] = {
            q: o.quaternion.clone(),
            p: o.position.clone(),
            s: o.scale.clone()
          };
        }
        if (o.isMesh || o.isSkinnedMesh) {
          o.frustumCulled = false;
          o.castShadow = true;
          o.receiveShadow = false;
          if (kind === 'hair') {
            // 官方 hair1/hair2 导出时丢了发丝贴图（tex 0 imgs 0），只剩发束网格。
            // hair1 的「Material_001」是罩住整颗头的低模发壳（720 顶点），以前给它套 512 宽的程序贴图，
            // 手机上镜头一近就变成满脸粗笔触。这里和头皮一起隐藏，只留 3479 束真实发束网格「毛发」，
            // 并用细发丝贴图按它真正的 UV 单元 [0.482..0.717]×[0.068..0.621] 切丝。
            const mats0 = Array.isArray(o.material) ? o.material : [o.material];
            const nms = mats0.map((m) => (m && m.name) || '');
            if (nms.some((n) => /头皮|scalp/i.test(n) || n === 'Material_001')) {
              o.visible = false;
              o.castShadow = false;
              meshes.push(o);
              return;
            }
            o.castShadow = false; // 发丝 alpha 阴影在手机阴影贴图上会糊成一片黑块
            const toHair = (m) => {
              if (!m) return m;
              const nmName = m.name || '';
              const map = nmName === '毛发' ? this.clumpTexture() : this.strandTexture();
              const nm = new THREE.MeshBasicMaterial({
                map: map,
                color: new THREE.Color(0x14100e),
                alphaTest: 0.08,
                side: THREE.DoubleSide,
                transparent: false,
                opacity: 1,
                depthWrite: true,
                fog: false,
                toneMapped: false
              });
              nm.name = nmName;
              nm.userData.hairFx = true;
              nm.userData.hairMap = map;
              return nm;
            };
            o.material = Array.isArray(o.material) ? o.material.map(toHair) : toHair(o.material);
            meshes.push(o);
            return;
          }
          meshes.push(o);
          if (kind === 'hair') {
            const mats0 = Array.isArray(o.material) ? o.material : [o.material];
            if (mats0.some((m) => m && /头皮|scalp/i.test(m.name || ''))) {
              // 头皮盖片会像头盔一样盖住发丝，官方 UE 里由发丝材质遮住；这里直接隐藏盖片。
              o.visible = false;
            }
          }
          if (kind === 'body' && o.geometry) {
            const skinMats = Array.isArray(o.material) ? o.material : [o.material];
            const isSkin = skinMats.some((m) => m && (m.name || '') === '皮肤');
            const isBrow = skinMats.some((m) => m && /eyebrow/i.test(m.name || ''));
            const isLash = skinMats.some((m) => m && /^jiemao$|lash/i.test(m.name || ''));
            if (isSkin) {
              this.fixSkinMesh(o);
              // 只有留下的正位皮肤才参与“脸前表面深度网格”
              if (o.visible) this._prepSkin.push(o);
            }
            if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
            const gb = o.geometry.boundingBox;
            // 错位到眼睛高度的 Teeth 小片会把牙齿花纹投进眼睛，直接隐藏。
            if (skinMats.some((m) => m && /^Teeth$/i.test(m.name || '')) &&
                gb && gb.min.y > 1.68 && gb.max.y < 1.73) {
              o.visible = false;
            }
            // 眉毛 / 睫毛：实测 body.glb 里眉毛整片都埋在额前皮肤后面 1~10mm（被脸皮遮住，所以“不显示”），
            // 睫毛 68% 顶点也在眼睑皮肤里。统一由 fitFaceCards() 按皮肤前表面深度重新贴回表面。
            if (isBrow) {
              (this.browMeshes || (this.browMeshes = [])).push(o);
              this._prepBrows.push(o);
            }
            if (isLash) {
              (this.lashMeshes || (this.lashMeshes = [])).push(o);
              this._prepLashes.push(o);
            }
            if (isBrow || isLash) {
              o.visible = true;
              o.renderOrder = isBrow ? 4 : 3;
            }
            this.upgradeBodyMaterials(o, kind);
            if (isBrow || isLash) {
              const mm = Array.isArray(o.material) ? o.material[0] : o.material;
              if (mm && mm.map) {
                if (isBrow) this._browAtlas = mm.map;
                if (isLash) this._lashAtlas = mm.map;
              }
            }
            if (gb && gb.max.z > 0.18 && gb.min.y > 0.82 && gb.max.y < 1.12 && gb.max.x < 0.08) {
              (this.genitalMeshes || (this.genitalMeshes = [])).push(o);
            }
          }
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          mats.forEach((m) => {
            if (!m) return;
            if (m.map) m.map.encoding = THREE.sRGBEncoding;
            if ((m.name || '') === 'eyes' && m.map && !this._eyeAtlas) this._eyeAtlas = m.map;
            if (m.emissiveMap) m.emissiveMap.encoding = THREE.sRGBEncoding;
            if ((m.name || '') === '透明') {
              // 角膜层在 UE 里是近透明；GLB 导出的 alpha=1 会变成白膜盖住虹膜。
              m.transparent = true;
              m.opacity = 0.035;
              m.depthWrite = false;
            }
            if (m.transparent || m.alphaTest > 0) {
              m.side = THREE.DoubleSide;
              m.depthWrite = m.alphaTest > 0 ? true : false;
            } else {
              // 官方模型部分面是反向绕序，单面会被背面剔除；统一双面保证不出现“空人物”
              m.side = THREE.DoubleSide;
            }
            const mn = (m.name || '').toLowerCase();
            if (kind === 'body' && (mn.indexOf('eyebrow') >= 0 || mn.indexOf('brow') >= 0 || mn === 'jiemao')) {
              // 眉毛/睫毛是极细的 alpha 遮罩面片：2048 贴图开 mipmap 后 alpha 被平均到阈值以下，
              // 正常镜头距离会把整片裁掉，所以关 mipmap、用各向异性线性采样。
              m.alphaTest = 0.3;
              m.transparent = false;
              m.depthWrite = true;
              m.side = THREE.DoubleSide;
              m.polygonOffset = true;
              m.polygonOffsetFactor = -2;
              m.polygonOffsetUnits = -4;
              m.depthTest = true;
              m.depthFunc = THREE.LessEqualDepth;
              if (m.map) {
                m.map.generateMipmaps = false;
                m.map.minFilter = THREE.LinearFilter;
                m.map.magFilter = THREE.LinearFilter;
                m.map.anisotropy = 8;
                m.map.needsUpdate = true;
              }
            }
            if ((m.name || '') === '皮肤') {
              // 原版皮肤是横向三格 UDIM 图集（6144×2048），UV 是 0–3。
              // 不设 repeat 1/3 会把腿/肩/颈的 UV 采到别的色块上，皮肤发花发红。
              ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap'].forEach((k) => {
                const t = m[k];
                // UDIM 三格图集开 mipmap 会跨格混合，脖子/锁骨那块红就是串色
                if (t) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; }
                if (!t) return;
                t.wrapS = THREE.ClampToEdgeWrapping;
                t.wrapT = THREE.ClampToEdgeWrapping;
                t.repeat.set(1 / 3, 1);
                t.offset.set(0, 0);
                t.anisotropy = 8;
                t.needsUpdate = true;
              });
              // 保留原版法线细节；UE 法线是绿通道向下的 DirectX 约定，
              // three.js 用 OpenGL 约定，翻转 Y 才不会在锁骨/肩胛浮出脏条纹。
              if (m.normalMap) {
                m.normalMap.generateMipmaps = true;
                m.normalMap.minFilter = THREE.LinearMipmapLinearFilter;
                m.normalScale = new THREE.Vector2(0.62, -0.62);
              }
              m.metalness = 0;
              m.roughness = m.roughness == null ? 0.66 : Math.min(0.9, Math.max(0.5, m.roughness));
            }
            m.needsUpdate = true;
          });
          if (kind === 'body' && o.morphTargetDictionary) {
            this.morphMeshes.push({ mesh: o, dict: o.morphTargetDictionary });
            Object.keys(o.morphTargetDictionary).forEach((n) => this.morphNames.add(n));
          }
        }
      });
      if (kind === 'body') this.fitFaceCards();
      return { scene, bones, base, meshes };
    }

    // 眉毛 / 睫毛改为程序化「根根分明」立体毛丝：
    // 官方 GLB 的眉毛只有两小片 13mm 宽的平面（所以看起来像小圆片），睫毛整体在眼球下方；
    // 这里按脸部皮肤真实深度采样，重建为沿眉弓 / 眼眶边缘生长的独立毛丝条带，
    // 绑定到官方眉毛 / 眼睑骨骼上，眨眼和表情照常跟随，不动官方骨骼与动画数据。
    fitFaceCards() {
      const skin = this._prepSkin || [];
      const brows = this._prepBrows || [];
      const lashes = this._prepLashes || [];
      const cell = 0.0015;
      const grid = new Map();
      const key = (ix, iy) => ix * 16384 + iy;
      const putZ = (ix, iy, z) => {
        if (z < 0.025) return;
        const k = key(ix, iy);
        const cur = grid.get(k);
        if (cur === undefined || z > cur) grid.set(k, z);
      };
      // 以前只把皮肤顶点丢进 1.5mm 网格，额头/眉弓顶点稀疏的地方大片空网格会退回写死的 z=0.094，
      // 导致眉睫有的贴在脸上、有的悬空 1cm。这里直接把皮肤三角面在 XY 平面光栅化并插值 z，
      // 得到连续、贴脸的“正面皮肤深度图”。
      skin.forEach((m) => {
        const g = m.geometry;
        if (!g || !g.attributes || !g.attributes.position) return;
        const p = g.attributes.position;
        const idx = g.index;
        const count = idx ? idx.count : p.count;
        const triCount = Math.floor(count / 3);
        const gi = (k) => (idx ? idx.getX(k) : k);
        for (let t = 0; t < triCount; t++) {
          const a = gi(t * 3), b = gi(t * 3 + 1), c = gi(t * 3 + 2);
          const ax = p.getX(a), ay = p.getY(a), az = p.getZ(a);
          const bx = p.getX(b), by = p.getY(b), bz = p.getZ(b);
          const cx = p.getX(c), cy = p.getY(c), cz = p.getZ(c);
          if (Math.max(ay, by, cy) < 1.60 || Math.min(ay, by, cy) > 1.80) continue;
          if (Math.max(az, bz, cz) < 0.025) continue;
          const minX = Math.min(ax, bx, cx), maxX = Math.max(ax, bx, cx);
          const minY = Math.min(ay, by, cy), maxY = Math.max(ay, by, cy);
          const den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
          if (Math.abs(den) < 1e-12) continue;
          const ix0 = Math.round(minX / cell), ix1 = Math.round(maxX / cell);
          const iy0 = Math.round(minY / cell), iy1 = Math.round(maxY / cell);
          for (let ix = ix0; ix <= ix1; ix++) {
            const x = ix * cell;
            for (let iy = iy0; iy <= iy1; iy++) {
              const y = iy * cell;
              const w1 = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / den;
              const w2 = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / den;
              const w3 = 1 - w1 - w2;
              if (w1 < -0.08 || w2 < -0.08 || w3 < -0.08) continue;
              const z = w1 * az + w2 * bz + w3 * cz;
              putZ(ix, iy, z);
            }
          }
        }
      });
      const skinZ = (x, y) => {
        const ix = Math.round(x / cell), iy = Math.round(y / cell);
        const direct = grid.get(key(ix, iy));
        if (direct !== undefined) {
          // 取邻域最大深度（不是平均）：平均值会被网格台阶拉低 ~5mm，导致眉丝整片埋进额头皮肤后面看不见
          let best = direct;
          const l = grid.get(key(ix - 1, iy)), r = grid.get(key(ix + 1, iy));
          const u = grid.get(key(ix, iy + 1)), d = grid.get(key(ix, iy - 1));
          if (l !== undefined && l > best) best = l; if (r !== undefined && r > best) best = r;
          if (u !== undefined && u > best) best = u; if (d !== undefined && d > best) best = d;
          return best;
        }
        // 眼洞/网格边缘：向最近的一圈找已有深度（不取最大值，避免被鼻梁/眉骨拉高）
        for (let r = 1; r <= 5; r++) {
          let best = null, bd = 1e9;
          for (let dx = -r; dx <= r; dx++) {
            for (let dy = -r; dy <= r; dy++) {
              if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
              const v = grid.get(key(ix + dx, iy + dy));
              if (v !== undefined) {
                const dd = dx * dx + dy * dy;
                if (dd < bd) { bd = dd; best = v; }
              }
            }
          }
          if (best !== null) return best;
        }
        return null;
      };
      this._faceZAt = skinZ;
      // 记录脸部皮肤主网格（后面用来把捏脸/morph 的位移同步到眉毛、睫毛、头发）
      try {
        let bestSkin = null, bestN = -1;
        skin.forEach((m) => {
          const n = m && m.geometry && m.geometry.attributes && m.geometry.attributes.position ? m.geometry.attributes.position.count : 0;
          if (n > bestN) { bestN = n; bestSkin = m; }
        });
        this._faceSkinMesh = bestSkin;
      } catch (e) {}
      if (grid.size) {
        brows.forEach((m) => this.rebuildOfficialBrow(m, skinZ));
        lashes.forEach((m) => this.rebuildOfficialLash(m, skinZ));
        this.log('官方眉毛/睫毛贴图已贴合眉弓与眼睑（保留官方原图质感，随表情/捏脸联动）');
      }
      this._prepSkin = null; this._prepBrows = null; this._prepLashes = null;
    }

    // ===== v3 官方眉毛 / 睫毛：使用 body_morph.glb 内嵌的官方原版贴图，铺在贴肤曲面上 =====
    _installOfficialFaceCard(mesh, pos, uv, idx, boneOf, kind) {
      const old = mesh.geometry;
      const oldMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      let map = null;
      oldMats.forEach((m) => { if (m && m.map && !map) map = m.map; });
      const count = pos.length / 3;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      const si = new Uint16Array(count * 4);
      const sw = new Float32Array(count * 4);
      for (let i = 0; i < count; i++) {
        const bi = boneOf ? boneOf(i) : 0;
        si[i * 4] = Math.max(0, bi);
        sw[i * 4] = 1;
      }
      geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
      geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      geo.computeBoundingBox();
      geo.computeBoundingSphere();
      mesh.geometry = geo;
      mesh.morphTargetInfluences = [];
      mesh.morphTargetDictionary = {};
      mesh.frustumCulled = false;
      mesh.renderOrder = kind === 'brow' ? 5 : 4;
      const col = new THREE.Color(kind === 'brow' ? (this.colors.brow || '#171210') : (this.colors.lash || '#141014'));
      if (kind === 'brow') col.multiplyScalar(0.72);
      const nm = new THREE.MeshBasicMaterial({
        map: map || null,
        color: col,
        alphaTest: 0.07,
        side: THREE.DoubleSide,
        transparent: false,
        depthWrite: true,
        depthTest: true,
        vertexColors: false,
        fog: false,
        toneMapped: false
      });
      nm.name = kind === 'brow' ? 'ling_eyebrow' : 'jiemao';
      nm.polygonOffset = true;
      nm.polygonOffsetFactor = -4;
      nm.polygonOffsetUnits = -8;
      if (map) {
        map.encoding = THREE.sRGBEncoding;
        map.minFilter = THREE.LinearFilter;
        map.magFilter = THREE.LinearFilter;
        map.generateMipmaps = false;
        map.needsUpdate = true;
      }
      mesh.material = nm;
      mesh.userData.v3card = kind;
      mesh.userData.v3map = map;
      if (old && old !== geo && old.dispose) { try { old.dispose(); } catch (e) { /* keep */ } }
    }

    rebuildOfficialBrow(mesh, skinZ) {
      const pos = [], uv = [], idx = [];
      const cols = 18, rows = 4, layers = 2;
      [-1, 1].forEach((side) => {
        for (let layer = 0; layer < layers; layer++) {
          const base = pos.length / 3;
          for (let c = 0; c <= cols; c++) {
            const t = c / cols;
            const x = side * (0.0105 + 0.0488 * t);
            // 自然眉弓：眉头低 → 眉峰抬起 → 眉尾略降，两端收尖
            const yc = 1.7124 + 0.0056 * Math.sin(Math.PI * Math.pow(t, 0.78)) - 0.0010 * t;
            const taper = Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(t, 0.92))), 0.42);
            const halfH = (0.0056 * taper + 0.00035) * (1 - 0.20 * t);
            for (let r = 0; r <= rows; r++) {
              const s = r / rows;
              const y = yc + (s * 2 - 1) * halfH + (layer ? 0.00025 : -0.00015);
              const sz = skinZ(x, y);
              const z = (sz == null ? 0.094 : sz) + 0.0021 + 0.00065 * Math.sin(Math.PI * s) + layer * 0.00028;
              pos.push(x, y, z);
              const u0 = side > 0 ? t : (1 - t);
              const texU = 0.188 + 0.194 * u0 + (layer ? 0.018 : -0.012);
              const texV = 0.885 - 0.800 * s + (layer ? -0.025 : 0.012);
              uv.push(texU, texV);
            }
          }
          for (let c = 0; c < cols; c++) {
            for (let r = 0; r < rows; r++) {
              const a = base + c * (rows + 1) + r;
              const b = a + rows + 1;
              idx.push(a, a + 1, b, b, a + 1, b + 1);
            }
          }
        }
      });
      const headIdx = this._boneIndex(mesh, ['head', 'Head']);
      const browL = this._boneIndex(mesh, ['c_eyebrow_full_l', 'c_eye_l']);
      const browR = this._boneIndex(mesh, ['c_eyebrow_full_r', 'c_eye_r']);
      this._installOfficialFaceCard(mesh, pos, uv, idx, (i) => {
        const x = pos[i * 3];
        const bi = x >= 0 ? browL : browR;
        return bi >= 0 ? bi : headIdx;
      }, 'brow');
    }

    rebuildOfficialLash(mesh, skinZ) {
      const pos = [], uv = [], idx = [];
      const cols = 18, rows = 3;
      const EYE_CX = 0.0330, EYE_CY = 1.6998, EYE_RX = 0.0130, EYE_RY = 0.0051;
      [-1, 1].forEach((side) => {
        const topL = this._boneIndex(mesh, [side > 0 ? 'eyelid_top_l' : 'eyelid_top_r']);
          // 上睑根部的深色睫毛线（取官方睫毛贴图根部密集区）
        const base3 = pos.length / 3;
        for (let c = 0; c <= cols; c++) {
          const t = c / cols;
          const u = -0.93 + 1.90 * t;
          const arch = Math.sqrt(Math.max(0, 1 - Math.min(1, u * u)));
          const rootX = side * (EYE_CX + u * EYE_RX * 0.985);
          const rootY = EYE_CY + EYE_RY * arch * 0.985 + 0.00022 * u;
          const sz = skinZ(rootX, rootY);
          const rz = (sz == null ? 0.0825 : sz) + 0.0012;
          const thick = 0.0011 + 0.0008 * arch + 0.0006 * Math.max(0, u);
          for (let r = 0; r <= 1; r++) {
            pos.push(rootX, rootY + (r ? thick : -0.00025), rz + (r ? 0.00065 : 0.0001));
            uv.push(0.022 + 0.045 * r, side > 0 ? (0.04 + 0.92 * t) : (0.96 - 0.92 * t));
          }
        }
        for (let c = 0; c < cols; c++) {
          const a = base3 + c * 2;
          idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
        }
      const headIdx = this._boneIndex(mesh, ['head', 'Head']);
        const base = pos.length / 3;
        for (let c = 0; c <= cols; c++) {
          const t = c / cols;
          const u = -0.94 + 1.90 * t;
          const arch = Math.sqrt(Math.max(0, 1 - Math.min(1, u * u)));
          const rootX = side * (EYE_CX + u * EYE_RX * 0.985);
          const rootY = EYE_CY + EYE_RY * arch * 0.98 + 0.00025 * u;
          const sz = skinZ(rootX, rootY);
          const rootZ = (sz == null ? 0.0825 : sz) + 0.0011;
          const len = 0.0056 + 0.0026 * arch + 0.0017 * Math.max(0, u);
          for (let r = 0; r <= rows; r++) {
            const s = r / rows;
            const x = rootX - side * 0.0014 * s * (0.4 + 0.6 * Math.max(0, u));
            const y = rootY + len * s * (0.82 + 0.20 * arch);
            const z = rootZ + 0.0032 * Math.pow(s, 1.4) + 0.0005 * s;
            pos.push(x, y, z);
            const texU = 0.018 + 0.255 * s;
            const texV = side > 0 ? (0.04 + 0.92 * t) : (0.96 - 0.92 * t);
            uv.push(texU, texV);
          }
        }
        for (let c = 0; c < cols; c++) {
          for (let r = 0; r < rows; r++) {
            const a = base + c * (rows + 1) + r;
            const b = a + rows + 1;
            idx.push(a, a + 1, b, b, a + 1, b + 1);
          }
        }
        // 下睫毛：更淡更短，沿用官方贴图右下区域
        const base2 = pos.length / 3;
        for (let c = 0; c <= 14; c++) {
          const t = c / 14;
          const u = -0.82 + 1.64 * t;
          const arch = Math.sqrt(Math.max(0, 1 - Math.min(1, u * u)));
          const rootX = side * (EYE_CX + u * EYE_RX * 0.97);
          const rootY = EYE_CY - EYE_RY * arch * 0.96 + 0.00015 * u;
          const sz = skinZ(rootX, rootY);
          const rootZ = (sz == null ? 0.0825 : sz) + 0.0009;
          const len = 0.0022 + 0.0012 * arch;
          for (let r = 0; r <= 2; r++) {
            const s = r / 2;
            pos.push(rootX, rootY - len * s, rootZ + 0.0012 * s);
            uv.push(0.725 + 0.225 * s, side > 0 ? (0.05 + 0.90 * t) : (0.95 - 0.90 * t));
          }
        }
        for (let c = 0; c < 14; c++) {
          for (let r = 0; r < 2; r++) {
            const a = base2 + c * 3 + r;
            const b = a + 3;
            idx.push(a, b, a + 1, b, b + 1, a + 1);
          }
        }
      });
      const headIdx = this._boneIndex(mesh, ['head', 'Head']);
      const topL = this._boneIndex(mesh, ['eyelid_top_l']);
      const topR = this._boneIndex(mesh, ['eyelid_top_r']);
      this._installOfficialFaceCard(mesh, pos, uv, idx, (i) => {
        // 前 2*19*(rows+1) 顶点是上睫毛，按左右绑到眼睑骨；其余绑头骨
        const x = pos[i * 3];
        const bi = x >= 0 ? topL : topR;
        return bi >= 0 ? bi : headIdx;
      }, 'lash');
    }

    _boneIndex(mesh, names) {
      const sk = mesh && mesh.skeleton;
      if (!sk || !sk.bones) return -1;
      for (let i = 0; i < sk.bones.length; i++) {
        const n = sk.bones[i] && sk.bones[i].name;
        if (names.indexOf(n) >= 0) return i;
      }
      return -1;
    }

    _installFaceGeometry(mesh, pos, col, idx, skinIndexDefault) {
      const count = pos.length / 3;
      const old = mesh.geometry;
      const geo = new THREE.BufferGeometry();
      // 官方 GLB 的 morph target 是相对位移（GLTFLoader 会把旧几何的 morphTargetsRelative 设为 true）。
      // 新眉睫几何虽然把 36 个 morph 目标清零，但如果不继承这个标记，three.js 会按“绝对 morph”计算
      // morphTargetBaseInfluence = 1 - Σ权重；默认捏脸权重总和 > 1，会把整片眉睫乘成负数而完全消失。
      geo.morphTargetsRelative = true;
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(count * 2), 2));
      const si = new Uint16Array(count * 4);
      const sw = new Float32Array(count * 4);
      const boneOf = mesh.userData.faceBoneOf || null;
      for (let i = 0; i < count; i++) {
        let bi = skinIndexDefault;
        if (boneOf) bi = boneOf(i);
        si[i * 4] = bi < 0 ? 0 : bi;
        sw[i * 4] = 1;
      }
      geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
      geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      geo.computeBoundingBox();
      geo.computeBoundingSphere();
      // 原来眉毛/睫毛带 36 个表情/捏脸 morph 目标；新毛丝几何拓扑不同，morph 目标清零保留名字，
      // 驱动仍然走官方眉毛 / 眼睑骨骼，不改变官方表情数据。
      const dict = mesh.morphTargetDictionary || {};
      const names = Object.keys(dict);
      if (names.length) {
        geo.morphAttributes.position = [];
        for (let i = 0; i < names.length; i++) {
          geo.morphAttributes.position.push(new THREE.Float32BufferAttribute(new Float32Array(count * 3), 3));
        }
        mesh.morphTargetInfluences = new Array(names.length).fill(0);
      }
      mesh.geometry = geo;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => {
        if (!m) return;
        m.map = null;
        m.alphaMap = null;
        m.alphaTest = 0;
        m.transparent = false;
        m.opacity = 1;
        m.depthWrite = true;
        m.depthTest = true;
        m.side = THREE.DoubleSide;
        m.vertexColors = true;
        m.polygonOffset = true;
        m.polygonOffsetFactor = -2;
        m.polygonOffsetUnits = -4;
        m.needsUpdate = true;
      });
      if (old && old !== geo && old.dispose) {
        try { old.dispose(); } catch (e) { /* keep */ }
      }
    }

    _ribbonAdd(pos, col, idx, pts, colors) {
      // pts: [[x,y,z],...] 每条毛丝沿长度的 2 个边缘顶点交替排列 [左,右,左,右...]
      const start = pos.length / 3;
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        pos.push(p[0], p[1], p[2]);
        const sh = colors[i];
        col.push(sh, sh, sh);
        if (i > 0 && i % 2 === 1 && i + 2 < pts.length) {
          const a = start + i - 1; // 上一段左
          const b = start + i;     // 上一段右
          const c = start + i + 1; // 当前段左
          const d = start + i + 2; // 当前段右
          idx.push(a, b, c, b, d, c);
        }
      }
    }

    rebuildBrowMesh(mesh, skinZ) {
      const pos = [], col = [], idx = [];
      let seed = 20261217;
      const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
      const addStrand = (side, rootX, rootY, ang, len, w0, w1, shade, bend) => {
        const segs = 5;
        const dx = Math.cos(ang), dy = Math.sin(ang);
        const nx = -dy, ny = dx;
        const pts = [], colors = [];
        const sz0 = skinZ(rootX, rootY);
        const z0 = (sz0 == null ? 0.094 : sz0) + 0.0037;
        for (let k = 0; k <= segs; k++) {
          const u = k / segs;
          const px = rootX + dx * len * u + bend * u * u;
          const py = rootY + dy * len * u + 0.00014 * Math.sin(Math.PI * u);
          const sz = skinZ(px, py);
          let pz = (sz == null ? z0 : sz + 0.0036) + 0.00042 * Math.sin(Math.PI * u);
          if (pz < z0 + 0.0002 * u) pz = z0 + 0.0002 * u;
          const w = w0 + (w1 - w0) * Math.pow(u, 0.78);
          const vx = nx * w, vy = ny * w;
          pts.push([px - vx, py - vy, pz], [px + vx, py + vy, pz]);
          const sh = shade * (0.66 + 0.40 * u);
          colors.push(sh, sh);
        }
        this._ribbonAdd(pos, col, idx, pts, colors);
      };
      [-1, 1].forEach((side) => {
        // v2.0 眉形：眉头略微压低、眉腰至眉峰抬起、眉尾顺眉弓自然收细；贴肤 3.7mm，避免悬空或像贴纸。
        const N = 124;
        for (let i = 0; i < N; i++) {
          const t = Math.max(0.006, Math.min(0.994, (i + 0.5 + (rnd() - 0.5) * 0.7) / N));
          const xc = side * (0.0126 + 0.0402 * t);
          const yc = 1.7172 + 0.0082 * Math.sin(Math.PI * Math.pow(t, 0.78)) + 0.0004 * t;
          const halfH = (0.00255 * (1 - 0.64 * t) + 0.00016) * (0.76 + 0.36 * Math.sin(Math.PI * t));
          const rootX = xc + side * (rnd() - 0.5) * 0.0016;
          const rootY = yc + (rnd() * 2 - 1) * halfH;
          const angDeg = 82 - 72 * Math.pow(t, 0.88) + (rnd() - 0.5) * 11;
          let ang = angDeg * Math.PI / 180;
          if (side < 0) ang = Math.PI - ang;
          const baseLen = 0.0040 + 0.0024 * Math.sin(Math.PI * Math.min(1, t * 1.08));
          const len = baseLen * (0.78 + 0.40 * rnd());
          const bend = side * (0.00018 + 0.00085 * t) * (0.4 + rnd());
          const w0 = 0.000135 + 0.00006 * rnd();
          const shade = 0.60 + 0.36 * rnd();
          addStrand(side, rootX, rootY, ang, len, w0, 0.000035, shade, bend);
        }
        // 眉头绒毛 + 下缘碎毛：增加毛流层次，边缘不再像齐刷刷的贴片
        for (let i = 0; i < 34; i++) {
          const t = 0.01 + rnd() * 0.34;
          const xc = side * (0.0126 + 0.0402 * t);
          const yc = 1.7172 + 0.0082 * Math.sin(Math.PI * Math.pow(t, 0.78)) + 0.0004 * t;
          const halfH = (0.00255 * (1 - 0.64 * t) + 0.00016) * (0.76 + 0.36 * Math.sin(Math.PI * t));
          const rootX = xc + side * (rnd() - 0.5) * 0.0012;
          const rootY = yc + halfH * (0.25 + 0.55 * rnd());
          let ang = (86 - 46 * t + (rnd() - 0.5) * 14) * Math.PI / 180;
          if (side < 0) ang = Math.PI - ang;
          addStrand(side, rootX, rootY, ang, 0.0022 + 0.0018 * rnd(), 0.00012, 0.00003, 0.48 + 0.22 * rnd(), side * 0.00025);
        }
        for (let i = 0; i < 26; i++) {
          const t = 0.05 + rnd() * 0.88;
          const xc = side * (0.0126 + 0.0402 * t);
          const yc = 1.7172 + 0.0082 * Math.sin(Math.PI * Math.pow(t, 0.78)) + 0.0004 * t;
          const halfH = (0.00255 * (1 - 0.64 * t) + 0.00016) * (0.76 + 0.36 * Math.sin(Math.PI * t));
          const rootX = xc + side * (rnd() - 0.5) * 0.0012;
          const rootY = yc - halfH * (0.55 + 0.35 * rnd());
          let ang = (64 - 42 * t + (rnd() - 0.5) * 14) * Math.PI / 180;
          if (side < 0) ang = Math.PI - ang;
          addStrand(side, rootX, rootY, ang, 0.0020 + 0.0018 * rnd(), 0.00012, 0.00003, 0.46 + 0.22 * rnd(), side * 0.00035);
        }
      });
      const headIdx = this._boneIndex(mesh, ['head', 'Head']);
      const browL = this._boneIndex(mesh, ['c_eyebrow_full_l']);
      const browR = this._boneIndex(mesh, ['c_eyebrow_full_r']);
      mesh.userData.faceBoneOf = (i) => {
        const x = pos[i * 3];
        const idxB = x >= 0 ? browL : browR;
        return idxB >= 0 ? idxB : headIdx;
      };
      this._installFaceGeometry(mesh, pos, col, idx, headIdx);
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const bc = new THREE.Color(this.colors.brow || '#171210');
      if (bc.r + bc.g + bc.b < 0.02) bc.set('#171210');
      // 反照率压低：五盏强光下仍保持深棕黑，不被染成灰蓝
      const bcol = bc.clone().multiplyScalar(0.28);
      mats.forEach((m) => { if (m) { m.color.copy(bcol); m.roughness = 0.95; m.metalness = 0; if ('envMapIntensity' in m) m.envMapIntensity = 0; m.needsUpdate = true; } });
      mesh.visible = true;
      mesh.frustumCulled = false;
      mesh.renderOrder = 5;
    }

rebuildLashMesh(mesh, skinZ) {
      const pos = [], col = [], idx = [];
      let seed = 20261218;
      const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
      // 官方真实眼洞边界（从脸部皮肤网格测量）：左右眼各自范围 |x| 0.020..0.046、
      // y 1.6947..1.7049，中心约 (|x|=0.0330, y=1.6998)，半宽 13.0mm、半高 5.1mm。
      // 之前按 cx=0.0306 / y0=1.7028 重建，上睫毛根在眼眶上方 6mm、下睫毛落在眼球里，位置本身就不对。
      const EYE_CX = 0.0330, EYE_CY = 1.6998, EYE_RX = 0.0130, EYE_RY = 0.0051;
      const topL = this._boneIndex(mesh, ['eyelid_top_l']);
      const topR = this._boneIndex(mesh, ['eyelid_top_r']);
      const botL = this._boneIndex(mesh, ['eyelid_bot_l']);
      const botR = this._boneIndex(mesh, ['eyelid_bot_r']);
      const headIdx = this._boneIndex(mesh, ['head', 'Head']);
      const boneSeq = [];
      const addLash = (side, upper, rootX, rootY, dx, dy, len, curlX, curlY, w0, zFwd, shade) => {
        const segs = upper ? 5 : 3;
        const sideName = side > 0 ? 'l' : 'r';
        let bi = upper ? (sideName === 'l' ? topL : topR) : (sideName === 'l' ? botL : botR);
        if (bi < 0) bi = headIdx;
        const dl = Math.hypot(dx, dy) || 1;
        dx /= dl; dy /= dl;
        const pts = [], colors = [];
        const sz0 = skinZ(rootX, rootY);
        const z0 = (sz0 == null ? 0.084 : sz0) + 0.0012;
        for (let k = 0; k <= segs; k++) {
          const u = k / segs;
          const px = rootX + dx * len * u + side * curlX * Math.pow(u, 1.7);
          const py = rootY + dy * len * u + curlY * u * u;
          // 睫毛从睑缘向前翘，不钻回皮肤：每段都保证比该处皮肤表面至少靠前 0.9mm
          const sz = skinZ(px, py);
          let pz = z0 + zFwd * u + 0.0005 * Math.sin(Math.PI * u);
          if (sz != null) pz = Math.max(pz, sz + 0.0009);
          const tx = dx + side * curlX * 1.7 * u, ty = dy + 2 * curlY * u;
          const tl = Math.hypot(tx, ty) || 1;
          const nx = -ty / tl, ny = tx / tl;
          const w = w0 + (0.00005 - w0) * Math.pow(u, 0.72);
          const vx = nx * w, vy = ny * w;
          pts.push([px - vx, py - vy, pz], [px + vx, py + vy, pz]);
          boneSeq.push(bi, bi);
          const sh = shade * (0.56 + 0.48 * u);
          colors.push(sh, sh);
        }
        this._ribbonAdd(pos, col, idx, pts, colors);
      };
      [-1, 1].forEach((side) => {
        // 上睫毛：沿上眼睑真实弧线密排，内眼角短而根根收紧，中段自然扇形上扬，外眼角加长收尖
        const N = 56;
        for (let i = 0; i < N; i++) {
          const t = Math.max(0.008, Math.min(0.992, (i + 0.5 + (rnd() - 0.5) * 0.55) / N));
          const u = -0.95 + 1.90 * t;
          const arch = Math.sqrt(Math.max(0, 1 - u * u));
          const rootX = side * (EYE_CX + u * EYE_RX * 0.985);
          const rootY = EYE_CY + EYE_RY * arch + 0.00025 * u + (rnd() - 0.5) * 0.00024;
          const outward = Math.max(0, u);
          const inward = Math.max(0, -u);
          const outX = (0.22 + 0.66 * outward + 0.22 * inward) * side;
          const upY = 0.78 + 0.30 * arch + 0.06 * inward - 0.12 * outward * outward;
          const len = (0.0047 + 0.0029 * Math.sin(Math.PI * Math.min(1, Math.pow(t, 0.88)))) *
            (0.84 + 0.26 * rnd()) * (1 + 0.44 * Math.pow(outward, 3)) * (1 - 0.22 * inward * inward);
          const curlX = 0.0005 + 0.0016 * Math.pow(outward, 2) + 0.00025 * (1 - arch) + 0.0007 * outward * (1 - arch);
          const curlY = 0.00045 + 0.0007 * (1 - arch);
          const w0 = 0.000115 + 0.000045 * rnd();
          addLash(side, true, rootX, rootY, outX, upY, len, curlX, curlY, w0, 0.0013 + 0.0004 * rnd(), 0.52 + 0.30 * rnd());
        }
        // 下睫毛：更细、更短、更稀，贴合下睑缘向下外方微卷
        const M = 30;
        for (let i = 0; i < M; i++) {
          const t = Math.max(0.01, Math.min(0.99, (i + 0.5 + (rnd() - 0.5) * 0.5) / M));
          const u = -0.86 + 1.72 * t;
          const arch = Math.sqrt(Math.max(0, 1 - u * u));
          const rootX = side * (EYE_CX + u * EYE_RX * 0.97);
          const rootY = EYE_CY - EYE_RY * 0.97 * arch + 0.00022 * u + (rnd() - 0.5) * 0.00020;
          const outX = (0.26 + 0.54 * Math.max(0, u)) * side;
          const outY = -(0.82 + 0.18 * arch);
          const len = (0.0023 + 0.0017 * Math.sin(Math.PI * Math.min(1, t * 1.06))) * (0.82 + 0.30 * rnd()) * (1 + 0.25 * Math.max(0, u));
          const curlX = 0.00025 + 0.00055 * Math.max(0, u);
          const curlY = -0.00035 - 0.00045 * (1 - arch);
          addLash(side, false, rootX, rootY, outX, outY, len, curlX, curlY, 0.00012 + 0.000035 * rnd(), 0.0009 + 0.00035 * rnd(), 0.42 + 0.22 * rnd());
        }
      });
      mesh.userData.faceBoneOf = (i) => {
        const bi = boneSeq[i];
        return bi != null ? bi : headIdx;
      };
      this._installFaceGeometry(mesh, pos, col, idx, headIdx);
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const lc = new THREE.Color(this.colors.lash || '#141014');
      if (lc.r + lc.g + lc.b < 0.02) lc.set('#1f1821');
      mats.forEach((m) => { if (m) { m.color.copy(lc); m.needsUpdate = true; } });
      mesh.visible = true;
      mesh.frustumCulled = false;
      mesh.renderOrder = 4;
    }
    // 程序化发丝贴图：竖向发丝束 + 发丝间缝隙，alpha 给 alphaTest 切丝用；RGB 是明暗不一的灰白（由发色染色）。
    // 细发丝贴图：整张铺满密集竖向发丝（可平铺），供发片/发束网格裁切出「一丝一丝」的质感。
    strandTexture() {
      if (this._strandTex) return this._strandTex;
      const W = 512, H = 512;
      const data = new Uint8Array(W * H * 4);
      let seed = 20261216;
      const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
      const put = (x, y, a, lum) => {
        if (x < 0 || x >= W) return;
        const o = (y * W + x) * 4;
        const al = Math.max(0, Math.min(1, a));
        if (al <= 0.01) return;
        const av = Math.round(al * 255);
        if (av <= data[o + 3]) return;
        const v = Math.round(Math.max(0, Math.min(1, lum)) * 255);
        data[o] = v; data[o + 1] = v; data[o + 2] = v; data[o + 3] = av;
      };
      // 横向密排 ~128 根细发丝：每根半宽 0.95~1.7px（间距 4px），丝间留 0.6~2px 透明细缝，整张无缝平铺
      const N = 128;
      for (let i = 0; i < N; i++) {
        const x0 = (i + 0.5 + (rnd() - 0.5) * 0.35) * (W / N);
        const wRoot = 0.95 + rnd() * 0.75;
        const ph = rnd() * 6.2832, wave = (rnd() - 0.5) * 4, cyc = 0.6 + rnd() * 0.8;
        const tone = 0.62 + rnd() * 0.38;
        for (let y = 0; y < H; y++) {
          const t = y / (H - 1);
          const cx = x0 + wave * Math.sin(6.2832 * cyc * t + ph);
          const w = wRoot * (1 - 0.28 * Math.sin(Math.PI * t));
          const shade = tone * (0.64 + 0.32 * Math.sin(Math.PI * t));
          const xa = Math.floor(cx - w - 1), xb = Math.ceil(cx + w + 1);
          for (let x = xa; x <= xb; x++) {
            const edge = (w - Math.abs(x - cx)) / 1.1 + 0.5;
            if (edge <= 0) continue;
            const fib = 0.86 + 0.14 * Math.sin((x - cx) * 2.3 + ph * 2.0);
            const xx = ((x % W) + W) % W;
            put(xx, y, edge, shade * fib + (rnd() - 0.5) * 0.05);
          }
        }
      }
      const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.magFilter = THREE.LinearFilter;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.generateMipmaps = true;
      tex.anisotropy = 4;
      tex.encoding = THREE.sRGBEncoding;
      tex.needsUpdate = true;
      this._strandTex = tex;
      return tex;
    }

    // hair1「毛发」发束共用的 UV 单元 [0.482..0.717]×[0.068..0.621]：映射成一张完整「发束卡」。
    // 根部 7 股粗发束贴合在一起（不透明区域大，降 mip 后不会被 alphaTest 整片裁没），
    // 往上逐渐收细、分叉成独立的尖细发丝，加上飞丝，看起来就是一丝一丝的头发。
    clumpTexture() {
      if (this._clumpTex) return this._clumpTex;
      const W = 1024, H = 1024;
      const data = new Uint8Array(W * H * 4);
      let seed = 7712026;
      const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
      const put = (x, y, a, lum) => {
        if (y < 0 || y >= H) return;
        x = ((Math.round(x) % W) + W) % W; // 横向无缝平铺，U 方向重复采样不出现接缝
        const o = (y * W + x) * 4;
        const al = Math.max(0, Math.min(1, a));
        if (al <= 0.01) return;
        const av = Math.round(al * 255);
        if (av <= data[o + 3]) return;
        const v = Math.round(Math.max(0, Math.min(1, lum)) * 255);
        data[o] = v; data[o + 1] = v; data[o + 2] = v; data[o + 3] = av;
      };
      const strand = (x0, hwRoot, hwTip, len, wave, cycles, phase, tone, tipPow) => {
        const rows = Math.max(2, Math.floor(len * H));
        for (let y = 0; y < rows; y++) {
          const t = y / rows;
          const cx = x0 + wave * Math.sin(6.2832 * cycles * t + phase) + Math.sin(phase * 1.7) * 2.5 * t;
          const w = hwRoot + (hwTip - hwRoot) * Math.pow(t, 0.85);
          const taper = t > 0.78 ? Math.pow(Math.max(0, (1 - t) / 0.22), tipPow) : 1;
          const hw = w * taper;
          if (hw < 0.35) continue;
          const shade = tone * (0.60 + 0.36 * Math.sqrt(t));
          const xa = Math.floor(cx - hw - 1), xb = Math.ceil(cx + hw + 1);
          for (let x = xa; x <= xb; x++) {
            const edge = (hw - Math.abs(x - cx)) / 1.2 + 0.5;
            if (edge <= 0) continue;
            const fib = 0.84 + 0.16 * Math.sin((x - cx) * 1.5 + phase * 3.1);
            put(x, y, edge, shade * fib + (rnd() - 0.5) * 0.05);
          }
        }
      };
      // hair1「毛发」发束网格的 UV 是原版发束贴图里的一块子区域（约 49.7% 宽 × 87.3% 高），
      // 整块 UV 对应一张发束卡。以前直接拿整张程序贴图去采样子区域，导致 24 股粗条被放大成
      // 一片一片的黑色大刀；这里把该 UV 单元完整映射到 0~1，并画成 ~150 根细发丝，
      // 每根 4mm 宽的发束卡上能分到 30 多根独立细丝，才是一根一根的头发。
      const N = 240;
      const slot = W / N;
      for (let i = 0; i < N; i++) {
        const x0 = slot * (i + 0.5) + (rnd() - 0.5) * 1.1;
        // 发丝略加粗并相互压叠：既保留一根一根的明暗细丝，又让丝缝在缩小后不会透出亮背景变成“黑白大刀”
        const hwR = 0.95 + rnd() * 0.85;
        strand(x0, hwR, 0.34 + rnd() * 0.46, 0.90 + rnd() * 0.10,
          (rnd() - 0.5) * 5.0, 0.45 + rnd() * 0.9, rnd() * 6.2832, 0.58 + rnd() * 0.42, 0.82);
      }
      for (let i = 0; i < 260; i++) {
        const x0 = 6 + rnd() * (W - 12);
        strand(x0, 0.62 + rnd() * 0.55, 0.28 + rnd() * 0.32, 0.28 + rnd() * 0.66,
          (rnd() - 0.5) * 10, 0.5 + rnd() * 1.2, rnd() * 6.2832, 0.50 + rnd() * 0.46, 0.78);
      }
      const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      // hair1 毛发 UV 实测范围：u 0.4824..0.9795，v 0.0650..0.9375；
      // U 方向再平铺 HAIR_U_TILE 次以提升每张发束卡片上的发丝数量。
      const cw = 0.9795 - 0.4824, ch = 0.9375 - 0.0650;
      tex.repeat.set(HAIR_U_TILE / cw, 1 / ch);
      tex.offset.set(-0.4824 * HAIR_U_TILE / cw, -0.0650 / ch);
      tex.magFilter = THREE.LinearFilter;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.generateMipmaps = true;
      tex.anisotropy = 8;
      tex.encoding = THREE.sRGBEncoding;
      tex.needsUpdate = true;
      this._clumpTex = tex;
      return tex;
    }

    fixSkinMesh(mesh) {
      const g = mesh && mesh.geometry;
      if (!g || !g.attributes || !g.attributes.uv || !g.attributes.position) return;
      if (!g.boundingBox) g.computeBoundingBox();
      const bb = g.boundingBox;
      const uv = g.attributes.uv;
      let minU = Infinity, maxU = -Infinity;
      for (let i = 0; i < uv.count; i++) { const u = uv.getX(i); if (u < minU) minU = u; if (u > maxU) maxU = u; }
      const y0 = bb.min.y, y1 = bb.max.y;
      // 错位到躯干图块的眼周补片：直接隐藏，主头模已含完整额头。
      if (y0 > 1.685 && y1 < 1.745 && (maxU < 1.05 || maxU > 2.3)) {
        mesh.visible = false;
        return;
      }
      // 注意：官方 13_皮肤_C+OP.png 是 UDIM 三格图集（0-1 躯干/颈胸，2-3 头脸）。
      // 头模主体的颈部下沿顶点本来就在 0-1 格，和躯干顶端图块颜色连续；
      // 以前把 u&lt;1 统一 +2 会把颈根/锁骨一圈采样到更红的脸部图块，形成色环，这里只保留错位补片隐藏，不再改 UV。
    }

    async ensurePart(key, url, kind, visible) {
      if (this.parts[key]) {
        if (visible != null) this.parts[key].scene.visible = visible;
        return this.parts[key];
      }
      if (!url) return null;
      try {
        const gltf = await this.loadGLB(url);
        const src = gltf.scene || (gltf.scenes && gltf.scenes[0]);
        if (!src) throw new Error('empty glb');
        const scene = src;
        const packed = this.prepare(scene, kind);
        packed.gltf = gltf;
        packed.url = url;
        packed.kind = kind;
        scene.visible = visible !== false;
        this.modelRoot.add(scene);
        this.parts[key] = packed;
        // 新材质建好后立刻套用当前皮肤设置（默认哑光；水光肌/强度只在设置里开启时生效）
        if (kind === 'body') this.applySkinSettings(this.sssEnabled, this.skinGloss);
        if (kind === 'hair') this.applyHairFx();
        return packed;
      } catch (e) {
        this.log('加载失败 ' + url + ' · ' + (e && e.message ? e.message : e), 'error');
        return null;
      }
    }

    bboxOf(obj) {
      const box = new THREE.Box3().setFromObject(obj);
      return box;
    }

    // 按“蒙皮后”的顶点估算真实身高。GLB 的原始 geometry 可能是米，
    // 但骨骼/绑定矩阵可能是厘米，只看 Box3 会把 1.7m 误判成 0.018m。
    skinnedBox(obj) {
      const box = new THREE.Box3();
      const v = new THREE.Vector3();
      let any = false;
      obj.updateMatrixWorld(true);
      obj.traverse((m) => {
        if (!m.isSkinnedMesh || !m.geometry || !m.geometry.attributes.position) return;
        const pos = m.geometry.attributes.position;
        const step = Math.max(1, Math.floor(pos.count / 600));
        for (let i = 0; i < pos.count; i += step) {
          v.fromBufferAttribute(pos, i);
          if (m.applyBoneTransform) m.applyBoneTransform(i, v);
          else if (m.boneTransform) m.boneTransform(i, v);
          v.applyMatrix4(m.matrixWorld);
          box.expandByPoint(v);
          any = true;
        }
      });
      return any ? box : this.bboxOf(obj);
    }

    async loadBody() {
      this.progress(0.05, '读取原版 body_morph.glb…');
      const body = await this.ensurePart('body', FILES.body, 'body', true);
      if (!body) throw new Error('body_morph.glb 未打包或读取失败');
      this.body = body;
      this.progress(0.35, '校准身高与脚底…');
      this.modelRoot.updateMatrixWorld(true);
      let box = this.skinnedBox(body.scene);
      let size = box.getSize(new THREE.Vector3());
      this.log('蒙皮身高 ' + size.y.toFixed(4) + 'm · 原始包围盒 ' +
        this.bboxOf(body.scene).getSize(new THREE.Vector3()).y.toFixed(4));
      if (size.y > 0 && (size.y < 1.15 || size.y > 2.35)) {
        const scale = 1.72 / size.y;
        this.modelRoot.scale.multiplyScalar(scale);
        this.modelRoot.updateMatrixWorld(true);
        box = this.skinnedBox(body.scene);
        size = box.getSize(new THREE.Vector3());
        this.log('自动校准模型身高 ×' + scale.toFixed(4) + ' → ' + size.y.toFixed(3) + 'm');
      }
      this.modelRoot.position.y -= box.min.y;
      this.modelRoot.updateMatrixWorld(true);
      const grounded = this.skinnedBox(body.scene);
      this.log('脚底 Y=' + grounded.min.y.toFixed(4) + 'm');
      // 记录基础根节点变换，供「整体身材 / 身高」拉伸使用（不写入官方骨骼动画）
      this._rootBaseScale = this.modelRoot.scale.clone();
      this._rootBasePos = this.modelRoot.position.clone();

      // 官方眼珠贴图是 2×2 图集，导出后虹膜经常采到白色格；这里在眼球骨上
      // 叠一层独立虹膜，颜色、瞳孔、高光都可控，保证任何角度都是正常的眼睛。
      this.buildIris();

      this.progress(0.5, '装载发型与衣装…');
      await this.setHair(this.currentHair, true);
      await this.setOutfit(this.currentOutfit, true);
      this.progress(0.85, '读取官方待机动画…');
      await this.playBase('idle');
      this.initPartSculpt();
      this.applyPartSculpt();
      this.progress(1, '就绪');
      this.ready = true;
      this.log('奈岐 就绪 · 骨骼 ' + Object.keys(body.bones).length + ' · morph ' + this.morphNames.size);
      return true;
    }

    async setHair(style, force) {
      this.currentHair = HAIR_STYLES.indexOf(style) >= 0 ? style : 'hair1';
      for (const k of HAIR_STYLES) {
        const p = this.parts[k];
        if (p) p.scene.visible = (k === this.currentHair) && !this.customActive;
      }
      const p = await this.ensurePart(this.currentHair, FILES[this.currentHair], 'hair', true);
      if (p) {
        p.scene.visible = !this.customActive;
        this.applyHairVariant();
        this.applyHairColor();
        this.applyHairFx();
      } else if (this.currentHair !== 'hair1') {
        this.currentHair = 'hair1';
        const fallback = await this.ensurePart('hair1', FILES.hair1, 'hair', true);
        if (fallback) fallback.scene.visible = true;
      }
      return p;
    }

    applyHairVariant() {
      const p = this.parts[this.currentHair];
      if (!p || !p.scene) return;
      // 不能缩放整个 scene：发片是 SkinnedMesh，缩放根节点会把骨骼里的头部一起拉走，
      // 结果就是“发型消失/跑到胸口”。只改网格顶点，骨骼保持官方绑定。
      const c = new THREE.Vector3(0, 1.70, 0);
      const q = new THREE.Quaternion();
      const s = new THREE.Vector3(1, 1, 1);
      const t = new THREE.Vector3(0, 0, 0);
      if (this.currentHair === 'hair3') {
        s.set(0.94, 0.60, 0.94); // 寸头：贴头皮的短茬
      } else if (this.currentHair === 'hair4') {
        s.set(1.04, 1.18, 1.05); t.y = -0.035; // 中长：发尾压到后颈
      } else if (this.currentHair === 'hair5') {
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.30);
        s.set(1.03, 1.02, 1.02); t.x = 0.008; // 三七分：整体偏转
      } else if (this.currentHair === 'hair6') {
        q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.10);
        s.set(0.90, 1.22, 0.92); t.z = -0.014; // 龙须背头：往后梳
      }
      const m4 = new THREE.Matrix4().makeTranslation(c.x, c.y, c.z)
        .multiply(new THREE.Matrix4().makeRotationFromQuaternion(q))
        .multiply(new THREE.Matrix4().makeScale(s.x, s.y, s.z))
        .multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z));
      const piv = this.partPivots();
      const ht = this.partTransforms && this.partTransforms.hair;
      const hq = ht && this.partActive(ht) ? this.partEulerQuat(ht) : null;
      const fc = this.partTransforms && this.partTransforms.face;
      const fq = fc && this.partActive(fc) ? this.partEulerQuat(fc) : null;
      const skullNd = this.sculptNodes ? this._nodeActiveNodes().find((nd) => nd.spec.id === 'SKULL') : null;
      const v = new THREE.Vector3();
      const v2 = new THREE.Vector3();
      p.scene.traverse((o) => {
        if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
        const g = o.geometry;
        const pos = g.attributes.position;
        if (!o.userData.hairRaw) o.userData.hairRaw = pos.array.slice(0);
        if (!o.userData.hairBase) o.userData.hairBase = pos.array.slice(0);
        const base = o.userData.hairBase;
        for (let i = 0; i < pos.count; i++) {
          v.set(base[i * 3], base[i * 3 + 1], base[i * 3 + 2]).applyMatrix4(m4).add(t);
          if (fq) {
            this.partPoint('face', fc, piv.face, fq, v.x, v.y, v.z, v2);
            v.copy(v2);
          }
          if (hq) {
            this.partPoint('hair', ht, piv.hair, hq, v.x, v.y, v.z, v2);
            v.copy(v2);
          }
          if (skullNd) {
            this._nodePoint(skullNd, v.x, v.y, v.z, v2);
            v.copy(v2);
          }
          pos.setXYZ(i, v.x, v.y, v.z);
        }
        pos.needsUpdate = true;
        g.computeVertexNormals();
        g.computeBoundingBox();
        g.computeBoundingSphere();
      });
    }

    outfitIds() {
      return Object.keys(CLOTHES);
    }

    async setOutfit(ids, force) {
      const token = ++this.outfitToken;
      const list = (Array.isArray(ids) ? ids : []).filter((id) => CLOTHES[id]);
      // 组合鞋袜的去重：运动鞋+袜子会覆盖单独的袜子
      if (list.indexOf('sneakers_socks') >= 0) {
        const i = list.indexOf('socks'); if (i >= 0) list.splice(i, 1);
        const j = list.indexOf('sneakers'); if (j >= 0) list.splice(j, 1);
      }
      // [perf] 同一套衣装里的多个 GLB 并行加载（原先逐件串行，三件就要等三次解包+解析）
      const loaded = (await Promise.all(list.map(async (id) => {
        const item = CLOTHES[id];
        const part = await this.ensurePart('cloth_' + id, BASE + 'clothes/' + item.file, 'cloth', true);
        if (part && item.tint) {
          this.eachMaterial(part, (m) => {
            if (!m.map) { m.color.set(item.tint); m.needsUpdate = true; }
          });
        }
        return part ? { id, part } : null;
      }))).filter(Boolean);
      if (token !== this.outfitToken) return;
      if (!loaded.length && list.length) {
        this.log('换装失败：目标服装 GLB 均未加载，保留当前衣装', 'error');
        return;
      }
      // 先显示新件，再隐藏旧件，避免换装闪空
      const keep = new Set(loaded.map((x) => x.id));
      loaded.forEach(({ part }) => { part.scene.visible = !this.customActive; });
      for (const id of this.outfitIds()) {
        if (keep.has(id)) continue;
        const p = this.parts['cloth_' + id];
        if (p) p.scene.visible = false;
      }
      this.currentOutfit = list;
      // 记录实际可用件，缺失的从状态里剔除，避免下次重复加载
      this.currentOutfit = loaded.map((x) => x.id);
      this.updateModesty();
      this.log('换装 → ' + (this.currentOutfit.map((id) => CLOTHES[id].name).join(' / ') || '无'));
    }

    updateModesty() {
      const pants = (this.currentOutfit || []).some((id) => /裤/.test((CLOTHES[id] || {}).name || ''));
      (this.genitalMeshes || []).forEach((m) => { m.visible = !pants; });
    }

    setMorph(key, value) {
      this.morphValues[key] = clamp(Number(value) || 0, -1, 1);
      this.applyMorphs();
    }

    // ===== v3：脸部形变同步器 =====
    // 捏脸（morph）和 34 部位精细调整只会改「皮肤」顶点；如果不把同一片位移传给
    // 眉毛 / 睫毛 / 头发，它们就会停在旧位置，看起来就是「假发悬空、眉毛不动」。
    // 这里按脸部皮肤的真实位移场，把位移就近传给眉毛、睫毛和头发。
    applyFaceFollowers(reset) {
      const face = this._faceSkinMesh;
      if (!face || !face.geometry || !face.geometry.attributes || !face.geometry.attributes.position) return;
      const fg = face.geometry, fp = fg.attributes.position, fa = fp.array;
      const n = fp.count;
      const fine = face.userData && face.userData._fineDelta;
      const mp = (fg.morphAttributes && fg.morphAttributes.position) || [];
      const mi = face.morphTargetInfluences || [];
      if (reset || !this._followBases) this._followBases = new Map();
      const bases = this._followBases;
      // 先收集当前可见的随动网格
      const followers = [];
      (this.browMeshes || []).forEach((m) => followers.push({ m, own: true }));
      (this.lashMeshes || []).forEach((m) => followers.push({ m, own: false, lash: true }));
      const hp = this.parts && this.currentHair && this.parts[this.currentHair];
      const hairMeshes = [];
      if (hp && hp.scene) hp.scene.traverse((o) => { if (o && (o.isMesh || o.isSkinnedMesh) && o.visible !== false) hairMeshes.push(o); });
      hairMeshes.forEach((m) => followers.push({ m, hair: true }));
      // 记录静止基准（只做一次；重置时重录）
      followers.forEach((it) => {
        const m = it.m;
        if (!m || !m.geometry || !m.geometry.attributes || !m.geometry.attributes.position) return;
        if (!bases.has(m)) bases.set(m, new Float32Array(m.geometry.attributes.position.array));
      });
      // 计算当前皮肤位移场（morph + fine）
      const dx = new Float32Array(n), dy = new Float32Array(n), dz = new Float32Array(n);
      let maxD = 0;
      for (let i = 0; i < n; i++) {
        const i3 = i * 3;
        let ax = fine && fine.length === fa.length ? fine[i3] : 0;
        let ay = fine && fine.length === fa.length ? fine[i3 + 1] : 0;
        let az = fine && fine.length === fa.length ? fine[i3 + 2] : 0;
        for (let k = 0; k < mp.length; k++) {
          const inf = mi[k] || 0;
          if (inf < 1e-5 || !mp[k]) continue;
          const a = mp[k].array;
          ax += a[i3] * inf; ay += a[i3 + 1] * inf; az += a[i3 + 2] * inf;
        }
        dx[i] = ax; dy[i] = ay; dz[i] = az;
        const md = Math.abs(ax) + Math.abs(ay) + Math.abs(az);
        if (md > maxD) maxD = md;
      }
      const ownArr = (it) => {
        if (!it.own) return null;
        const d = it.m.userData && it.m.userData._fineDelta;
        return d && d.length === bases.get(it.m).length ? d : null;
      };
      const restore = () => {
        followers.forEach((it) => {
          const m = it.m, base = bases.get(m);
          if (!base || !m || !m.geometry || !m.geometry.attributes || !m.geometry.attributes.position) return;
          const arr = m.geometry.attributes.position.array;
          if (arr.length !== base.length) return;
          const own = ownArr(it);
          for (let i = 0; i < base.length; i++) arr[i] = base[i] + (own ? own[i] : 0);
          m.geometry.attributes.position.needsUpdate = true;
          if (m.geometry.computeBoundingBox) m.geometry.computeBoundingBox();
          if (m.geometry.computeBoundingSphere) m.geometry.computeBoundingSphere();
          if (it.lash && m.userData) m.userData._fineDelta = null;
        });
      };
      // 没有形变：只恢复静止位置，零采样开销（启动/零参数时瞬间完成）
      if (maxD < 1e-6) { restore(); return; }
      // 10mm 网格，仅 3×3 邻域采样（足够平滑，手机端拖动滑杆也能实时跟随）
      const CELL = 0.010, INV = 1 / CELL;
      const N = 2048;
      const gx = new Float32Array(N * 3), gy = new Float32Array(N * 3), gz = new Float32Array(N * 3), gn = new Uint16Array(N);
      for (let i = 0; i < n; i++) {
        const i3 = i * 3;
        const x = fa[i3], y = fa[i3 + 1], z = fa[i3 + 2];
        if (y < 1.56 || y > 1.84 || z < -0.19 || z > 0.20) continue;
        const ix = Math.max(0, Math.min(63, Math.round(x * INV) + 32));
        const iy = Math.max(0, Math.min(31, Math.round((y - 1.50) * INV)));
        const k = ix * 32 + iy;
        gx[k * 3] += dx[i]; gy[k * 3] += dy[i]; gz[k * 3] += dz[i]; gn[k]++;
      }
      const sample = (x, y, out) => {
        const cx = Math.round(x * INV) + 32, cy = Math.round((y - 1.50) * INV);
        let ws = 0, sx = 0, sy = 0, sz = 0;
        for (let a = -1; a <= 1; a++) {
          const ix = cx + a; if (ix < 0 || ix > 63) continue;
          for (let b = -1; b <= 1; b++) {
            const iy = cy + b; if (iy < 0 || iy > 31) continue;
            const k = ix * 32 + iy, c = gn[k];
            if (!c) continue;
            const ddx = x - (ix - 32) * CELL, ddy = y - (1.50 + iy * CELL);
            const w = 1 / (ddx * ddx + ddy * ddy + 0.00009);
            sx += (gx[k * 3] / c) * w; sy += (gy[k * 3] / c) * w; sz += (gz[k * 3] / c) * w; ws += w;
          }
        }
        if (ws > 0) { out[0] = sx / ws; out[1] = sy / ws; out[2] = sz / ws; }
        else out[0] = out[1] = out[2] = 0;
      };
      const tmp = [0, 0, 0];
      followers.forEach((it) => {
        const m = it.m, base = bases.get(m);
        if (!base || !m.geometry || !m.geometry.attributes || !m.geometry.attributes.position) return;
        const pos = m.geometry.attributes.position, arr = pos.array;
        if (arr.length !== base.length) return;
        const own = ownArr(it);
        if (it.hair) {
          for (let i = 0; i < pos.count; i++) {
            const i3 = i * 3, y = base[i3 + 1];
            if (y < 1.60) { arr[i3] = base[i3]; arr[i3 + 1] = base[i3 + 1]; arr[i3 + 2] = base[i3 + 2]; continue; }
            sample(base[i3], y, tmp);
            let w = y > 1.76 ? Math.max(0.35, 1 - (y - 1.76) * 4) : 1;
            arr[i3] = base[i3] + tmp[0] * w;
            arr[i3 + 1] = base[i3 + 1] + tmp[1] * w;
            arr[i3 + 2] = base[i3 + 2] + tmp[2] * w;
          }
        } else {
          for (let i = 0; i < pos.count; i++) {
            const i3 = i * 3;
            sample(base[i3], base[i3 + 1], tmp);
            arr[i3] = base[i3] + tmp[0] + (own ? own[i3] : 0);
            arr[i3 + 1] = base[i3 + 1] + tmp[1] + (own ? own[i3 + 1] : 0);
            arr[i3 + 2] = base[i3 + 2] + tmp[2] + (own ? own[i3 + 2] : 0);
          }
          if (it.lash && m.userData) m.userData._fineDelta = null;
        }
        pos.needsUpdate = true;
        if (m.geometry.computeBoundingBox) m.geometry.computeBoundingBox();
        if (m.geometry.computeBoundingSphere) m.geometry.computeBoundingSphere();
      });
    }

    applyMorphs() {
      if (!this.morphMeshes.length) return;
      const values = {};
      MORPH_PAIRS.forEach((pair) => {
        const v = this.morphValues[pair.key] || 0;
        if (v > 0) values[pair.plus] = v;
        else if (v < 0) values[pair.minus] = -v;
      });
      this.morphMeshes.forEach(({ mesh, dict }) => {
        Object.keys(dict).forEach((name) => {
          const idx = dict[name];
          if (idx == null) return;
          mesh.morphTargetInfluences[idx] = values[name] || 0;
        });
      });
    }

    setShape(key, value) {
      this.shapeValues[key] = clamp(Number(value) || 0, -1, 1);
      this.applyShape();
    }

    applyShape() {
      if (!this.body) return;
      const v = this.shapeValues;
      const find = (names) => {
        for (const n of names) {
          const b = this.body.bones[n] || this.body.bones[n.toLowerCase()];
          if (b) return b;
        }
        return null;
      };
      const mul = {};
      const add = (bone, sx, sy, sz) => {
        if (!bone) return;
        mul[bone.name] = new THREE.Vector3(sx, sy, sz);
      };
      const pair = (base, sx, sy, sz) => {
        ['_l', '_L', '_r', '_R'].forEach((suf) => {
          const b = find([base + suf]);
          if (b) add(b, sx, sy, sz);
        });
      };

      const overall = 1 + (v.overall || 0) * 0.075;
      add(find(['root', 'Root']), overall, overall, overall);

      const headF = 1 + (v.head || 0) * 0.14;
      add(find(['head', 'Head']), headF, headF, headF);

      add(find(['neck_01', 'neck', 'Neck_01']), 1, 1 + (v.neck || 0) * 0.18, 1);

      pair('clavicle', 1 + (v.shoulder || 0) * 0.22, 1, 1);
      pair('upperarm', 1, 1 + (v.arm || 0) * 0.16, 1);
      pair('lowerarm', 1, 1 + (v.forearm || 0) * 0.16, 1);
      pair('hand', 1 + (v.hand || 0) * 0.18, 1 + (v.hand || 0) * 0.18, 1 + (v.hand || 0) * 0.18);

      add(find(['spine_02', 'spine2']), 1, 1 + (v.torso || 0) * 0.12, 1);
      add(find(['spine_01', 'spine1']), 1 + (v.waist || 0) * 0.18, 1, 1 + (v.waist || 0) * 0.18);
      add(find(['pelvis', 'hips']), 1 + (v.hip || 0) * 0.18, 1, 1 + (v.hip || 0) * 0.18);

      pair('thigh', 1, 1 + (v.thigh || 0) * 0.14, 1);
      pair('calf', 1, 1 + (v.calf || 0) * 0.14, 1);
      pair('foot', 1 + (v.foot || 0) * 0.18, 1 + (v.foot || 0) * 0.12, 1 + (v.foot || 0) * 0.18);

      this.shapeMul = mul;
      // 立即应用一次；动画帧里会继续乘这个系数
      Object.keys(this.body.base).forEach((n) => {
        const bone = this.body.bones[n];
        const b = this.body.base[n];
        if (!bone || !b) return;
        const m = mul[n] || _one;
        bone.scale.set(b.s.x * m.x, b.s.y * m.y, b.s.z * m.z);
      });
      this.applyBodyScaleNow();
    }

    applyBodyScaleNow() {
      if (!this.body) return;
      Object.keys(this.body.base).forEach((n) => {
        const bone = this.body.bones[n];
        const b = this.body.base[n];
        if (bone && b) {
          const m = this.shapeMul[n] || _one;
          bone.scale.set(b.s.x * m.x, b.s.y * m.y, b.s.z * m.z);
        }
      });
    }

    setColors(colors) {
      if (colors) Object.assign(this.colors, colors);
      this.applySkinColor();
      this.applyHairColor();
      this.applyEyeColor();
    }

    eachMaterial(part, fn) {
      if (!part) return;
      part.meshes.forEach((m) => {
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        mats.forEach((mat) => { if (mat) fn(mat); });
      });
    }

    applySkinColor() {
      const c = this.colors.skin || '#ffffff';
      this.eachMaterial(this.body, (m) => {
        const n = (m.name || '').toLowerCase();
        if (n.indexOf('皮肤') >= 0 || n.indexOf('skin') >= 0) {
          m.color.set(c);
          // 粗糙度/光泽由 applySkinSettings 统一负责（默认哑光），这里不再覆盖
        }
      });
      this.applySkinGrade();
    }

    applyHairColor() {
      const c = this.colors.hair || '#1b1b22';
      // 纯黑会让所有发丝细节消失成一坨；给一个接近黑色的深发底色，
      // 配合细丝高光差异，视觉仍是黑发，但能看清一根一根的层次。
      const hc = new THREE.Color(c);
      if (hc.r + hc.g + hc.b < 0.02) hc.set('#202129');
      HAIR_STYLES.forEach((k) => {
        this.eachMaterial(this.parts[k], (m) => {
          const n = (m.name || '').toLowerCase();
          // 头皮片保持原贴图，其余所有发丝材质统一染色：
          // 之前只染名字里带 hair/发 的材质，Material_001、偏分刺猬头这些
          // 没被染到的发片就一直是白的，后脑勺和鬓角发白就是这个原因。
          if (n.indexOf('scalp') >= 0 || n.indexOf('头皮') >= 0) return;
          if (!m.map && n.indexOf('hair') < 0 && n.indexOf('发') < 0 &&
              n.indexOf('material_001') < 0 && n.indexOf('刺猬') < 0) return;
          m.color.copy(hc);
          m.roughness = 0.74;
          m.metalness = 0.0;
          if ('envMapIntensity' in m) m.envMapIntensity = 0.16;
          m.needsUpdate = true;
        });
      });
      // v3：眉毛/睫毛直接使用官方贴图原色 + 用户选择的眉睫颜色（不再乘 0.28 压成死黑）
      const browCol = new THREE.Color(this.colors.brow || '#171210');
      const lashCol = new THREE.Color(this.colors.lash || '#141014');
      (this.browMeshes || []).forEach((m) => { const mm = m.material; if (mm) { mm.color.copy(browCol); mm.needsUpdate = true; } });
      (this.lashMeshes || []).forEach((m) => { const mm = m.material; if (mm) { mm.color.copy(lashCol); mm.needsUpdate = true; } });
    }

    setHairFx(fx) {
      if (!fx) return;
      if (fx.density != null) this.hairFx.density = clamp(Number(fx.density) || 1, 0.4, 2.0);
      if (fx.thickness != null) this.hairFx.thickness = clamp(Number(fx.thickness), 0, 1);
      this.applyHairFx();
    }

    applyHairFx() {
      const d = clamp(this.hairFx.density == null ? 1 : Number(this.hairFx.density), 0.4, 2.0);
      const th = clamp(this.hairFx.thickness == null ? 0.55 : Number(this.hairFx.thickness), 0, 1);
      const at = Math.max(0.04, Math.min(0.34, 0.32 - th * 0.32));
      // hair1 的发丝贴图只覆盖 UV 单元 (0.4824..0.9795, 0.0650..0.9375)；
      // 每次改密度都必须按 1/单元宽 重新算 repeat，再乘 density 与 U 向平铺倍数，并把 offset 跟着对齐。
      const cu0 = 0.4824, cuw = 0.9795 - 0.4824;
      const cv0 = 0.0650, cvh = 0.9375 - 0.0650;
      HAIR_STYLES.forEach((k) => {
        this.eachMaterial(this.parts[k], (m) => {
          if (!m || !m.userData || !m.userData.hairFx) return;
          m.alphaTest = at;
          m.transparent = false;
          m.depthWrite = true;
          m.needsUpdate = true;
          if (m.map) {
            if (m.map === this._clumpTex) {
              m.map.wrapS = THREE.RepeatWrapping;
              m.map.wrapT = THREE.RepeatWrapping;
              m.map.repeat.set(d * HAIR_U_TILE / cuw, 1 / cvh);
              m.map.offset.set(-cu0 * d * HAIR_U_TILE / cuw, -cv0 / cvh);
            } else {
              m.map.repeat.set(d, 1);
              m.map.offset.set(0, 0);
            }
            m.map.needsUpdate = true;
          }
        });
      });
      if (this._strandTex) {
        this._strandTex.repeat.set(d, 1);
        this._strandTex.offset.set(0, 0);
        this._strandTex.needsUpdate = true;
      }
      if (this._clumpTex) {
        this._clumpTex.repeat.set(d * HAIR_U_TILE / cuw, 1 / cvh);
        this._clumpTex.offset.set(-cu0 * d * HAIR_U_TILE / cuw, -cv0 / cvh);
        this._clumpTex.needsUpdate = true;
      }
    }

    setSkinAdj(adj) {
      if (!adj) return;
      const keys = ['hue', 'sat', 'contrast', 'brightness', 'warm'];
      keys.forEach((k) => {
        if (adj[k] != null && isFinite(Number(adj[k]))) this.skinAdj[k] = Number(adj[k]);
      });
      this.skinAdj.hue = clamp(this.skinAdj.hue, -180, 180);
      this.skinAdj.sat = clamp(this.skinAdj.sat, 0, 2);
      this.skinAdj.contrast = clamp(this.skinAdj.contrast, 0.5, 1.5);
      this.skinAdj.brightness = clamp(this.skinAdj.brightness, 0.5, 1.5);
      this.skinAdj.warm = clamp(this.skinAdj.warm, -1, 1);
      this.applySkinGrade();
    }

    applySkinGrade() {
      const a = this.skinAdj || {};
      const vals = {
        uSkinHue: (Number(a.hue) || 0) / 360,
        uSkinSat: a.sat == null ? 1 : Number(a.sat),
        uSkinCon: a.contrast == null ? 1 : Number(a.contrast),
        uSkinBri: a.brightness == null ? 1 : Number(a.brightness),
        uSkinWarm: Number(a.warm) || 0
      };
      this.eachMaterial(this.body, (m) => {
        if (!m || (m.name || '') !== '皮肤') return;
        const u = m.userData && m.userData.skinU;
        if (!u) return;
        Object.keys(vals).forEach((k) => { if (u[k]) u[k].value = vals[k]; });
      });
    }

    buildIris() {
      const bones = this.body && this.body.bones;
      if (!bones) return;
      const head = bones.head || bones.Head;
      if (!head) return;
      this.irisNodes = [];
      this._irisBase = [];
      head.updateWorldMatrix(true, false);
      this._irisHead = head;
      this._irisHeadRest = head.matrixWorld.clone();
      this._irisHeadRestInv = head.matrixWorld.clone().invert();
      const self = this;
      [['c_eye_l'], ['c_eye_r']].forEach((pair) => {
        const bone = bones[pair[0]];
        if (!bone) return;
        bone.updateWorldMatrix(true, false);
        head.updateWorldMatrix(true, false);
        const wp = new THREE.Vector3();
        bone.getWorldPosition(wp);
        const lp = head.worldToLocal(wp.clone());
        const g = new THREE.Group();
        g.position.copy(lp);
        head.add(g);

        // 眼球半径约 16.7mm；虹膜做成贴合眼球表面的球冠，避免平面片插进眼白里。
        const R = 0.0167;
        const cap = (rad, seg) => {
          const geo = new THREE.CircleGeometry(rad, seg);
          const pa = geo.attributes.position;
          for (let i = 0; i < pa.count; i++) {
            const x = pa.getX(i), y = pa.getY(i);
            pa.setZ(i, Math.sqrt(Math.max(0, R * R - x * x - y * y)));
          }
          geo.computeVertexNormals();
          return geo;
        };
        const c = document.createElement('canvas');
        c.width = c.height = 256;
        const tex = new THREE.CanvasTexture(c);
        tex.minFilter = THREE.LinearFilter;
        const iris = new THREE.Mesh(
          cap(0.0094, 32),
          new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: true })
        );
        iris.position.z = 0.0002;
        iris.renderOrder = 6;
        g.add(iris);

        const pupil = new THREE.Mesh(
          cap(0.0039, 24),
          new THREE.MeshBasicMaterial({ color: 0x060509, transparent: true, depthWrite: false })
        );
        pupil.position.z = 0.00035;
        pupil.renderOrder = 7;
        g.add(pupil);

        const hi = new THREE.Mesh(
          cap(0.0017, 16),
          new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92, depthWrite: false })
        );
        hi.position.set(0.0030, 0.0034, 0.0006);
        hi.renderOrder = 8;
        g.add(hi);

        self.irisNodes.push({ group: g, iris: iris, canvas: c, tex: tex });
        self._irisBase.push({ pos: lp.clone() });
      });
      this.paintIris(this.colors.eye || '#2b4356');
    }

    paintIris(color) {
      const base = new THREE.Color(color || '#2b4356');
      const dark = base.clone().multiplyScalar(0.38);
      const light = base.clone().lerp(new THREE.Color(0xffffff), 0.32);
      const img = this._eyeAtlas && this._eyeAtlas.image;
      (this.irisNodes || []).forEach((n) => {
        const ctx = n.canvas.getContext('2d');
        const s = n.canvas.width, r = s / 2;
        ctx.clearRect(0, 0, s, s);
        ctx.save();
        ctx.beginPath();
        ctx.arc(r, r, r * 0.985, 0, Math.PI * 2);
        ctx.clip();
        if (img && img.width) {
          // 官方 Eye_D1 右上象限就是虹膜：先灰度作为明暗底，再乘用户眼色，保留虹膜纤维细节
          try {
            ctx.fillStyle = base.getStyle();
            ctx.fillRect(0, 0, s, s);
            ctx.filter = 'grayscale(1) contrast(1.25) brightness(1.15)';
            const sx = img.width * 0.455, sy = img.height * 0.005, sw = img.width * 0.535, sh = img.height * 0.535;
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = 0.82;
            ctx.drawImage(img, sx, sy, sw, sh, 0, 0, s, s);
            ctx.filter = 'none';
            ctx.globalAlpha = 1;
            ctx.globalCompositeOperation = 'multiply';
            const grd = ctx.createRadialGradient(r, r, s * 0.06, r, r, r);
            grd.addColorStop(0, 'rgba(8,8,12,0.9)');
            grd.addColorStop(0.36, 'rgba(255,255,255,0.0)');
            grd.addColorStop(0.80, 'rgba(255,255,255,0.12)');
            grd.addColorStop(1, 'rgba(10,10,14,0.82)');
            ctx.fillStyle = grd;
            ctx.fillRect(0, 0, s, s);
          } catch (e) { /* fallback below */ }
        } else {
          const grd = ctx.createRadialGradient(r, r, s * 0.10, r, r, r);
          grd.addColorStop(0, dark.getStyle());
          grd.addColorStop(0.55, base.getStyle());
          grd.addColorStop(0.92, light.getStyle());
          grd.addColorStop(1, dark.getStyle());
          ctx.fillStyle = grd;
          ctx.fillRect(0, 0, s, s);
        }
        ctx.restore();
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
        // 瞳孔：中央深黑，边缘柔和过渡，避免无神
        const pg = ctx.createRadialGradient(r, r, 0, r, r, r * 0.34);
        pg.addColorStop(0, 'rgba(2,3,6,0.98)');
        pg.addColorStop(0.72, 'rgba(3,4,8,0.96)');
        pg.addColorStop(1, 'rgba(4,6,10,0)');
        ctx.fillStyle = pg;
        ctx.beginPath(); ctx.arc(r, r, r * 0.34, 0, Math.PI * 2); ctx.fill();
        n.tex.needsUpdate = true;
      });
    }

    applyEyeColor() {
      const c = this.colors.eye || '#2b3f52';
      const scleraWhite = new THREE.Color(0xffffff);
      this.paintIris(c);
      this.eachMaterial(this.body, (m) => {
        const n = (m.name || '').toLowerCase();
        if (n.indexOf('eyebrow') >= 0 || n.indexOf('brow') >= 0) return;
        if (n.indexOf('iris') >= 0) {
          m.color.set(c);
          m.roughness = 0.45;
          m.metalness = 0;
          m.needsUpdate = true;
          return;
        }
        if (n === 'eyes' || n.indexOf('sclera') >= 0 || n.indexOf('eyeball') >= 0) {
          // 眼白只做中性白，不再乘旧瞳色；虹膜由独立层负责。
          // 官方 Eye_D1 是 2×2 图集，UV 稍偏就采到白格/黑格，直接弃用贴图，纯几何眼白最稳。
          m.color.copy(scleraWhite);
          m.emissive = new THREE.Color(0x000000);
          m.roughness = Math.max(0.42, m.roughness == null ? 0.42 : m.roughness);
          m.metalness = 0;
          m.needsUpdate = true;
        }
      });
    }

    setLook(look) {
      if (!look) return;
      if (look.morph) {
        Object.keys(look.morph).forEach((k) => { this.morphValues[k] = clamp(look.morph[k], -1, 1); });
      }
      if (look.shape) {
        Object.keys(look.shape).forEach((k) => { this.shapeValues[k] = clamp(look.shape[k], -1, 1); });
      }
      if (look.colors) Object.assign(this.colors, look.colors);
      if (look.skinAdj) { Object.assign(this.skinAdj, look.skinAdj); }
      if (look.hairFx) { this.setHairFx(look.hairFx); } else { this.applyHairFx(); }
      this.applyMorphs();
      this.applyShape();
      this.setColors();
      this.setSkinAdj(this.skinAdj);
      this.setPartTransforms(look.parts || {});
      this.setSculptNodes(look.nodes || {});
      if (look.region) this.setRegion(look.region);
      else this.setRegionDabs(Array.isArray(look.regionDabs) ? look.regionDabs : []);
      if (look.hair) this.setHair(look.hair);
      if (look.outfit) this.setOutfit(look.outfit);
    }

    getLook() {
      return {
        morph: Object.assign({}, this.morphValues),
        shape: Object.assign({}, this.shapeValues),
        colors: Object.assign({}, this.colors),
        skinAdj: Object.assign({}, this.skinAdj),
        hairFx: Object.assign({}, this.hairFx),
        parts: JSON.parse(JSON.stringify(this.partTransforms || {})),
        nodes: JSON.parse(JSON.stringify(this.sculptNodes || {})),
        region: this.getRegion ? this.getRegion() : null,
        regionDabs: JSON.parse(JSON.stringify(this.regionDabs || [])),
        hair: this.currentHair,
        outfit: this.currentOutfit.slice()
      };
    }

    async loadClip(keyOrUrl) {
      let url = keyOrUrl;
      if (ANIMS[keyOrUrl]) url = BASE + 'anims/' + ANIMS[keyOrUrl];
      if (!url) return null;
      if (this.clips[url] === null) return null;
      if (this.clips[url]) return this.clips[url];
      try {
        const res = await fetch(url, { cache: 'force-cache' });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const json = await res.json();
        const clip = this.parseClip(json, keyOrUrl);
        this.clips[url] = clip;
        return clip;
      } catch (e) {
        this.clips[url] = null;
        this.log('动画缺失 ' + url + ' · ' + (e && e.message ? e.message : e), 'error');
        return null;
      }
    }

    parseClip(json, key) {
      const tracks = {};
      let duration = 0;
      const fps = Number(json.fps) > 1 ? Number(json.fps) : 25;
      const raw = json.tracks || json.Tracks || json.bones || {};
      const take = (name, item) => {
        if (!name || !item) return;
        const q = this.normQuatTrack(item.q || item.rot || item.rotation, item.qt || item.rotationT || item.rt, fps);
        let p = this.normVecTrack(item.p || item.pos || item.location, item.pt || item.locationT || item.ptime, fps);
        const s = this.normVecTrack(item.s || item.scale, item.st || item.scaleT || item.stime, fps, true);
        // 官方 gil_hard / gil_soft 两条动作有 12 根腿部骨骼整条轨道被导出成全 0（位置=0、缩放=0、四元数=0），
        // 直接套用会把腿缩成 0 并扯进骨盆，表现为“动作做不出来/身体扭曲”。整条全零的位移轨道丢弃；
        // （四元数/缩放轨道的全零检测在 finishQuat/finishVec 里返回 null，缺轨道时按静置骨骼还原）
        if (p && p.v.every((v) => Math.abs(v[0]) + Math.abs(v[1]) + Math.abs(v[2]) < 1e-6)) p = null;
        if (!q && !p && !s) return;
        if (q) duration = Math.max(duration, q.t[q.t.length - 1] || 0);
        if (p) duration = Math.max(duration, p.t[p.t.length - 1] || 0);
        if (s) duration = Math.max(duration, s.t[s.t.length - 1] || 0);
        tracks[name] = { q, p, s };
      };

      if (Array.isArray(raw)) {
        const boneNames = Array.isArray(json.bones) ? json.bones : [];
        raw.forEach((item, i) => {
          const name = item.bone || item.name || item.boneName || item.path || boneNames[i];
          take(name, item);
        });
      } else {
        Object.keys(raw).forEach((name) => take(name.replace(/^.*:/, ''), raw[name]));
      }
      return { tracks, duration: Math.max(duration, 0.001), key: key };
    }

    normQuatTrack(arr, times, fps) {
      if (!arr) return null;
      let vals = arr;
      if (Array.isArray(vals) && vals.length && Array.isArray(vals[0])) {
        return this.normQuatTrack(vals.map((v) => ({ q: v, t: null })), times, fps);
      }
      if (Array.isArray(vals) && vals.length && typeof vals[0] === 'object') {
        const q = [], t = [];
        vals.forEach((v, i) => {
          const a = v.q || v.quat || v.value || v;
          if (Array.isArray(a) && a.length >= 4) {
            q.push(a[0], a[1], a[2], a[3]);
            t.push(v.t != null ? v.t : (v.time != null ? v.time : i / (fps || 25)));
          }
        });
        if (!q.length) return null;
        return this.finishQuat(q, t, fps);
      }
      if (!Array.isArray(vals) || vals.length < 4) return null;
      const q = vals.slice();
      let tt = times;
      if (!tt || !tt.length) {
        const n = q.length / 4;
        tt = [];
        for (let i = 0; i < n; i++) tt.push(i / (fps || 25.0));
      }
      return this.finishQuat(q, tt, fps);
    }

    finishQuat(flat, times, fps) {
      const n = Math.floor(flat.length / 4);
      const t = [];
      const q = [];
      let last = null;
      for (let i = 0; i < n; i++) {
        const x = flat[i * 4], y = flat[i * 4 + 1], z = flat[i * 4 + 2], w = flat[i * 4 + 3];
        // UE (x,y,z,w) → glTF (x,z,y,-w)
        let a = [x, z, y, -w];
        const len = Math.hypot(a[0], a[1], a[2], a[3]);
        if (!isFinite(len) || len < 1e-4) {
          // 坏帧（导出成全 0）不能归一化成 NaN；沿用上一帧，整条全坏就返回 null 用静置骨骼
          if (!last) continue;
          a = last.slice();
        } else {
          a = [a[0] / len, a[1] / len, a[2] / len, a[3] / len];
        }
        last = a;
        q.push(a);
        t.push(times && times[i] != null ? Number(times[i]) : i / (fps || 25.0));
      }
      if (!q.length) return null;
      return { t, q };
    }

    normVecTrack(arr, times, fps, isScale) {
      if (!arr) return null;
      if (Array.isArray(arr) && arr.length && typeof arr[0] === 'object') {
        const v = [], t = [];
        arr.forEach((item, i) => {
          const a = item.v || item.value || item.p || item;
          if (Array.isArray(a) && a.length >= 3) {
            v.push(a[0], a[1], a[2]);
            t.push(item.t != null ? item.t : (item.time != null ? item.time : i / (fps || 25)));
          }
        });
        if (!v.length) return null;
        return this.finishVec(v, t, isScale, fps);
      }
      if (!Array.isArray(arr) || arr.length < 3) return null;
      let tt = times;
      if (!tt || !tt.length) {
        const n = arr.length / 3;
        tt = [];
        for (let i = 0; i < n; i++) tt.push(i / (fps || 25.0));
      }
      return this.finishVec(arr, tt, isScale, fps);
    }

    finishVec(flat, times, isScale, fps) {
      const n = Math.floor(flat.length / 3);
      const t = [], v = [];
      let last = null;
      for (let i = 0; i < n; i++) {
        const x = flat[i * 3], y = flat[i * 3 + 1], z = flat[i * 3 + 2];
        // 位移 UE cm → glTF m；缩放是纯比例，不能乘 0.01；两轴按官方骨架换算为 (x, z, y)
        if (isScale) {
          let a = [x, z, y];
          const bad = !isFinite(x + z + y) || Math.abs(x) + Math.abs(z) + Math.abs(y) < 1e-4;
          if (bad) {
            // 官方 gil_hard / gil_soft 的部分腿骨缩放整条为 0：整条全坏返回 null 用静置缩放，
            // 零星坏帧沿用上一帧，绝不把骨骼缩成 0。
            if (!last) continue;
            a = last.slice();
          }
          last = a;
          v.push(a);
        } else {
          v.push([x * 0.01, z * 0.01, y * 0.01]);
        }
        t.push(times && times[i] != null ? Number(times[i]) : i / (fps || 25.0));
      }
      if (!v.length) return null;
      return { t, v };
    }

    sampleVec(track, time, out) {
      const t = track.t, v = track.v;
      if (!t.length) return null;
      if (time <= t[0]) { out.fromArray(v[0]); return out; }
      if (time >= t[t.length - 1]) { out.fromArray(v[v.length - 1]); return out; }
      let i = 0;
      while (i < t.length - 1 && t[i + 1] < time) i++;
      const a = t[i], b = t[i + 1] || a;
      const k = b > a ? (time - a) / (b - a) : 0;
      const va = v[i], vb = v[i + 1] || va;
      out.set(lerp(va[0], vb[0], k), lerp(va[1], vb[1], k), lerp(va[2], vb[2], k));
      return out;
    }

    sampleQuat(track, time, out) {
      const t = track.t, q = track.q;
      if (!t.length) return null;
      if (time <= t[0]) { out.fromArray(q[0]); return out; }
      if (time >= t[t.length - 1]) { out.fromArray(q[q.length - 1]); return out; }
      let i = 0;
      while (i < t.length - 1 && t[i + 1] < time) i++;
      const a = t[i], b = t[i + 1] || a;
      const k = b > a ? (time - a) / (b - a) : 0;
      const qa = q[i], qb = q[i + 1] || qa;
      const q1 = _q1.set(qa[0], qa[1], qa[2], qa[3]);
      const q2 = _q2.set(qb[0], qb[1], qb[2], qb[3]);
      out.copy(q1).slerp(q2, k);
      return out;
    }

    async playBase(key) {
      const clip = await this.loadClip(key);
      if (!clip) return false;
      if (this.customActive) this.stopCustomMixer();
      this.baseClip = clip;
      this.baseTime = 0;
      this.log('待机动画 → ' + (ANIM_LABELS[key] || key) + ' · ' + clip.duration.toFixed(2) + 's');
      return true;
    }

    stopCustomMixer() {
      this.customOwnPlay = false;
      if (this.custom && this.custom.mixer) this.custom.mixer.stopAllAction();
    }

    // 当前生效的骨骼表（官方身体或 Studio 导入的自建模型）
    activeBones() {
      if (this.customActive && this.custom && this.custom.part) return this.custom.part.bones;
      return this.body ? this.body.bones : null;
    }

    // 每根身体骨骼在绑定姿态下的局部“左右轴”（世界 X 投到父骨骼局部空间），
    // 程序化步行绕它转，和骨骼绑定轴向无关。
    gaitAxes() {
      if (this._gaitAxes) return this._gaitAxes;
      this._gaitAxes = {};
      const b = this.body && this.body.bones;
      const base = this.body && this.body.base;
      if (!b || !base) return this._gaitAxes;
      const worldQ = {};
      const calc = (n) => {
        if (worldQ[n]) return worldQ[n];
        const bone = b[n];
        let localQ = base[n] ? base[n].q : bone.quaternion;
        const par = bone.parent && bone.parent.isBone ? bone.parent.name : null;
        let q;
        if (par && b[par]) q = calc(par).clone().multiply(localQ);
        else q = localQ.clone();
        q.normalize();
        worldQ[n] = q;
        return q;
      };
      const WX = new THREE.Vector3(1, 0, 0), WY = new THREE.Vector3(0, 1, 0), WZ = new THREE.Vector3(0, 0, 1);
      Object.keys(b).forEach((n) => {
        const bone = b[n];
        const par = bone.parent && bone.parent.isBone && b[bone.parent.name] ? bone.parent.name : null;
        const inv = par ? calc(par).clone().invert() : null;
        const mk = (v) => {
          const a = v.clone();
          if (inv) a.applyQuaternion(inv);
          return a.lengthSq() > 1e-6 ? a.normalize() : null;
        };
        this._gaitAxes[n] = { x: mk(WX), y: mk(WY), z: mk(WZ) };
      });
      return this._gaitAxes;
    }

    setPlayMode(m) {
      this.playMode = (m === 'hold' || m === 'loop') ? m : 'once';
      try { localStorage.setItem('ling_playmode', this.playMode); } catch (e) {}
      if (this.playMode === 'once' && this.overlay && this.overlayHold > 1e8) {
        this.overlayHold = Math.max(0.5, this.overlay.duration);
      }
      if (this.playMode !== 'loop') this.overlayLoop = false;
      return this.playMode;
    }

    async playExpression(key, holdOverride) {
      const clip = await this.loadClip(key);
      if (!clip) return false;
      // 自建模型：骨骼对不上原版骨架时，原版表情/动作对它无效 → 不播放（面板上也不显示）
      if (this.customActive) {
        if (!this.customCompat) return false;
        this.stopCustomMixer();
      }
      this.overlay = clip;
      this.overlayTime = 0;
      this.overlayFacial = true;
      this.overlayLoop = false;
      if (this.playMode === 'hold') this.overlayHold = 1e9;
      else if (this.playMode === 'loop') { this.overlayHold = 1e9; this.overlayLoop = true; }
      else this.overlayHold = holdOverride || Math.max(1.8, Math.min(2.8, clip.duration < 0.2 ? 2.2 : clip.duration + 0.4));
      this.faceKey = key;
      this.faceTime = 0;
      this.faceHold = this.overlayHold;
      this.lastOverlay = key;
      this.log('表情 → ' + (ANIM_LABELS[key] || key));
      return true;
    }

    async playAction(key) {
      const clip = await this.loadClip(key);
      if (!clip) return false;
      if (this.customActive) {
        if (!this.customCompat) return false;
        this.stopCustomMixer();
      }
      this.overlay = clip;
      this.overlayTime = 0;
      this.overlayFacial = false;
      this.overlayLoop = false;
      if (this.playMode === 'hold') this.overlayHold = 1e9;
      else if (this.playMode === 'loop') { this.overlayHold = 1e9; this.overlayLoop = true; }
      else this.overlayHold = Math.max(2.4, Math.min(6.0, clip.duration < 0.2 ? 2.8 : clip.duration + 0.6));
      this.lastOverlay = key;
      this.log('动作 → ' + (ANIM_LABELS[key] || key));
      return true;
    }

    isFacial(name) {
      const n = name.toLowerCase();
      if (/upperarm|lowerarm|forearm|hand|thigh|calf|foot|toe|spine|pelvis|clavicle|root|ball/.test(n)) return false;
      return /head|neck|eye|brow|lip|jaw|tongue|teeth|cheek|nose|ear|face|eyelid/.test(n);
    }

    updateAnim(dt) {
      if (!this.body) return;
      // 自建模型正在播它自己的动画包：交给 AnimationMixer，不再套原版姿态
      if (this.customActive && this.custom && this.customOwnPlay) {
        if (this.custom.mixer) this.custom.mixer.update(dt);
        return;
      }
      if (this.baseClip) this.baseTime += dt;
      const pose = new Map();
      const baseClip = this.baseClip;
      if (baseClip) {
        const t = baseClip.duration > 0 ? (this.baseTime % baseClip.duration) : 0;
        this.fillPose(baseClip, t, pose);
      }
      // 眨眼
      this.blinkTimer -= dt;
      if (this.blinkTimer < 0 && !this.overlay) {
        this.blinkTimer = 3.8 + Math.random() * 4.2;
        this.blink();
      }
      // 表情/动作叠加
      let faceA = 0;
      if (this.faceKey) {
        this.faceTime += dt;
        let fa = 1;
        const fin = Math.min(0.22, Math.max(0.03, this.faceHold * 0.4));
        if (this.faceTime < fin) fa = this.faceTime / fin;
        if (this.faceTime > this.faceHold) {
          const fout = Math.min(0.45, Math.max(0.12, this.faceHold * 0.6));
          fa = Math.max(0, 1 - (this.faceTime - this.faceHold) / fout);
        }
        if (fa <= 0) this.faceKey = null;
        else faceA = fa;
      }
      if (this.overlay) {
        this.overlayTime += dt;
        const c = this.overlay;
        let a = 1;
        const fadeIn = Math.min(0.22, Math.max(0.03, this.overlayHold * 0.4));
        if (this.overlayTime < fadeIn) a = this.overlayTime / fadeIn;
        const end = this.overlayHold;
        const fadeOut = Math.min(0.45, Math.max(0.12, this.overlayHold * 0.6));
        if (this.overlayLoop && c.duration > 0) this.overlayTime = this.overlayTime % c.duration;
        if (!this.overlayLoop && this.overlayTime > end) a = Math.max(0, 1 - (this.overlayTime - end) / fadeOut);
        if (a <= 0) {
          this.overlay = null;
        } else {
          const tt = c.duration > 0 ? Math.min(this.overlayTime, c.duration) : 0;
          const op = new Map();
          this.fillPose(c, tt, op);
          if (!this.overlayFacial) {
            // 官方全身动作：忽略缩放轨道，避免个别坏缩放把骨骼压扁/拉长；未被动作覆盖的骨骼回静置，不与待机混成折叠姿态
            op.forEach((v) => { v.hs = false; });
          }
          const actNames = new Set();
          op.forEach((v, name) => {
            if (this.overlayFacial && !this.isFacial(name)) return;
            actNames.add(name);
            const cur = pose.get(name);
            if (!cur) {
              pose.set(name, v);
            } else {
              if (v.hq !== false) {
                if (cur.hq !== false) cur.q.slerp(v.q, a);
                else { cur.q.copy(v.q); cur.hq = true; }
              }
              if (v.hp !== false) {
                if (cur.hp !== false) cur.p.lerp(v.p, a);
                else { cur.p.copy(v.p); cur.hp = true; }
              }
              if (v.hs !== false) {
                if (cur.hs !== false) cur.s.lerp(v.s, a);
                else { cur.s.copy(v.s); cur.hs = true; }
              }
            }
          });
          if (!this.overlayFacial) {
            Array.from(pose.keys()).forEach((k) => { if (!actNames.has(k)) pose.delete(k); });
          }
        }
      }
      this.applyPose(pose);
      if (faceA > 0 && this.faceKey) this.applyFacePose(faceA);
    }

    applyFacePose(amount) {
      if (!this.body) return;
      const a = Math.max(0, Math.min(1, amount));
      const q = new THREE.Quaternion();
      const list = this.facePoseList(this.faceKey);
      if (!list || !list.length) return;
      list.forEach((d) => {
        const bone = this.body.bones[d[0]];
        if (!bone) return;
        bone.position.x += (d[1] || 0) * a;
        bone.position.y += (d[2] || 0) * a;
        bone.position.z += (d[3] || 0) * a;
        if (d[4] || d[5] || d[6]) {
          q.setFromEuler(new THREE.Euler((d[4] || 0) * a, (d[5] || 0) * a, (d[6] || 0) * a));
          bone.quaternion.multiply(q);
        }
        bone.updateMatrix();
      });
    }

    // 载入原版面部曲线（UE5.8 pak 解出）：表情幅度按原版曲线数值缩放
    async loadFaceCurves(url) {
      try {
        const res = await fetch(url, { cache: 'force-cache' });
        if (!res.ok) return false;
        const j = await res.json();
        this.faceCurves = j;
        const norm = {};
        Object.values(j).forEach((cs) => {
          Object.keys(cs || {}).forEach((c) => {
            const mx = Math.max.apply(null, (cs[c] || []).map((x) => Math.abs(x)));
            norm[c] = Math.max(norm[c] || 0, mx);
          });
        });
        this.faceCurveNorm = norm;
        this.log('原版面部曲线已载入 · ' + Object.keys(j).length + ' 套表情');
        return true;
      } catch (e) {
        this.log('原版曲线载入失败 ' + (e && e.message ? e.message : e), 'error');
        return false;
      }
    }

    // 组装某个表情的面部 delta 列表：有原版曲线就按曲线缩放，没有就退回原程序化表
    facePoseList(key) {
      const groups = FACE_POSE_GROUPS[key];
      const curves = this.faceCurves && this.faceCurves[key];
      if (!groups || !curves) return FACE_POSES[key] || null;
      const norm = this.faceCurveNorm || {};
      const out = [];
      groups.forEach((g) => {
        const parts = FACE_PARTS[g] || [];
        let s = 1;
        const drive = CURVE_DRIVE[g];
        if (drive && drive.length) {
          // 只有当该表情确实带这些原版曲线时才按曲线缩放；曲线缺失就沿用程序化幅度
          const present = drive.filter((c) => curves[c] !== undefined);
          if (present.length) {
            let sum = 0, ref = 0;
            const mag = (arr) => Array.isArray(arr)
              ? Math.max.apply(null, arr.map((x) => Math.abs(x)))
              : Math.abs(arr || 0);
            present.forEach((c) => {
              sum += mag(curves[c]);
              ref = Math.max(ref, norm[c] || 0);
            });
            if (ref > 0) s = Math.max(0, Math.min(1, sum / (present.length * ref)));
          }
        }
        parts.forEach((d) => out.push([
          d[0],
          (d[1] || 0) * s, (d[2] || 0) * s, (d[3] || 0) * s,
          (d[4] || 0) * s, (d[5] || 0) * s, (d[6] || 0) * s
        ]));
      });
      // 程序化表里的自定义条目（如 confused 的嘴角）保留
      const base = FACE_POSES[key] || [];
      const known = new Set();
      groups.forEach((g) => (FACE_PARTS[g] || []).forEach((d) => known.add(d[0] + '|' + (d[1] || 0))));
      base.forEach((d) => {
        if (!known.has(d[0] + '|' + (d[1] || 0))) out.push(d);
      });
      return out;
    }

    fillPose(clip, time, out) {
      Object.keys(clip.tracks).forEach((name) => {
        const tr = clip.tracks[name];
        if (!tr) return;
        const item = out.get(name) || { q: new THREE.Quaternion(), p: new THREE.Vector3(), s: new THREE.Vector3(1, 1, 1), hq: false, hp: false, hs: false };
        if (tr.q) { this.sampleQuat(tr.q, time, item.q); item.hq = true; } else item.hq = false;
        if (tr.p) { this.sampleVec(tr.p, time, item.p); item.hp = true; } else item.hp = false;
        if (tr.s) { this.sampleVec(tr.s, time, item.s); item.hs = true; } else item.hs = false;
        out.set(name, item);
      });
    }

    applyPose(pose) {
      const apply = (part) => {
        if (!part || !part.scene.visible) return;
        Object.keys(part.bones).forEach((name) => {
          const bone = part.bones[name];
          const base = part.base[name];
          if (!bone || !base) return;
          const v = pose.get(name) || pose.get(name.replace(/^.*:/, ''));
          const m = this.shapeMul[name] || _one;
          if (v) {
            // 分通道应用：被清洗掉的坏轨道（hq/hp/hs=false）保持官方静置骨骼，不再被 identity/0 覆盖
            if (v.hq !== false) bone.quaternion.copy(v.q); else bone.quaternion.copy(base.q);
            if (v.hp !== false) bone.position.copy(v.p); else bone.position.copy(base.p);
            if (v.hs !== false) {
              const sx = Math.abs(v.s.x) < 1e-3 ? 1 : v.s.x;
              const sy = Math.abs(v.s.y) < 1e-3 ? 1 : v.s.y;
              const sz = Math.abs(v.s.z) < 1e-3 ? 1 : v.s.z;
              bone.scale.set(sx * m.x, sy * m.y, sz * m.z);
            } else bone.scale.set(base.s.x * m.x, base.s.y * m.y, base.s.z * m.z);
          } else {
            bone.quaternion.copy(base.q);
            bone.position.copy(base.p);
            bone.scale.set(base.s.x * m.x, base.s.y * m.y, base.s.z * m.z);
          }
          bone.updateMatrix();
        });
      };
      const customOn = !!(this.customActive && this.custom && this.custom.part);
      if (customOn) {
        // 自建模型：原版姿态（待机/表情/动作）只驱动它自己的骨骼
        apply(this.custom.part);
      } else {
        apply(this.body);
        HAIR_STYLES.forEach((k) => apply(this.parts[k]));
        this.outfitIds().forEach((id) => apply(this.parts['cloth_' + id]));
        // 衣装跟随身体骨骼缩放：直接同步同名骨骼的 scale
        this.syncClothScale();
      }
      // 世界模式下位置由 World 控制，动画不再把角色钉回原点
      if (this.groupOffset) this.group.position.copy(this.groupOffset);
      if (this.groupYaw != null) this.group.rotation.y = this.groupYaw;
    }

    syncClothScale() {
      if (!this.body) return;
      const parts = HAIR_STYLES.map((k) => this.parts[k]).concat(
        this.outfitIds().map((id) => this.parts['cloth_' + id])
      ).filter(Boolean);
      parts.forEach((p) => {
        Object.keys(p.bones).forEach((name) => {
          const b = this.body.bones[name];
          const c = p.bones[name];
          if (b && c && c.scale) {
            // 只同步体型缩放，不覆盖动画旋转
            c.scale.copy(b.scale);
          }
        });
      });
    }

    blink() {
      // 左右眼睑一起闭合，短而自然，不再单眼轮流眨。
      this.playExpression('blink', 0.1);
    }

    setScene(id) {
      this.sceneId = id || 'default';
      const l = this.lights;
      if (this.sceneId === 'indoor') {
        l.hemi.color.set(0xffd9b8); l.hemi.groundColor.set(0x221410); l.hemi.intensity = 0.55;
        l.key.color.set(0xffd0a0); l.key.intensity = 1.75; l.key.position.set(2.6, 3.0, 2.2);
        l.fill.color.set(0x8f7a70); l.fill.intensity = 0.38;
        l.rim.color.set(0xff9a5a); l.rim.intensity = 0.55; l.rim.position.set(-1.6, 1.7, -1.8);
        l.warm.color.set(0xffb070); l.warm.intensity = 0.5;
      } else if (this.sceneId === 'ruin') {
        l.hemi.color.set(0x9fc8c8); l.hemi.groundColor.set(0x0a1214); l.hemi.intensity = 0.62;
        l.key.color.set(0xffd0a0); l.key.intensity = 1.25; l.key.position.set(1.6, 2.6, 1.0);
        l.fill.color.set(0x5f8fa8); l.fill.intensity = 0.7;
        l.rim.color.set(0x7ee0b8); l.rim.intensity = 0.8;
        l.warm.color.set(0xff8a5a); l.warm.intensity = 0.45;
      } else {
        l.hemi.color.set(0xc8d4ff); l.hemi.groundColor.set(0x1a1024); l.hemi.intensity = 0.72;
        l.key.color.set(0xffe6d0); l.key.intensity = 1.45; l.key.position.set(2.4, 3.2, 2.6);
        l.fill.color.set(0x8fa8ff); l.fill.intensity = 0.58;
        l.rim.color.set(0xc39bff); l.rim.intensity = 0.95; l.rim.position.set(-0.4, 2.5, -2.6);
        l.warm.color.set(0xff9edb); l.warm.intensity = 0.32;
      }
      this.ground();
      this.log('场景 → ' + this.sceneId);
    }

    ground() {
      // 切场景时唯一允许的位置操作：脚底归零，不做任何重力/物理
      if (this.group) this.group.position.set(0, 0, 0);
      this.baseTime = 0;
    }

    screenshot() {
      this.renderer.render(this.scene, this.camera);
      return this.canvas.toDataURL('image/png');
    }

    // ---- PC LooksPresets.json 兼容 ----
    toPCLook(name) {
      const sliders = {};
      Object.keys(PC_MAP).forEach((k) => { sliders[k] = 0; });
      Object.keys(this.morphValues).forEach((k) => {
        const pc = Object.keys(PC_MAP).find((x) => PC_MAP[x] === k);
        if (pc) sliders[pc] = this.morphValues[k];
      });
      Object.keys(this.shapeValues).forEach((k) => {
        const pc = Object.keys(PC_MAP).find((x) => PC_MAP[x] === k);
        if (pc) sliders[pc] = this.shapeValues[k];
      });
      return {
        name: name || 'Android 预设',
        sliders: sliders,
        skinColor: hexToRgb(this.colors.skin),
        eyeColor: hexToRgb(this.colors.eye),
        hairColor: hexToRgb(this.colors.hair),
        outfit: this.currentOutfit.slice(),
        hairStyle: this.currentHair
      };
    }

    fromPCLook(preset) {
      if (!preset) return;
      const sliders = preset.sliders || preset;
      Object.keys(PC_MAP).forEach((pc) => {
        if (sliders[pc] == null) return;
        const key = PC_MAP[pc];
        const v = clamp(parseFloat(sliders[pc]), -1, 1);
        if (MORPH_PAIRS.some((p) => p.key === key)) this.morphValues[key] = v;
        else this.shapeValues[key] = v;
      });
      if (preset.skinColor) this.colors.skin = rgbHex(preset.skinColor);
      if (preset.eyeColor) this.colors.eye = rgbHex(preset.eyeColor);
      if (preset.hairColor) this.colors.hair = rgbHex(preset.hairColor);
      this.applyMorphs();
      this.applyShape();
      this.setColors();
      if (preset.outfit) this.setOutfit(preset.outfit);
      if (preset.hairStyle) this.setHair(preset.hairStyle);
    }
  }

  function rgbHex(a) {
    if (!a) return '#ffffff';
    if (typeof a === 'string') return a;
    if (a.length >= 3) {
      const r = Math.round(clamp(a[0], 0, 1) * 255);
      const g = Math.round(clamp(a[1], 0, 1) * 255);
      const b = Math.round(clamp(a[2], 0, 1) * 255);
      return '#' + [r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('');
    }
    return '#ffffff';
  }

  const _q1 = new THREE.Quaternion();
  const _q2 = new THREE.Quaternion();
  const _tgt = new THREE.Vector3();
  const _one = new THREE.Vector3(1, 1, 1);

  global.Avatar = Avatar;
  global.AVATAR_CATALOG = { FILES, CLOTHES, MORPH_PAIRS, SHAPE_FIELDS, ANIMS, ANIM_LABELS, PC_MAP, BASE, SCULPT_NODES, SKIN_NODES, NODE_AXES };
})(window);




