/* =========================================================
   gravity.js — 중력 · 무게 · 질량 계산 엔진
   ---------------------------------------------------------
   화면을 전혀 모른다. 숫자만 다룬다.

   ■ 이 엔진이 지키는 한 가지
     **질량은 물체의 것이고, 무게는 '어디에 있느냐'의 것이다.**
     그래서 물체 자료에는 **질량(kg)만** 담고 무게는 언제나 계산해서 쓴다.
     무게를 표에 적어 두면 장소와 어긋난 값이 섞인다.

   ■ 선생님 학습지(5단원 3쪽)의 숫자를 그대로 쓴다
     · 지구에서 질량 1 kg → 무게 약 9.8 N
     · 달의 중력은 지구의 약 1/6 → 질량 1 kg 의 무게 약 1.63 N
     · 양팔저울 : 사과 ↔ 50 g 짜리 추 6개 가 균형
     · 용수철  : 지구에서 사과를 매달면 6 cm 늘어난다
     이 넷이 서로 맞물린다 — 추 6개 = 300 g 이므로 **사과는 0.3 kg**,
     지구 무게 0.3 × 9.8 = 2.94 N, 6 cm 늘어났으니 용수철은 **1 cm 당 0.49 N**.
     달에서는 무게가 0.49 N 이니 **정확히 1 cm** 늘어난다.
     ⚠ 이 값들을 '더 정확한 값'으로 고치지 말 것 — 학생이 종이와 화면을 나란히 놓고 본다.
   ========================================================= */
(function (global) {
  "use strict";

  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }
  function round(v, n) { var p = Math.pow(10, n || 0); return Math.round(v * p) / p; }

  /* ---------------------------------------------------------
     1. 장소 — 중력이 다른 곳
        `ratio` 는 지구를 1 로 본 중력의 비다. 달은 학습지 그대로 1/6.
     --------------------------------------------------------- */
  var G_EARTH = 9.8;                       // N/kg — 학습지의 값

  var PLACES = [
    { key: "earth", name: "지구", emoji: "🌏", ratio: 1,
      css: "#60a5fa", note: "질량 1 kg 인 물체의 무게는 약 9.8 N" },
    { key: "moon",  name: "달",  emoji: "🌕", ratio: 1 / 6,
      css: "#e2e8f0", note: "중력이 지구의 약 6분의 1" }
  ];

  function place(key) {
    for (var i = 0; i < PLACES.length; i++) if (PLACES[i].key === key) return PLACES[i];
    return PLACES[0];
  }

  /* 그곳의 중력 세기(N/kg) */
  function gravityOf(placeKey) { return G_EARTH * place(placeKey).ratio; }

  /* ---------------------------------------------------------
     2. 물체 — **질량만** 담는다
     --------------------------------------------------------- */
  var THINGS = [
    { key: "apple", name: "사과", emoji: "🍎", massKg: 0.3,
      note: "학습지의 사과 — 50 g 짜리 추 6개와 균형을 이룬다" },
    { key: "book",  name: "책",   emoji: "📕", massKg: 1,
      note: "질량 1 kg — 지구에서 무게가 약 9.8 N" },
    { key: "melon", name: "수박", emoji: "🍉", massKg: 5,   note: "" },
    { key: "bag",   name: "책가방", emoji: "🎒", massKg: 3, note: "" }
  ];

  function thing(key) {
    for (var i = 0; i < THINGS.length; i++) if (THINGS[i].key === key) return THINGS[i];
    return THINGS[0];
  }

  /* ---------------------------------------------------------
     3. 무게와 질량
        무게(N) = 질량(kg) × 그곳의 중력(N/kg)
        질량은 장소를 인자로 받지 않는다 — **받을 수가 없다.**
        이 앱의 결론이 함수 모양에 그대로 들어 있다.
     --------------------------------------------------------- */
  function weightN(massKg, placeKey) { return massKg * gravityOf(placeKey); }
  function massG(massKg) { return massKg * 1000; }

  /* ---------------------------------------------------------
     4. 양팔저울 — **질량**을 잰다
        양쪽 접시에 같은 중력이 걸리므로 중력이 달라져도 균형은 그대로다.
        그래서 필요한 추의 개수는 장소와 상관이 없다.
     --------------------------------------------------------- */
  var WEIGHT_UNIT_G = 50;                  // 학습지의 추 한 개 = 50 g

  function balanceCount(massKg, unitG) {
    return massG(massKg) / (unitG || WEIGHT_UNIT_G);
  }

  /* 양팔저울이 균형을 이루는가 — 양쪽 **질량**만 견준다 */
  function balanced(massKg, count, unitG) {
    return Math.abs(massG(massKg) - count * (unitG || WEIGHT_UNIT_G)) < 1e-9;
  }

  /* ---------------------------------------------------------
     5. 용수철저울 — **무게**를 잰다
        늘어난 길이 = 무게 ÷ 용수철 상수. 중력이 약해지면 그만큼 덜 늘어난다.
        SPRING_K 는 학습지에서 거꾸로 구한 값이다(사과 2.94 N 에 6 cm).
     --------------------------------------------------------- */
  var SPRING_K = 0.49;                     // N/cm

  function stretchCm(massKg, placeKey, k) {
    return weightN(massKg, placeKey) / (k || SPRING_K);
  }

  /* ---------------------------------------------------------
     6. 중력의 방향 — 어디에 서 있어도 **지구 중심 쪽**
        각도(도)로 놓인 나무에서 사과가 떨어지는 방향을 돌려준다.
        중심을 향하는 단위 벡터이므로, 화면에서는 이것을 그대로 쓰면 된다.
        학습지 3쪽의 '네 그루 나무' 그림이 묻는 것이 정확히 이것이다.
     --------------------------------------------------------- */
  function fallDirection(angleDeg) {
    var a = angleDeg * Math.PI / 180;
    return { x: -Math.cos(a), y: -Math.sin(a) };   // 바깥쪽의 반대 = 중심 쪽
  }

  /* 어느 두 자리에서든 '떨어지는 방향'은 서로 다르지만 **모두 중심에서 만난다** */
  function allPointToCentre(anglesDeg) {
    return anglesDeg.every(function (a) {
      var d = fallDirection(a);
      var out = { x: Math.cos(a * Math.PI / 180), y: Math.sin(a * Math.PI / 180) };
      return Math.abs(d.x + out.x) < 1e-12 && Math.abs(d.y + out.y) < 1e-12;
    });
  }

  /* ---------------------------------------------------------
     7. 한 물체의 모든 값 — 화면과 학습지가 같이 쓴다
     --------------------------------------------------------- */
  function info(thingKey, placeKey) {
    var t = thing(thingKey), p = place(placeKey);
    return {
      name: t.name, emoji: t.emoji,
      massKg: t.massKg, massG: massG(t.massKg),
      placeName: p.name, placeEmoji: p.emoji, ratio: p.ratio,
      g: gravityOf(placeKey),
      weightN: weightN(t.massKg, placeKey),
      count: balanceCount(t.massKg),
      stretchCm: stretchCm(t.massKg, placeKey)
    };
  }

  /* 지구와 견주면 몇 배인가 — 무게만 달라지고 질량은 1 배 그대로 */
  function compareWithEarth(thingKey, placeKey) {
    var here = info(thingKey, placeKey), earth = info(thingKey, "earth");
    return {
      massRatio: here.massG / earth.massG,             // 언제나 1
      weightRatio: here.weightN / earth.weightN,       // 달이면 1/6
      countRatio: here.count / earth.count,            // 언제나 1
      stretchRatio: here.stretchCm / earth.stretchCm   // 달이면 1/6
    };
  }

  global.Gravity = {
    G_EARTH: G_EARTH, WEIGHT_UNIT_G: WEIGHT_UNIT_G, SPRING_K: SPRING_K,
    PLACES: PLACES, THINGS: THINGS,
    clamp: clamp, round: round,
    place: place, thing: thing, gravityOf: gravityOf,
    weightN: weightN, massG: massG,
    balanceCount: balanceCount, balanced: balanced, stretchCm: stretchCm,
    fallDirection: fallDirection, allPointToCentre: allPointToCentre,
    info: info, compareWithEarth: compareWithEarth
  };
})(window);
