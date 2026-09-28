/* =========================================================
   lab.js — 물체를 잡아당기는 힘 실험실 (그리기 · 계기판 · 조작 · 미션)
   ---------------------------------------------------------
   계산은 gravity.js 가 하고, 이 파일은 그것을 '보이게' 만든다.

   화면의 핵심 장치 세 가지
     ① 지구 둘레 어디에 나무를 심어도 **사과는 지구 중심 쪽으로** 떨어진다.
        학습지 3쪽의 '네 그루 나무' 그림이 묻는 것이 이것이다.
     ② 장소를 바꾸면 **질량 막대는 그대로, 무게 막대만 줄어든다.**
        두 막대를 나란히 두는 것이 이 앱의 전부다.
     ③ 양팔저울과 용수철저울을 **나란히** 놓는다. 달로 가면
        양팔저울은 그대로 균형이고 용수철만 덜 늘어난다 — 재는 것이 다르기 때문이다.

   ⚠ **그려진 길이가 곧 값이다.**
     막대 길이 · 화살표 길이 · 용수철이 늘어난 길이는 모두 엔진 값에 정비례시킨다.
     (다른 앱에서 이것이 어긋나 오개념을 줄 뻔했다 — CLAUDE.md 참고)

   ⚠ 애니메이션이 없으므로 requestAnimationFrame 을 돌리지 않는다.
   ========================================================= */
(function () {
  "use strict";

  var G = window.Gravity;

  var S = {
    scene: "dir",
    thing: "apple",
    place: "earth",
    treeDeg: 90,
    mission: null, predictPick: null, missionState: "ready"
  };

  var canvas, ctx, cssW = 900, cssH = 556;
  var records = [];
  var seen = { place: {}, tree: {}, scaleSeen: {}, springSeen: {} };

  var COL = { ink: "#e2e8f0", faint: "#64748b", line: "#94a3b8",
              mass: "#4ade80", weight: "#fbbf24", earth: "#60a5fa" };

  function $(id) { return document.getElementById(id); }
  function clamp(v, a, b) { return G.clamp(v, a, b); }
  function fmt(v, n) { return (Math.round(v * Math.pow(10, n == null ? 2 : n)) / Math.pow(10, n == null ? 2 : n)).toFixed(n == null ? 2 : n); }

  function roundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  /* ---------------------------------------------------------
     1. 미션
        ⚠ `setup` 이 **정답 자리이면 안 된다.** 시작하자마자 깨지면 미션이 아니다.
           그래서 달을 묻는 미션은 모두 **지구에서 시작**한다.
     --------------------------------------------------------- */
  var MISSIONS = [
    {
      id: 1, star: "🍎", title: "지구 반대편의 사과",
      story: "지구 <b>여러 곳</b>에 나무가 서 있다. 지구 <b>반대편</b>(아래쪽)에 있는 나무에서 " +
             "사과가 익어 떨어졌다. 사과는 <b>어느 쪽</b>으로 떨어질까?",
      scene: "dir", setup: { treeDeg: 90 }, allow: ["tree"],
      predict: { q: "지구 반대편 나무의 사과가 떨어지는 방향은?",
                 opts: ["우주 바깥쪽으로", "지구 중심 쪽으로", "옆으로"], ans: 1 },
      goals: [{ key: "treeDown", text: "나무를 <b>지구 아래쪽</b>(180°~360°)에 심어 보기" }],
      why: "<b>지구 중심 쪽</b>입니다. 어디에 서 있든 마찬가지예요.<br>" +
           "중력은 <b>지구가 물체를 당기는 힘</b>이고, 그 방향은 언제나 <b>지구 중심 방향</b>입니다.<br>" +
           "그래서 지구 반대편 사람도 '아래'로 떨어진다고 느낍니다 — " +
           "그 사람의 '아래'가 곧 <b>지구 중심 쪽</b>이니까요."
    },
    {
      id: 2, star: "⚖️", title: "달에 가면 질량은?",
      story: "질량 <b>1 kg</b>인 책을 우주선에 싣고 <b>달</b>에 갔다. 달에서 이 책의 <b>질량</b>은 얼마일까?",
      scene: "mass", setup: { thing: "book", place: "earth" }, allow: ["thing", "place"],
      predict: { q: "달에서 책의 질량은?",
                 opts: ["1 kg 그대로", "6분의 1인 약 0.17 kg", "6배인 6 kg"], ans: 0 },
      goals: [{ key: "moonSeen", text: "장소를 <b>🌕 달</b>로 바꿔 질량 확인하기" }],
      why: "<b>1 kg 그대로</b>입니다.<br>" +
           "질량은 <b>물체가 원래 가지고 있는 고유한 양</b>이에요. 달에 갔다고 책이 줄어들지 않으니 " +
           "질량도 변하지 않습니다.<br>" +
           "<b>중력이 바뀌어도 질량은 바뀌지 않습니다.</b>"
    },
    {
      id: 3, star: "🪶", title: "달에 가면 무게는?",
      story: "같은 책(질량 1 kg)의 <b>무게</b>는 어떨까? 지구에서는 약 <b>9.8 N</b> 이었다.",
      scene: "mass", setup: { thing: "book", place: "earth" }, allow: ["thing", "place"],
      predict: { q: "달에서 책의 무게는?",
                 opts: ["9.8 N 그대로", "6분의 1인 약 1.63 N", "6배인 약 58.8 N"], ans: 1 },
      goals: [{ key: "moonSeen", text: "장소를 <b>🌕 달</b>로 바꿔 무게 확인하기" }],
      why: "<b>약 1.63 N</b> — 지구에서의 <b>6분의 1</b>입니다.<br>" +
           "무게는 <b>물체에 작용하는 중력의 크기</b>예요. 달의 중력이 지구의 6분의 1이니 " +
           "무게도 6분의 1이 됩니다. (9.8 ÷ 6 = 1.63)<br>" +
           "<b>중력이 바뀌면 무게는 바뀝니다.</b> 질량과 정반대죠."
    },
    {
      id: 4, star: "🥄", title: "달에서도 추 6개일까",
      story: "지구에서 양팔저울 왼쪽에 <b>사과</b>를, 오른쪽에 <b>50 g 짜리 추 6개</b>를 올렸더니 " +
             "균형을 이루었다. <b>달</b>에서도 균형을 이루려면 추를 몇 개 올려야 할까?",
      scene: "scale", setup: { thing: "apple", place: "earth" }, allow: ["thing", "place"],
      predict: { q: "달에서 균형을 이루려면 추는 몇 개?",
                 opts: ["6개 그대로", "1개", "36개"], ans: 0 },
      goals: [{ key: "moonScale", text: "<b>🌕 달</b>에서 양팔저울 확인하기" }],
      why: "<b>6개 그대로</b>입니다.<br>" +
           "양팔저울은 <b>양쪽에 같은 중력이 걸립니다.</b> 사과도 6분의 1로 가벼워지고 " +
           "추도 6분의 1로 가벼워지니, 균형은 그대로예요.<br>" +
           "그래서 <b>양팔저울로 재는 것은 질량</b>입니다."
    },
    {
      id: 5, star: "🪝", title: "용수철은 얼마나 늘어날까",
      story: "지구에서 용수철에 <b>사과</b>를 매달았더니 <b>6 cm</b> 늘어났다. " +
             "<b>달</b>에서 같은 사과를 매달면 몇 cm 늘어날까?",
      scene: "scale", setup: { thing: "apple", place: "earth" }, allow: ["thing", "place"],
      predict: { q: "달에서 용수철이 늘어나는 길이는?",
                 opts: ["6 cm 그대로", "6분의 1인 1 cm", "6배인 36 cm"], ans: 1 },
      goals: [{ key: "moonScale", text: "<b>🌕 달</b>에서 용수철저울 확인하기" }],
      why: "<b>1 cm</b> 입니다 — 6 cm 의 <b>6분의 1</b>.<br>" +
           "용수철은 <b>잡아당기는 힘(무게)만큼</b> 늘어납니다. 달에서는 사과의 무게가 " +
           "6분의 1이 되니 늘어나는 길이도 6분의 1이에요.<br>" +
           "그래서 <b>용수철저울로 재는 것은 무게</b>입니다."
    },
    {
      id: 6, star: "🔍", title: "두 저울은 무엇을 재나",
      story: "이제 정리해 보자. <b>양팔저울</b>과 <b>용수철저울</b>은 각각 무엇을 재는 것일까? " +
             "지구와 달에서 <b>둘 다</b> 확인하고 답하자.",
      scene: "scale", setup: { thing: "apple", place: "earth" }, allow: ["thing", "place"],
      predict: { q: "두 저울이 재는 것은?",
                 opts: ["둘 다 무게", "둘 다 질량",
                        "양팔저울은 질량, 용수철저울은 무게"], ans: 2 },
      goals: [
        { key: "scaleEarth", text: "<b>🌏 지구</b>에서 두 저울 보기" },
        { key: "scaleMoon",  text: "<b>🌕 달</b>에서 두 저울 보기" }
      ],
      why: "<b>양팔저울은 질량, 용수철저울은 무게</b>를 잽니다.<br>" +
           "· <b>양팔저울</b> — 양쪽에 같은 중력이 걸려 서로 지워진다. 그래서 " +
           "어디서 재도 추 개수가 같다 → <b>질량</b><br>" +
           "· <b>용수철저울</b> — 잡아당기는 힘만큼 늘어난다. 중력이 약해지면 덜 늘어난다 → <b>무게</b><br>" +
           "단위도 다릅니다 — 질량은 <b>g · kg</b>, 무게는 <b>N(뉴턴)</b>."
    }
  ];

  /* ---------------------------------------------------------
     2. 화면 만들기
     --------------------------------------------------------- */
  function layout() {
    if (!canvas) return;
    var r = canvas.getBoundingClientRect();
    cssW = Math.max(320, Math.round(r.width || 900));
    cssH = Math.max(200, Math.round(r.height || cssW / 1.62));
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function sceneKind() {
    if (S.scene === "mission") return S.mission ? S.mission.scene : "dir";
    return S.scene;
  }

  function draw() {
    if (!ctx) return;
    var g = ctx;
    var grad = g.createLinearGradient(0, 0, 0, cssH);
    grad.addColorStop(0, "#0b1220"); grad.addColorStop(1, "#1e293b");
    g.fillStyle = grad; g.fillRect(0, 0, cssW, cssH);
    var k = sceneKind();
    if (k === "dir") drawDir(g);
    else if (k === "mass") drawMass(g);
    else drawScale(g);
  }

  /* ---- 장면 ① 중력의 방향 ----
     학습지 3쪽의 그림 그대로 — 지구 둘레 네 그루 나무.
     ⚠ 화살표는 **반드시 중심을 향해야** 한다. 이 장면이 주장하는 것이 그것뿐이다. */
  var FIXED_TREES = [90, 0, 270, 180];       // 위 · 오른쪽 · 아래 · 왼쪽

  function drawDir(g) {
    var cx = cssW * 0.5, cy = cssH * 0.52;
    var R = Math.min(cssW * 0.22, cssH * 0.34);

    /* 지구 */
    var eg = g.createRadialGradient(cx - R * 0.3, cy - R * 0.3, R * 0.1, cx, cy, R);
    eg.addColorStop(0, "#7dd3fc"); eg.addColorStop(1, "#1d4ed8");
    g.fillStyle = eg;
    g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "rgba(226,232,240,.5)"; g.lineWidth = 2; g.stroke();

    /* 중심 */
    g.fillStyle = "#fde047";
    g.beginPath(); g.arc(cx, cy, 5, 0, Math.PI * 2); g.fill();
    g.fillStyle = COL.ink; g.font = "bold 13px sans-serif"; g.textAlign = "center";
    g.fillText("지구 중심", cx, cy + 22);

    /* 화살표 하나 — 나무 자리에서 **중심 쪽**으로. 길이는 모두 같다(중력의 크기가 같으므로) */
    var ARROW = R * 0.62;
    function tree(deg, main) {
      var a = deg * Math.PI / 180;
      var ox = Math.cos(a), oy = -Math.sin(a);          // 화면 y 는 아래가 +
      var tx = cx + ox * R, ty = cy + oy * R;

      /* 나무 */
      g.save();
      g.translate(tx, ty);
      g.rotate(Math.atan2(oy, ox) + Math.PI / 2);
      g.fillStyle = "#78350f";
      g.fillRect(-2.5, -16, 5, 16);
      g.fillStyle = main ? "#22c55e" : "#15803d";
      g.beginPath(); g.arc(0, -22, 12, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#ef4444";
      g.beginPath(); g.arc(0, -22, 3.5, 0, Math.PI * 2); g.fill();
      g.restore();

      /* 떨어지는 방향 — 엔진이 준 단위 벡터를 그대로 쓴다 */
      var d = G.fallDirection(deg);
      var sx = tx, sy = ty;
      var ex = sx + d.x * ARROW, ey = sy - d.y * ARROW;   // 엔진의 y 는 위가 +
      g.strokeStyle = main ? "#fde047" : "rgba(253,224,71,.55)";
      g.lineWidth = main ? 4 : 2.5; g.lineCap = "round";
      g.beginPath(); g.moveTo(sx, sy); g.lineTo(ex, ey); g.stroke();
      var ang = Math.atan2(ey - sy, ex - sx);
      g.fillStyle = main ? "#fde047" : "rgba(253,224,71,.55)";
      g.beginPath();
      g.moveTo(ex + Math.cos(ang) * 9, ey + Math.sin(ang) * 9);
      g.lineTo(ex + Math.cos(ang + 2.5) * 9, ey + Math.sin(ang + 2.5) * 9);
      g.lineTo(ex + Math.cos(ang - 2.5) * 9, ey + Math.sin(ang - 2.5) * 9);
      g.closePath(); g.fill();
      g.lineCap = "butt";
    }

    FIXED_TREES.forEach(function (d) { tree(d, false); });
    tree(S.treeDeg, true);

    g.fillStyle = COL.faint; g.font = "14px sans-serif"; g.textAlign = "left";
    g.fillText("🍎 어디에 심어도 사과는 지구 중심 쪽으로 떨어진다", 16, 26);
    g.fillStyle = "#fde047"; g.font = "bold 14px sans-serif";
    g.fillText("내가 심은 나무 : " + S.treeDeg + "°", 16, 48);

    g.fillStyle = COL.ink; g.font = "bold 15px sans-serif"; g.textAlign = "center";
    g.fillText("중력의 방향 = 지구 중심 방향", cx, cssH - 18);
  }

  /* ---- 장면 ② 질량과 무게 ----
     두 막대의 **눈금이 서로 다르다**(kg 과 N). 각각은 0 에서 정비례하므로
     "장소를 바꾸면 아래 막대만 줄어든다"가 그대로 보인다. */
  function drawMass(g) {
    var inf = G.info(S.thing, S.place);
    var earth = G.info(S.thing, "earth");

    /* 물체 */
    g.font = "58px sans-serif"; g.textAlign = "center";
    g.fillText(inf.emoji, cssW * 0.16, cssH * 0.34);
    g.fillStyle = COL.ink; g.font = "bold 20px sans-serif";
    g.fillText(inf.name, cssW * 0.16, cssH * 0.34 + 36);
    g.fillStyle = COL.faint; g.font = "15px sans-serif";
    g.fillText(inf.placeEmoji + " " + inf.placeName + " 에서", cssW * 0.16, cssH * 0.34 + 60);

    /* 두 막대 — 눈금은 **가장 무거운 물체의 지구 값**으로 고정한다.
       고정 눈금이라야 물체를 바꿔도, 장소를 바꿔도 길이를 서로 견줄 수 있다. */
    var maxMassKg = 0;
    G.THINGS.forEach(function (t) { maxMassKg = Math.max(maxMassKg, t.massKg); });
    var fullMass = maxMassKg;
    var fullWeight = G.weightN(maxMassKg, "earth");

    var bx = cssW * 0.34, bw = cssW * 0.58;
    var rows = [
      { label: "질량 (변하지 않는다)", val: inf.massKg, full: fullMass,
        text: fmt(inf.massKg, 3) + " kg  (" + fmt(inf.massG, 0) + " g)", col: COL.mass },
      { label: "무게 (중력의 크기)", val: inf.weightN, full: fullWeight,
        text: fmt(inf.weightN, 2) + " N", col: COL.weight }
    ];
    rows.forEach(function (r, i) {
      var y = cssH * (0.26 + i * 0.26);
      g.fillStyle = COL.ink; g.font = "bold 16px sans-serif"; g.textAlign = "left";
      g.fillText(r.label, bx, y - 10);
      g.fillStyle = "rgba(148,163,184,.22)";
      roundRect(g, bx, y, bw, 32, 6); g.fill();
      g.fillStyle = r.col;
      roundRect(g, bx, y, bw * clamp(r.val / r.full, 0, 1), 32, 6); g.fill();
      g.fillStyle = "#0b1220"; g.font = "bold 17px sans-serif";
      g.fillText(r.text, bx + 10, y + 22);

      /* 지구에서의 값에 눈금선 — 얼마나 줄었는지 한눈에 */
      var ev = (i === 0) ? earth.massKg : earth.weightN;
      var ex = bx + bw * clamp(ev / r.full, 0, 1);
      g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = 2;
      g.beginPath(); g.moveTo(ex, y - 6); g.lineTo(ex, y + 38); g.stroke();
      g.fillStyle = COL.faint; g.font = "12px sans-serif"; g.textAlign = "center";
      g.fillText("지구", ex, y + 52);
      g.textAlign = "left";
    });

    g.textAlign = "center";
    g.fillStyle = "#fde047"; g.font = "bold 19px sans-serif";
    g.fillText("질량 " + (inf.massKg === earth.massKg ? "그대로" : "변함") +
               "  ·  무게 " + fmt(inf.weightN / earth.weightN, 2) + " 배",
               cssW * 0.5, cssH * 0.86);
    /* ⚠ 좁은 무대(330px)에서 글자가 넘쳤다. 식의 이름은 오른쪽 계기판에 이미 있으므로
       여기서는 **숫자만** 적는다. */
    g.fillStyle = COL.ink; g.font = "15px sans-serif";
    g.fillText(fmt(inf.massKg, 2) + " kg × " + fmt(inf.g, 2) + " N/kg = " +
               fmt(inf.weightN, 2) + " N", cssW * 0.5, cssH * 0.86 + 26);
  }

  /* ---- 장면 ③ 두 저울 ----
     양팔저울(질량)과 용수철저울(무게)을 나란히. 달로 가면 한쪽만 변한다. */
  function drawScale(g) {
    var inf = G.info(S.thing, S.place);
    var earth = G.info(S.thing, "earth");

    g.fillStyle = COL.faint; g.font = "14px sans-serif"; g.textAlign = "left";
    g.fillText(inf.placeEmoji + " " + inf.placeName + " 에서 " + inf.name + " 을(를) 재고 있다", 16, 26);

    /* ── 왼쪽 : 양팔저울 ─────────────────────────── */
    var lx = cssW * 0.27, ly = cssH * 0.40, armW = Math.min(cssW * 0.18, 130);
    g.strokeStyle = COL.line; g.lineWidth = 3;
    g.beginPath(); g.moveTo(lx, ly); g.lineTo(lx, ly + cssH * 0.22); g.stroke();
    /* 접시는 **언제나 수평** — 양쪽 질량이 같으므로 어디서 재도 균형이다 */
    g.beginPath(); g.moveTo(lx - armW, ly); g.lineTo(lx + armW, ly); g.stroke();
    [-1, 1].forEach(function (s) {
      g.beginPath(); g.moveTo(lx + s * armW, ly); g.lineTo(lx + s * armW, ly + 16); g.stroke();
      g.fillStyle = "rgba(148,163,184,.45)";
      roundRect(g, lx + s * armW - 30, ly + 16, 60, 8, 3); g.fill();
    });
    g.font = "26px sans-serif"; g.textAlign = "center";
    g.fillText(inf.emoji, lx - armW, ly + 8);
    /* 추 — 개수가 곧 질량이다.
       ⚠ 수박(5 kg)은 추가 100개라 다 그리면 무대 위로 넘친다(검증에서 걸렸다).
          **12개까지만 그리고 그렇게 적는다** — 정확한 개수는 아래에 숫자로 쓴다.
          (전자기 유도의 검류계 · 소비 전력의 '60칸까지만'과 같은 규칙) */
    var cnt = Math.round(inf.count);
    var shown = Math.min(cnt, 12);
    for (var i = 0; i < shown; i++) {
      var col = i % 6, row = Math.floor(i / 6);
      g.fillStyle = "#94a3b8";
      roundRect(g, lx + armW - 26 + col * 9, ly + 10 - row * 11, 7, 9, 2); g.fill();
    }
    if (cnt > shown) {
      g.fillStyle = COL.faint; g.font = "bold 12px sans-serif"; g.textAlign = "left";
      g.fillText("…", lx + armW + 32, ly + 6);
    }
    g.fillStyle = COL.ink; g.font = "bold 15px sans-serif";
    g.fillText("⚖️ 양팔저울", lx, ly + cssH * 0.22 + 26);
    g.fillStyle = COL.mass; g.font = "bold 17px sans-serif";
    g.fillText("추 " + cnt + "개 (" + G.WEIGHT_UNIT_G + " g 짜리)", lx, ly + cssH * 0.22 + 50);
    g.fillStyle = COL.faint; g.font = "13px sans-serif";
    g.fillText("재는 것 : 질량 " + fmt(inf.massG, 0) + " g" +
               (cnt > shown ? "  (그림은 12개까지)" : ""), lx, ly + cssH * 0.22 + 70);

    /* ── 오른쪽 : 용수철저울 ─────────────────────── */
    var rx = cssW * 0.72, top = cssH * 0.16;
    /* 늘어난 길이를 **그대로 픽셀에 비례**시킨다.
       ⚠ 눈금을 '가장 긴 물체'에 맞추면 안 된다. 수박은 100 cm 나 늘어나서
          학습지의 사과(지구 6 cm · 달 1 cm)가 8 px 와 1 px 가 되어 보이지 않았다.
          그래서 검류계와 같은 방식으로 **눈금을 20 cm 로 고정**하고,
          넘으면 끝까지 늘린 채 알린다. 눈금이 고정이므로 길이끼리 견줄 수 있다. */
    var FULL_CM = 20;
    var pxPerCm = (cssH * 0.44) / FULL_CM;
    var over = inf.stretchCm > FULL_CM;
    var coil = Math.min(inf.stretchCm, FULL_CM) * pxPerCm;

    g.strokeStyle = COL.line; g.lineWidth = 3;
    g.beginPath(); g.moveTo(rx - 40, top); g.lineTo(rx + 40, top); g.stroke();

    /* 용수철 — 늘어난 길이만큼 길어진다 */
    var natural = cssH * 0.10;
    var len = natural + coil;
    g.strokeStyle = "#cbd5e1"; g.lineWidth = 2.5;
    g.beginPath();
    var turns = 8;
    for (var t2 = 0; t2 <= turns * 12; t2++) {
      var f = t2 / (turns * 12);
      var yy = top + len * f;
      var xx = rx + Math.sin(f * turns * Math.PI * 2) * 13;
      if (t2 === 0) g.moveTo(xx, yy); else g.lineTo(xx, yy);
    }
    g.stroke();
    g.font = "28px sans-serif"; g.textAlign = "center";
    g.fillText(inf.emoji, rx, top + len + 26);

    /* 늘어난 길이 자 */
    var zeroY = top + natural;
    g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 1.5;
    g.setLineDash([4, 4]);
    g.beginPath(); g.moveTo(rx - 60, zeroY); g.lineTo(rx + 60, zeroY); g.stroke();
    g.setLineDash([]);
    g.fillStyle = COL.faint; g.font = "12px sans-serif"; g.textAlign = "right";
    g.fillText("원래 길이", rx - 66, zeroY + 4);

    if (coil > 1) {
      g.strokeStyle = COL.weight; g.lineWidth = 2;
      g.beginPath(); g.moveTo(rx + 52, zeroY); g.lineTo(rx + 52, zeroY + coil); g.stroke();
      [zeroY, zeroY + coil].forEach(function (yy) {
        g.beginPath(); g.moveTo(rx + 46, yy); g.lineTo(rx + 58, yy); g.stroke();
      });
      /* ⚠ 글자가 무대 오른쪽을 넘지 않게 한다. 넘칠 것 같으면 자 왼쪽에 쓴다. */
      var lbl = fmt(inf.stretchCm, 1) + " cm" + (over ? " ⚠ 눈금 밖" : "");
      g.font = "bold 14px sans-serif";
      var lw = g.measureText(lbl).width;
      g.fillStyle = COL.weight;
      if (rx + 64 + lw + 6 <= cssW) { g.textAlign = "left"; g.fillText(lbl, rx + 64, zeroY + coil / 2 + 5); }
      else { g.textAlign = "right"; g.fillText(lbl, rx - 70, zeroY + coil / 2 + 5); }
    }

    g.fillStyle = COL.ink; g.font = "bold 15px sans-serif"; g.textAlign = "center";
    g.fillText("🪝 용수철저울", rx, cssH * 0.82);
    g.fillStyle = COL.weight; g.font = "bold 17px sans-serif";
    g.fillText(fmt(inf.weightN, 2) + " N", rx, cssH * 0.82 + 24);
    g.fillStyle = COL.faint; g.font = "13px sans-serif";
    g.fillText("재는 것 : 무게 (지구의 " + fmt(inf.stretchCm / earth.stretchCm, 2) + " 배)",
               rx, cssH * 0.82 + 44);
  }

  /* ---------------------------------------------------------
     3. 계기판
     --------------------------------------------------------- */
  function setBar(id, val, full) {
    $(id).querySelector(".bar-fill").style.width = clamp(val / full * 100, 0, 100) + "%";
  }
  function barText(id, t) { $(id).querySelector(".bar-val").textContent = t; }
  function ro(i, name, val, unit) {
    $("roName" + i).textContent = name; $("roVal" + i).textContent = val;
    $("roUnit" + i).textContent = unit || "";
  }

  function updatePanel() {
    var k = sceneKind();
    var inf = G.info(S.thing, S.place);
    var earth = G.info(S.thing, "earth");
    var maxMassKg = 0;
    G.THINGS.forEach(function (t) { maxMassKg = Math.max(maxMassKg, t.massKg); });

    if (k === "dir") {
      $("gaugeTitle").textContent = "🍎 중력의 방향";
      $("gaugeSub").innerHTML = "어디에 서 있어도 <b>지구 중심 쪽</b>";
      $("barName1").textContent = "나무 위치";
      $("barName2").textContent = "화살표 방향";
      $("rowB").classList.remove("hidden");
      setBar("barA", S.treeDeg, 360); barText("barA", S.treeDeg + "°");
      setBar("barB", 1, 1); barText("barB", "지구 중심");
      ro(1, "나무 위치", S.treeDeg, " °");
      ro(2, "떨어지는 방향", "지구 중심", "");
      ro(3, "중력", "지구가 물체를 당기는 힘", "");
      ro(4, "방향은 언제나", "중심 쪽", "");
      $("fLaw").innerHTML = '중력의 방향 = <span class="k">지구 중심</span> 방향';
      $("fWhy").innerHTML = '<em>나무를 어디에 심어도 화살표는 모두 <b>한 점(중심)</b>에서 만난다</em>';
      $("graphTitle").textContent = "📈 질량과 무게";
      $("graphSub").innerHTML = "질량이 늘면 무게도 비례해서 는다";

    } else if (k === "scale") {
      $("gaugeTitle").textContent = "🎚️ 두 저울";
      $("gaugeSub").innerHTML = "무엇을 재는지가 <b>다르다</b>";
      $("barName1").textContent = "양팔저울(추)";
      $("barName2").textContent = "용수철(늘어남)";
      $("rowB").classList.remove("hidden");
      var maxCnt = G.balanceCount(maxMassKg);
      var maxStr = G.stretchCm(maxMassKg, "earth");
      setBar("barA", inf.count, maxCnt); barText("barA", Math.round(inf.count) + " 개");
      setBar("barB", inf.stretchCm, maxStr); barText("barB", fmt(inf.stretchCm, 1) + " cm");
      ro(1, "추 개수", Math.round(inf.count), " 개");
      ro(2, "용수철", fmt(inf.stretchCm, 1), " cm");
      ro(3, "지구 대비 추", fmt(inf.count / earth.count, 2), " 배");
      ro(4, "지구 대비 용수철", fmt(inf.stretchCm / earth.stretchCm, 2), " 배");
      $("fLaw").innerHTML = '양팔저울 → <span class="t">질량</span> &nbsp;·&nbsp; ' +
                            '용수철저울 → <span class="k">무게</span>';
      $("fWhy").innerHTML = '<em>달에 가면 추 개수는 <b>그대로</b>, 용수철은 <b>6분의 1</b>만 늘어난다</em>';
      $("graphTitle").textContent = "📈 질량과 무게";
      $("graphSub").innerHTML = "질량이 늘면 무게도 비례해서 는다";

    } else {
      $("gaugeTitle").textContent = "⚖️ 질량과 무게";
      $("gaugeSub").innerHTML = "장소를 바꾸면 <b>무엇이</b> 변할까";
      $("barName1").textContent = "질량";
      $("barName2").textContent = "무게";
      $("rowB").classList.remove("hidden");
      setBar("barA", inf.massKg, maxMassKg); barText("barA", fmt(inf.massKg, 2) + " kg");
      setBar("barB", inf.weightN, G.weightN(maxMassKg, "earth"));
      barText("barB", fmt(inf.weightN, 2) + " N");
      ro(1, "질량", fmt(inf.massKg, 2), " kg");
      ro(2, "무게", fmt(inf.weightN, 2), " N");
      ro(3, "중력", fmt(inf.g, 2), " N/kg");
      ro(4, "지구와 견주면", "질량 1.00 · 무게 " + fmt(inf.weightN / earth.weightN, 2), " 배");
      $("fLaw").innerHTML = '무게(N) = <span class="k">질량(kg)</span> × <span class="t">중력(N/kg)</span>';
      $("fWhy").innerHTML = (S.place === "earth")
        ? '<em>지구에서 질량 1 kg 인 물체의 무게는 약 <b>9.8 N</b></em>'
        : '<em>달의 중력은 지구의 <b>6분의 1</b> — 질량은 그대로, 무게만 6분의 1</em>';
      $("graphTitle").textContent = "📈 질량과 무게";
      $("graphSub").innerHTML = "질량이 늘면 무게도 비례해서 는다";
    }

    $("tip").textContent = tipText();
    syncMissionGoals();
  }

  function tipText() {
    var k = sceneKind();
    if (k === "dir") return "나무를 이리저리 옮겨 보세요 — 화살표는 늘 중심을 향합니다";
    if (k === "scale") return "장소를 달로 바꿔 두 저울을 비교하세요";
    return "장소를 바꾸면 어느 막대가 변하나요?";
  }

  /* ---------------------------------------------------------
     4. 그래프 — 질량 vs 무게 (두 장소를 함께 그린다)
     --------------------------------------------------------- */
  function drawGraph() {
    var c = $("graph");
    if (!c) return;
    var r = c.getBoundingClientRect();
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var w = Math.max(200, Math.round(r.width)), h = Math.max(100, Math.round(r.height));
    if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    var g = c.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = "#fff"; g.fillRect(0, 0, w, h);
    var pad = 32;
    g.strokeStyle = "#cbd5e1"; g.lineWidth = 1;
    g.beginPath(); g.moveTo(pad, h - pad); g.lineTo(w - 8, h - pad);
    g.moveTo(pad, 8); g.lineTo(pad, h - pad); g.stroke();

    var maxMassKg = 0;
    G.THINGS.forEach(function (t) { maxMassKg = Math.max(maxMassKg, t.massKg); });
    var maxW = G.weightN(maxMassKg, "earth");
    function X(m) { return pad + (w - pad - 10) * clamp(m / maxMassKg, 0, 1); }
    function Y(n) { return (h - pad) - (h - pad - 10) * clamp(n / maxW, 0, 1); }

    /* 두 직선 — 지구와 달. 둘 다 원점을 지나는 직선(비례)이다. */
    [["earth", "#2563eb"], ["moon", "#94a3b8"]].forEach(function (p) {
      g.strokeStyle = p[1]; g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(X(0), Y(0));
      g.lineTo(X(maxMassKg), Y(G.weightN(maxMassKg, p[0])));
      g.stroke();
    });

    /* 지금 고른 물체 */
    var inf = G.info(S.thing, S.place);
    g.fillStyle = S.place === "earth" ? "#2563eb" : "#475569";
    g.beginPath(); g.arc(X(inf.massKg), Y(inf.weightN), 5.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#334155"; g.font = "11px sans-serif"; g.textAlign = "center";
    g.fillText(inf.name, X(inf.massKg), Y(inf.weightN) - 10);

    g.fillStyle = "#64748b"; g.font = "12px sans-serif"; g.textAlign = "center";
    g.fillText("질량 (kg) →", w / 2, h - 8);
    g.save(); g.translate(12, h / 2); g.rotate(-Math.PI / 2);
    g.fillText("← 무게 (N)", 0, 0); g.restore();
  }

  /* ---------------------------------------------------------
     5. 조작 패널
     --------------------------------------------------------- */
  function syncControls() {
    var k = sceneKind();
    var allow = (S.scene === "mission" && S.mission) ? S.mission.allow : null;
    document.querySelectorAll("[data-for]").forEach(function (el) {
      var scenes = el.getAttribute("data-for").split(/\s+/);
      var need = el.getAttribute("data-need");
      var okScene = scenes.indexOf(S.scene) >= 0 || scenes.indexOf(k) >= 0;
      var okNeed = true;
      if (S.scene === "mission" && need) okNeed = allow && allow.indexOf(need) >= 0;
      el.classList.toggle("hidden", !(okScene && okNeed));
    });
    $("missionCard").classList.toggle("hidden", S.scene !== "mission");
    var side = (S.treeDeg > 45 && S.treeDeg < 135) ? "위쪽"
             : (S.treeDeg >= 135 && S.treeDeg < 225) ? "왼쪽"
             : (S.treeDeg >= 225 && S.treeDeg < 315) ? "아래쪽" : "오른쪽";
    $("valTree").textContent = side + " (" + S.treeDeg + "°)";
  }

  function setChips(id, val) {
    var w = $(id); if (!w) return;
    w.querySelectorAll(".chip").forEach(function (b) {
      b.classList.toggle("on", b.getAttribute("data-val") === String(val));
    });
  }

  /* ---------------------------------------------------------
     6. 미션
     --------------------------------------------------------- */
  function loadProgress() {
    try { return JSON.parse(sessionStorage.getItem("gv_missions") || "[]"); } catch (e) { return []; }
  }
  function saveProgress(l) { try { sessionStorage.setItem("gv_missions", JSON.stringify(l)); } catch (e) {} }

  function renderMissionList() {
    var done = loadProgress(), host = $("missionList");
    host.innerHTML = "";
    MISSIONS.forEach(function (M) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "mcard" + (S.mission && S.mission.id === M.id ? " on" : "") +
                    (done.indexOf(M.id) >= 0 ? " done" : "");
      b.innerHTML = '<span class="mno">미션 ' + M.id + (done.indexOf(M.id) >= 0 ? " ✅" : "") + '</span>' +
                    '<span class="mtitle"><span class="mstar">' + M.star + '</span> ' + M.title + '</span>';
      b.addEventListener("click", function () { pickMission(M); });
      host.appendChild(b);
    });
    $("missionScore").textContent = done.length + " / " + MISSIONS.length;
  }

  function pickMission(M) {
    S.scene = "mission";
    $("scenes").querySelectorAll(".scene-btn").forEach(function (x) {
      x.classList.toggle("on", x.getAttribute("data-scene") === "mission");
    });
    S.mission = M; S.predictPick = null;
    S.missionState = M.predict ? "predict" : "ready";
    Object.keys(M.setup || {}).forEach(function (kk) { S[kk] = M.setup[kk]; });
    seen = { place: {}, tree: {}, scaleSeen: {}, springSeen: {} };
    $("rngTree").value = S.treeDeg;
    setChips("chipThing", S.thing); setChips("chipPlace", S.place);
    syncControls(); renderMissionList(); renderMissionBody(); refresh();
  }

  function renderMissionBody() {
    var M = S.mission, body = $("missionBody");
    if (!M) { body.classList.add("hidden"); return; }
    body.classList.remove("hidden");
    $("mTitle").textContent = M.star + " 미션 " + M.id + " · " + M.title;
    $("mStory").innerHTML = M.story;

    var pd = $("mPredict");
    if (M.predict && S.missionState === "predict") {
      pd.classList.remove("hidden");
      $("mQ").innerHTML = M.predict.q;
      var opts = $("mOpts"); opts.innerHTML = "";
      M.predict.opts.forEach(function (t, i) {
        var b = document.createElement("button");
        b.type = "button"; b.className = "opt";
        /* 예측 보기에는 굵은 글씨를 쓰지 않는다 — 정답만 굵으면 답이 드러난다(2026-09-28). */
        b.innerHTML = String(t).replace(/<\/?b>/g, "");
        b.addEventListener("click", function () {
          S.predictPick = i; S.missionState = "ready"; renderMissionBody();
        });
        opts.appendChild(b);
      });
    } else pd.classList.add("hidden");

    var gl = $("mGoals");
    if (M.goals && S.missionState !== "predict") {
      gl.classList.remove("hidden");
      gl.innerHTML = '<div class="q">목표</div>' + M.goals.map(function (gg) {
        var ok = checkGoal(gg.key);
        return '<div class="goal' + (ok ? " ok" : "") + '">' + (ok ? "✅ " : "⬜ ") + gg.text + '</div>';
      }).join("");
    } else gl.classList.add("hidden");

    var vd = $("mVerdict");
    if (S.missionState === "won") {
      vd.className = "verdict ok";
      vd.innerHTML = "<b>🎉 성공!</b>" + M.why +
        (M.predict && S.predictPick != null
          ? "<br><br>" + (S.predictPick === M.predict.ans
              ? "예측도 <b>맞았습니다.</b> 잘했어요!"
              : "예측은 달랐지만 <b>직접 확인해서 알아냈습니다.</b> 그것이 더 중요해요.")
          : "");
      vd.classList.remove("hidden");
    } else if (S.missionState === "predict") vd.classList.add("hidden");
    else {
      vd.className = "verdict no";
      vd.innerHTML = "<b>직접 확인하세요</b>목표를 모두 채우면 이유가 열립니다.";
      vd.classList.remove("hidden");
    }
  }

  function checkGoal(key) {
    switch (key) {
      case "treeDown": return !!seen.tree.down;
      case "moonSeen": return !!seen.place.moon;
      case "moonScale": return !!seen.scaleSeen.moon;
      case "scaleEarth": return !!seen.scaleSeen.earth;
      case "scaleMoon": return !!seen.scaleSeen.moon;
      default: return false;
    }
  }

  function noteSeen() {
    var k = sceneKind();
    if (k === "dir" && S.treeDeg >= 180 && S.treeDeg <= 360) seen.tree.down = true;
    if (k === "mass") seen.place[S.place] = true;
    if (k === "scale") seen.scaleSeen[S.place] = true;
  }

  function syncMissionGoals() {
    if (S.scene !== "mission" || !S.mission || S.missionState === "predict") return;
    var M = S.mission;
    if (!M.goals) return;
    var all = M.goals.every(function (gg) { return checkGoal(gg.key); });
    if (all && S.missionState !== "won") {
      S.missionState = "won";
      var done = loadProgress();
      if (done.indexOf(M.id) < 0) { done.push(M.id); saveProgress(done); }
      renderMissionList(); renderMissionBody();
    } else if (S.missionState !== "won") {
      var gl = $("mGoals");
      if (!gl.classList.contains("hidden")) {
        var rows = gl.querySelectorAll(".goal");
        M.goals.forEach(function (gg, i) {
          if (!rows[i]) return;
          var ok = checkGoal(gg.key);
          rows[i].className = "goal" + (ok ? " ok" : "");
          rows[i].innerHTML = (ok ? "✅ " : "⬜ ") + gg.text;
        });
      }
    }
  }

  /* ---------------------------------------------------------
     7. 실험 기록
     --------------------------------------------------------- */
  function addRecord() {
    var inf = G.info(S.thing, S.place);
    records.push({
      thing: inf.emoji + " " + inf.name,
      place: inf.placeEmoji + " " + inf.placeName,
      mass: fmt(inf.massKg, 2) + " kg",
      weight: fmt(inf.weightN, 2) + " N",
      count: Math.round(inf.count) + " 개",
      stretch: fmt(inf.stretchCm, 1) + " cm"
    });
    renderRecords();
    window.PdfKit.toast("기록했습니다. (" + records.length + "번째)", "ok");
  }

  function renderRecords() {
    var body = $("recBody");
    body.innerHTML = "";
    records.forEach(function (r, i) {
      var tr = document.createElement("tr");
      tr.innerHTML = "<td>" + (i + 1) + "</td><td>" + r.thing + "</td><td>" + r.place +
                     "</td><td><b>" + r.mass + "</b></td><td><b>" + r.weight +
                     "</b></td><td>" + r.count + "</td><td>" + r.stretch + "</td>";
      body.appendChild(tr);
    });
    $("recEmpty").classList.toggle("hidden", records.length > 0);
  }

  function refresh() { noteSeen(); draw(); updatePanel(); drawGraph(); }

  /* ---------------------------------------------------------
     8. 연결
     --------------------------------------------------------- */
  function bindChips(id, fn) {
    var w = $(id); if (!w) return;
    w.addEventListener("click", function (e) {
      var b = e.target.closest ? e.target.closest(".chip") : null;
      if (!b) return;
      w.querySelectorAll(".chip").forEach(function (x) { x.classList.remove("on"); });
      b.classList.add("on");
      fn(b.getAttribute("data-val"));
    });
  }

  function bind() {
    $("scenes").addEventListener("click", function (e) {
      var b = e.target.closest ? e.target.closest(".scene-btn") : null;
      if (!b) return;
      $("scenes").querySelectorAll(".scene-btn").forEach(function (x) { x.classList.remove("on"); });
      b.classList.add("on");
      S.scene = b.getAttribute("data-scene");
      if (S.scene === "mission" && !S.mission) pickMission(MISSIONS[0]);
      else { syncControls(); refresh(); }
      renderMissionList();
    });

    $("btnReset").addEventListener("click", function () {
      S.thing = "apple"; S.place = "earth"; S.treeDeg = 90;
      $("rngTree").value = 90;
      setChips("chipThing", "apple"); setChips("chipPlace", "earth");
      syncControls(); refresh();
    });
    $("btnRecord").addEventListener("click", addRecord);
    $("btnClearRec").addEventListener("click", function () {
      if (!records.length) return;
      if (!confirm("기록을 모두 지울까요?")) return;
      records.length = 0; renderRecords();
    });

    $("rngTree").addEventListener("input", function () {
      S.treeDeg = parseInt(this.value, 10);
      syncControls(); refresh();
    });
    bindChips("chipThing", function (v) { S.thing = v; refresh(); });
    bindChips("chipPlace", function (v) { S.place = v; refresh(); });

    if (window.ResizeObserver) {
      new ResizeObserver(function () { layout(); draw(); drawGraph(); }).observe(canvas);
    } else {
      window.addEventListener("resize", function () { layout(); draw(); drawGraph(); });
    }
  }

  function boot() {
    canvas = $("stage");
    layout(); bind(); syncControls();
    renderMissionList(); renderRecords(); refresh();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();

  window.GvLab = {
    S: S, MISSIONS: MISSIONS,
    _test: {
      set: function (k, v) { S[k] = v; syncControls(); refresh(); },
      scene: function (n) { S.scene = n; syncControls(); refresh(); },
      pick: function (id) { pickMission(MISSIONS[id - 1]); },
      answer: function (i) { S.predictPick = i; S.missionState = "ready"; renderMissionBody(); refresh(); },
      goals: function () {
        if (!S.mission || !S.mission.goals) return null;
        return S.mission.goals.map(function (gg) { return [gg.key, checkGoal(gg.key)]; });
      },
      state: function () { return S.missionState; },
      records: function () { return records; },
      draw: function () { draw(); return true; }
    }
  };
})();
