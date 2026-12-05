/* ==========================================================================
   心理学アトラス — 体験型心理学実験ラボ (5 Interactive Labs)
   1. ストループ効果テスト (Stroop Reaction Time Test)
   2. プロスペクト理論＆フレーミング実験室 (Value Function + Framing)
   3. エビングハウス忘却曲線＆間隔反復シミュレーター (Forgetting Curve)
   4. 錯視計測ラボ (Müller-Lyer / Ebbinghaus / Rubin's Vase)
   5. マジカルナンバー＆チャンク化挑戦 (Working Memory & Chunking)
   ========================================================================== */

window.PSYCH_LABS = (function () {
  "use strict";

  const redrawHooks = [];

  function getThemeColors() {
    const cs = getComputedStyle(document.documentElement);
    return {
      paper: cs.getPropertyValue("--bg-paper").trim() || "#f8f5ef",
      surface: cs.getPropertyValue("--bg-surface").trim() || "#fffdfa",
      ink: cs.getPropertyValue("--ink-primary").trim() || "#1b222c",
      muted: cs.getPropertyValue("--ink-muted").trim() || "#6c7684",
      border: cs.getPropertyValue("--border-strong").trim() || "rgba(27,34,44,0.18)",
      primary: cs.getPropertyValue("--accent-primary").trim() || "#1c5d5e",
      terracotta: cs.getPropertyValue("--accent-terracotta").trim() || "#b8523a",
      ochre: cs.getPropertyValue("--accent-ochre").trim() || "#9c7128"
    };
  }

  function prepCanvas(canvas, logicalW, logicalH) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(logicalW * dpr);
    canvas.height = Math.round(logicalH * dpr);
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }

  /* ========================================================================
     LAB 1: ストループ効果テスト (Stroop Effect)
     ======================================================================== */
  function initStroopLab() {
    const startBtn = document.getElementById("stroop-start-btn");
    const wordEl = document.getElementById("stroop-word");
    const progressEl = document.getElementById("stroop-progress");
    const choiceBtns = Array.from(document.querySelectorAll(".stroop-choice-btn"));
    const congEl = document.getElementById("stroop-cong-ms");
    const incongEl = document.getElementById("stroop-incong-ms");
    const diffEl = document.getElementById("stroop-diff-ms");
    const accEl = document.getElementById("stroop-accuracy");
    const insightEl = document.getElementById("stroop-insight");
    const canvas = document.getElementById("stroop-canvas");

    if (!startBtn || !canvas) return;

    const COLORS = [
      { id: "red", label: "赤", hex: "#C83E32" },
      { id: "blue", label: "青", hex: "#2162A8" },
      { id: "green", label: "緑", hex: "#2A8253" },
      { id: "yellow", label: "黄", hex: "#C88A16" }
    ];

    let trials = [];
    let idx = 0;
    let running = false;
    let trialStart = 0;
    let results = [];
    let lastSummary = { congAvg: 620, incongAvg: 890, sample: true };

    function buildTrials() {
      const list = [];
      for (let i = 0; i < 5; i++) {
        const c = COLORS[Math.floor(Math.random() * COLORS.length)];
        list.push({ text: c.label, ink: c, congruent: true });
      }
      for (let i = 0; i < 5; i++) {
        const textC = COLORS[Math.floor(Math.random() * COLORS.length)];
        const others = COLORS.filter((c) => c.id !== textC.id);
        const inkC = others[Math.floor(Math.random() * others.length)];
        list.push({ text: textC.label, ink: inkC, congruent: false });
      }
      for (let i = list.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [list[i], list[j]] = [list[j], list[i]];
      }
      return list;
    }

    function drawStroopChart() {
      const ctx = prepCanvas(canvas, 420, 190);
      const t = getThemeColors();
      ctx.fillStyle = t.paper;
      ctx.fillRect(0, 0, 420, 190);

      const maxMs = Math.max(1100, lastSummary.congAvg * 1.25, lastSummary.incongAvg * 1.25);
      const bars = [
        { label: "一致条件（文字＝色）", val: lastSummary.congAvg, color: t.primary },
        { label: "不一致条件（文字≠色）", val: lastSummary.incongAvg, color: t.terracotta }
      ];

      ctx.font = "600 12px 'Noto Sans JP', sans-serif";
      ctx.fillStyle = t.muted;
      ctx.fillText(
        lastSummary.sample ? "参考平均反応時間（テスト開始であなたの実測値を表示）" : "あなたの計測結果（平均反応時間 ms）",
        16,
        24
      );

      bars.forEach((b, i) => {
        const y = 52 + i * 62;
        ctx.fillStyle = t.ink;
        ctx.font = "600 12.5px 'Noto Sans JP', sans-serif";
        ctx.fillText(b.label, 16, y);

        const trackW = 310;
        const barW = Math.max(8, Math.min(trackW, (b.val / maxMs) * trackW));
        ctx.fillStyle = t.border;
        ctx.fillRect(16, y + 10, trackW, 22);
        ctx.fillStyle = b.color;
        ctx.fillRect(16, y + 10, barW, 22);

        ctx.fillStyle = t.ink;
        ctx.font = "700 13px 'DM Mono', monospace";
        ctx.fillText(`${Math.round(b.val)} ms`, 16 + trackW + 10, y + 26);
      });
    }

    function showNext() {
      if (idx >= trials.length) {
        finish();
        return;
      }
      const cur = trials[idx];
      wordEl.textContent = cur.text;
      wordEl.style.color = cur.ink.hex;
      progressEl.textContent = `試行 ${idx + 1} / ${trials.length} — 「文字の意味」ではなく「インクの色」を選択`;
      trialStart = performance.now();
    }

    function finish() {
      running = false;
      choiceBtns.forEach((b) => (b.disabled = true));
      startBtn.disabled = false;
      startBtn.textContent = "もう一度計測する";
      wordEl.textContent = "完了";
      wordEl.style.color = "";

      const correct = results.filter((r) => r.ok);
      const cong = correct.filter((r) => r.congruent).map((r) => r.ms);
      const incong = correct.filter((r) => !r.congruent).map((r) => r.ms);
      const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);

      const cAvg = avg(cong);
      const iAvg = avg(incong);
      const diff = iAvg && cAvg ? Math.round(iAvg - cAvg) : 0;
      const acc = Math.round((correct.length / results.length) * 100);

      congEl.textContent = cAvg ? `${Math.round(cAvg)} ms` : "—";
      incongEl.textContent = iAvg ? `${Math.round(iAvg)} ms` : "—";
      diffEl.textContent = cAvg && iAvg ? `${diff >= 0 ? "+" : ""}${diff} ms` : "—";
      accEl.textContent = `${acc}%`;

      if (cAvg && iAvg) {
        lastSummary = { congAvg: cAvg, incongAvg: iAvg, sample: false };
        drawStroopChart();
      }

      progressEl.textContent = `10試行完了（正答率 ${acc}%）`;
      insightEl.innerHTML =
        diff > 40
          ? `<strong>ストループ干渉（+${diff} ms）が観測されました。</strong>「文字を読む」自動処理（システム1）を抑えてインクの色を答えるため、前頭前野に余分な実行制御コストがかかっています。`
          : `<strong>非常に素早い制御反応（差 ${diff} ms）でした。</strong>注意を色の特徴へ強く絞り込めた状態ですが、試行を増やしたり疲労時に行ったりすると多くの人で+100〜300msの遅延が現れます。`;
    }

    startBtn.addEventListener("click", () => {
      trials = buildTrials();
      idx = 0;
      results = [];
      running = true;
      startBtn.disabled = true;
      startBtn.textContent = "計測中…（インクの色を選択）";
      choiceBtns.forEach((b) => (b.disabled = false));
      showNext();
    });

    choiceBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!running) return;
        const picked = btn.getAttribute("data-color");
        const cur = trials[idx];
        const ms = performance.now() - trialStart;
        results.push({ congruent: cur.congruent, ok: picked === cur.ink.id, ms });
        idx += 1;
        showNext();
      });
    });

    drawStroopChart();
    redrawHooks.push(drawStroopChart);
  }

  /* ========================================================================
     LAB 2: プロスペクト理論＆フレーミング実験室
     ======================================================================== */
  function initProspectLab() {
    const canvas = document.getElementById("prospect-canvas");
    const lambdaSlider = document.getElementById("prospect-lambda");
    const lambdaVal = document.getElementById("prospect-lambda-val");
    const amountSlider = document.getElementById("prospect-amount");
    const amountVal = document.getElementById("prospect-amount-val");
    const insightEl = document.getElementById("prospect-insight");
    const frameBtns = Array.from(document.querySelectorAll("[data-frame-mode]"));
    const frameDescEl = document.getElementById("framing-desc");
    const frameOptA = document.getElementById("framing-opt-a");
    const frameOptB = document.getElementById("framing-opt-b");
    const frameResultEl = document.getElementById("framing-result");

    if (!canvas || !lambdaSlider) return;

    let frameMode = "gain";

    function valueFn(x, lambda) {
      const alpha = 0.88;
      if (x >= 0) return Math.pow(x, alpha);
      return -lambda * Math.pow(-x, alpha);
    }

    function drawProspect() {
      const ctx = prepCanvas(canvas, 540, 320);
      const t = getThemeColors();
      const lambda = parseFloat(lambdaSlider.value);
      const amt = parseInt(amountSlider.value, 10);

      lambdaVal.textContent = `λ = ${lambda.toFixed(2)}`;
      amountVal.textContent = `±${amt.toLocaleString("ja-JP")} 円`;

      ctx.fillStyle = t.paper;
      ctx.fillRect(0, 0, 540, 320);

      const cx = 270;
      const cy = 140;
      const maxX = 100; // represents 10万円 scale
      const scaleX = 215 / maxX;
      const maxV = Math.pow(maxX, 0.88) * 3.5;
      const scaleY = 122 / (maxV / 2.2);

      // Axes
      ctx.strokeStyle = t.border;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(35, cy);
      ctx.lineTo(505, cy);
      ctx.moveTo(cx, 24);
      ctx.lineTo(cx, 296);
      ctx.stroke();

      // Axis labels
      ctx.fillStyle = t.muted;
      ctx.font = "600 11.5px 'Noto Sans JP', sans-serif";
      ctx.fillText("損失（−）", 40, cy - 8);
      ctx.fillText("利得（＋）", 448, cy - 8);
      ctx.fillText("主観的価値（喜び）", cx + 8, 36);
      ctx.fillText("主観的価値（痛み）", cx + 8, 290);

      // Reference neutral linear line (dashed)
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = t.muted;
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      ctx.moveTo(cx - 200, cy + 100);
      ctx.lineTo(cx + 200, cy - 100);
      ctx.stroke();
      ctx.restore();

      // Value curve (Gain: teal, Loss: terracotta)
      ctx.lineWidth = 3;
      ctx.strokeStyle = t.primary;
      ctx.beginPath();
      for (let x = 0; x <= maxX; x += 1) {
        const px = cx + x * scaleX;
        const py = cy - valueFn(x, lambda) * scaleY;
        if (x === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      ctx.save();
      ctx.beginPath();
      ctx.rect(35, 24, 470, 272);
      ctx.clip();
      ctx.strokeStyle = t.terracotta;
      ctx.beginPath();
      for (let x = 0; x >= -maxX; x -= 1) {
        const px = cx + x * scaleX;
        const py = cy - valueFn(x, lambda) * scaleY;
        if (x === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();

      // Highlight selected ±amount points
      const normX = amt / 1000; // 10,000円 -> 10, up to 100,000円 -> 100
      const gainV = valueFn(normX, lambda);
      const lossV = valueFn(-normX, lambda);

      const gx = cx + normX * scaleX;
      const gy = cy - gainV * scaleY;
      const lx = cx - normX * scaleX;
      const ly = Math.min(298, cy - lossV * scaleY);

      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = t.primary;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(gx, cy);
      ctx.lineTo(gx, gy);
      ctx.lineTo(cx, gy);
      ctx.stroke();

      ctx.strokeStyle = t.terracotta;
      ctx.beginPath();
      ctx.moveTo(lx, cy);
      ctx.lineTo(lx, ly);
      ctx.lineTo(cx, ly);
      ctx.stroke();
      ctx.restore();

      // Dots
      ctx.fillStyle = t.primary;
      ctx.beginPath();
      ctx.arc(gx, gy, 5.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = t.terracotta;
      ctx.beginPath();
      ctx.arc(lx, ly, 5.5, 0, Math.PI * 2);
      ctx.fill();

      // Pill-backed value labels offset cleanly away from the curves
      function drawValueTag(text, x, y, color) {
        ctx.font = "700 11.5px 'DM Mono', monospace";
        const padX = 5;
        const w = ctx.measureText(text).width + padX * 2;
        const h = 18;
        const rx = Math.max(38, Math.min(502 - w, x));
        const ry = Math.max(26, Math.min(294 - h, y));
        ctx.fillStyle = t.paper;
        ctx.fillRect(rx, ry, w, h);
        ctx.fillStyle = color;
        ctx.fillText(text, rx + padX, ry + 13);
      }

      drawValueTag(`+${gainV.toFixed(1)}`, gx - 18, gy - 26, t.primary);
      drawValueTag(`${lossV.toFixed(1)}`, lx + 10, Math.min(274, ly + 8), t.terracotta);

      const neededGain = Math.round(amt * Math.pow(lambda, 1 / 0.88));
      insightEl.innerHTML = `<strong>損失回避係数 λ = ${lambda.toFixed(2)}</strong> のとき、${amt.toLocaleString("ja-JP")}円を失う痛み（${lossV.toFixed(1)}）は、同額を得る喜び（+${gainV.toFixed(1)}）の <strong>${lambda.toFixed(2)}倍</strong> に感じられます。この痛みを心理的に相殺するには、約 <strong>${neededGain.toLocaleString("ja-JP")}円</strong> の利得が必要です。`;
    }

    function updateFramingUI() {
      frameBtns.forEach((b) => b.classList.toggle("is-active", b.getAttribute("data-frame-mode") === frameMode));
      frameOptA.classList.remove("is-picked");
      frameOptB.classList.remove("is-picked");
      frameResultEl.textContent = "どちらか直感で選んでみてください。";

      if (frameMode === "gain") {
        frameDescEl.textContent = "感染症の流行で600人が危機に瀕しています。2つの対策案のうち、どちらを選びますか？";
        frameOptA.innerHTML = "<strong>対策 A（確実案）</strong><br>200人が確実に助かる。";
        frameOptB.innerHTML = "<strong>対策 B（確率案）</strong><br>1/3の確率で600人全員が助かり、2/3の確率で誰も助からない。";
      } else {
        frameDescEl.textContent = "感染症の流行で600人が危機に瀕しています。2つの対策案のうち、どちらを選びますか？";
        frameOptA.innerHTML = "<strong>対策 C（確実案）</strong><br>400人が確実に死亡する。";
        frameOptB.innerHTML = "<strong>対策 D（確率案）</strong><br>1/3の確率で誰も死亡せず、2/3の確率で600人全員が死亡する。";
      }
    }

    function pickFraming(choice) {
      frameOptA.classList.toggle("is-picked", choice === "A");
      frameOptB.classList.toggle("is-picked", choice === "B");
      if (frameMode === "gain") {
        frameResultEl.innerHTML =
          choice === "A"
            ? "<strong>多数派（原実験72%）と同じ選択です。</strong>「助かる」という利得フレームでは確実な利益を守るリスク回避に傾きます。上のボタンを「死亡フレーム」に切り替えて比べてみてください（数学的には全く同じ条件です！）。"
            : "<strong>確率案（原実験28%）を選択しました。</strong>多くの人は利得フレームでは確実案を選びますが、死亡フレームに切り替えると一気に確率案へ逆転します。";
      } else {
        frameResultEl.innerHTML =
          choice === "B"
            ? "<strong>多数派（原実験78%）と同じ選択です！</strong>対策AとC、BとDは数学的に完全同一ですが、「死亡する」という損失フレームになると確実な損失を嫌ってリスクを取る傾向へ劇的に逆転します。"
            : "<strong>確実案（原実験22%）を選びました。</strong>フレーム表現に左右されない一貫した選択です。原実験では78%が確実な損失を避けて確率案へ傾きました。";
      }
    }

    lambdaSlider.addEventListener("input", drawProspect);
    amountSlider.addEventListener("input", drawProspect);
    frameBtns.forEach((b) =>
      b.addEventListener("click", () => {
        frameMode = b.getAttribute("data-frame-mode");
        updateFramingUI();
      })
    );
    frameOptA.addEventListener("click", () => pickFraming("A"));
    frameOptB.addEventListener("click", () => pickFraming("B"));

    updateFramingUI();
    drawProspect();
    redrawHooks.push(drawProspect);
  }

  /* ========================================================================
     LAB 3: エビングハウス忘却曲線＆間隔反復シミュレーター
     ======================================================================== */
  function initForgettingLab() {
    const canvas = document.getElementById("forgetting-canvas");
    const depthSlider = document.getElementById("forget-depth");
    const depthVal = document.getElementById("forget-depth-val");
    const modeBtns = Array.from(document.querySelectorAll("[data-review-mode]"));
    const day30NoEl = document.getElementById("forget-day30-none");
    const day30SpacedEl = document.getElementById("forget-day30-spaced");
    const insightEl = document.getElementById("forget-insight");

    if (!canvas || !depthSlider) return;

    let reviewMode = "spaced"; // none | cram | spaced

    function retentionSeries(days, baseStability, reviewDays) {
      const pts = [];
      let stability = baseStability;
      let lastReview = 0;
      const rSet = new Set(reviewDays);
      for (let d = 0; d <= days * 4; d++) {
        const t = d / 4;
        if (d > 0 && Number.isInteger(t) && rSet.has(t)) {
          lastReview = t;
          stability *= 2.35;
        }
        const dt = t - lastReview;
        const r = 100 * Math.exp(-dt / stability);
        pts.push({ t, r });
      }
      return pts;
    }

    function drawForgetting() {
      const ctx = prepCanvas(canvas, 540, 300);
      const theme = getThemeColors();
      const depth = parseFloat(depthSlider.value);
      const depthNames = ["浅い暗記（無意味綴り）", "標準（単語帳の反復）", "深い意味処理（自分の言葉で説明）"];
      const depthIdx = depth < 1.5 ? 0 : depth < 2.6 ? 1 : 2;
      depthVal.textContent = depthNames[depthIdx];

      ctx.fillStyle = theme.paper;
      ctx.fillRect(0, 0, 540, 300);

      const pad = { l: 48, r: 22, t: 24, b: 38 };
      const plotW = 540 - pad.l - pad.r;
      const plotH = 300 - pad.t - pad.b;

      // Horizontal grid lines (25%, 50%, 75%, 100%)
      ctx.strokeStyle = theme.border;
      ctx.lineWidth = 1;
      ctx.font = "500 11px 'DM Mono', monospace";
      ctx.fillStyle = theme.muted;
      [0, 25, 50, 75, 100].forEach((pct) => {
        const y = pad.t + plotH * (1 - pct / 100);
        ctx.beginPath();
        ctx.moveTo(pad.l, y);
        ctx.lineTo(pad.l + plotW, y);
        ctx.stroke();
        ctx.fillText(`${pct}%`, 10, y + 4);
      });

      [0, 5, 10, 15, 20, 25, 30].forEach((day) => {
        const x = pad.l + (day / 30) * plotW;
        ctx.fillText(`${day}日`, x - 8, 286);
      });

      const noneSeries = retentionSeries(30, depth * 1.1, []);
      const cramSeries = retentionSeries(30, depth * 1.35, []);
      const spacedReviews = [1, 3, 7, 14];
      const spacedSeries = retentionSeries(30, depth * 1.1, spacedReviews);

      function plotLine(series, color, width, dashed) {
        ctx.save();
        if (dashed) ctx.setLineDash([5, 4]);
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.beginPath();
        series.forEach((p, idx) => {
          const x = pad.l + (p.t / 30) * plotW;
          const y = pad.t + plotH * (1 - p.r / 100);
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();
        ctx.restore();
      }

      // Always plot "no review" baseline faintly for comparison
      plotLine(noneSeries, theme.terracotta, reviewMode === "none" ? 3 : 1.8, reviewMode !== "none");

      if (reviewMode === "cram") {
        plotLine(cramSeries, theme.ochre, 3, false);
      }
      if (reviewMode === "spaced") {
        plotLine(spacedSeries, theme.primary, 3, false);
        // Mark review nodes
        ctx.fillStyle = theme.primary;
        spacedReviews.forEach((rd) => {
          const x = pad.l + (rd / 30) * plotW;
          const y = pad.t;
          ctx.beginPath();
          ctx.arc(x, y + 2, 4.5, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      const d30None = Math.round(noneSeries[noneSeries.length - 1].r);
      const d30Active = Math.round(
        (reviewMode === "spaced" ? spacedSeries : reviewMode === "cram" ? cramSeries : noneSeries)[
          noneSeries.length - 1
        ].r
      );

      day30NoEl.textContent = `${d30None}%`;
      day30SpacedEl.textContent = `${d30Active}%`;

      if (reviewMode === "spaced") {
        insightEl.innerHTML = `<strong>間隔反復（1・3・7・14日目に検索復習）</strong>を行うと、復習のたびに記憶安定性が伸び、30日後の保持率は <strong>約${d30Active}%</strong>（復習なしは${d30None}%）まで向上します。処理水準を「深い意味処理」へ上げるとさらに傾きが緩やかになります。`;
      } else if (reviewMode === "cram") {
        insightEl.innerHTML = `<strong>一夜漬け（集中学習）</strong>は直後のテストには有効でも、復習間隔が空かないため記憶の安定化が弱く、30日後には <strong>約${d30Active}%</strong> まで急速に低下します。`;
      } else {
        insightEl.innerHTML = `<strong>復習なし</strong>の場合、学習直後の忘却が最も急激で、30日後には <strong>約${d30None}%</strong> まで落ち込みます。「間隔反復」に切り替えてテスト復習の効果を比較してみてください。`;
      }
    }

    depthSlider.addEventListener("input", drawForgetting);
    modeBtns.forEach((b) =>
      b.addEventListener("click", () => {
        reviewMode = b.getAttribute("data-review-mode");
        modeBtns.forEach((btn) => btn.classList.toggle("is-active", btn === b));
        drawForgetting();
      })
    );

    drawForgetting();
    redrawHooks.push(drawForgetting);
  }

  /* ========================================================================
     LAB 4: 錯視計測ラボ (Müller-Lyer / Ebbinghaus / Rubin's Vase)
     ======================================================================== */
  function initIllusionLab() {
    const canvas = document.getElementById("illusion-canvas");
    const modeBtns = Array.from(document.querySelectorAll("[data-illusion-mode]"));
    const slider = document.getElementById("illusion-slider");
    const sliderLabel = document.getElementById("illusion-slider-label");
    const sliderVal = document.getElementById("illusion-slider-val");
    const revealBtn = document.getElementById("illusion-reveal-btn");
    const resetBtn = document.getElementById("illusion-reset-btn");
    const insightEl = document.getElementById("illusion-insight");

    if (!canvas || !slider) return;

    let mode = "muller"; // muller | ebbinghaus | rubin
    let revealed = false;

    function drawIllusion() {
      const ctx = prepCanvas(canvas, 540, 300);
      const t = getThemeColors();
      const val = parseFloat(slider.value);

      ctx.fillStyle = t.paper;
      ctx.fillRect(0, 0, 540, 300);

      if (mode === "muller") {
        sliderLabel.textContent = "下の線を「上の線と同じ長さ」に調整";
        sliderVal.textContent = revealed ? `${Math.round(val)} px（基準 220 px）` : "調整中（非表示）";

        const baseLen = 220;
        const cx = 270;
        const topY = 98;
        const botY = 204;

        // Top line: outward fins (>----<) looks LONGER
        ctx.strokeStyle = t.ink;
        ctx.lineWidth = 3;
        ctx.lineCap = "round";

        function drawLineWithFins(y, len, outward) {
          const x1 = cx - len / 2;
          const x2 = cx + len / 2;
          const fin = 28;
          const dir = outward ? -1 : 1;
          ctx.beginPath();
          ctx.moveTo(x1, y);
          ctx.lineTo(x2, y);
          // Left fins
          ctx.moveTo(x1, y);
          ctx.lineTo(x1 + dir * fin, y - fin * 0.72);
          ctx.moveTo(x1, y);
          ctx.lineTo(x1 + dir * fin, y + fin * 0.72);
          // Right fins
          ctx.moveTo(x2, y);
          ctx.lineTo(x2 - dir * fin, y - fin * 0.72);
          ctx.moveTo(x2, y);
          ctx.lineTo(x2 - dir * fin, y + fin * 0.72);
          ctx.stroke();
        }

        drawLineWithFins(topY, baseLen, true);
        drawLineWithFins(botY, val, false);

        if (revealed) {
          ctx.save();
          ctx.setLineDash([5, 4]);
          ctx.strokeStyle = t.terracotta;
          ctx.lineWidth = 1.6;
          [cx - baseLen / 2, cx + baseLen / 2].forEach((gx) => {
            ctx.beginPath();
            ctx.moveTo(gx, 45);
            ctx.lineTo(gx, 255);
            ctx.stroke();
          });
          ctx.restore();

          const errPct = (((val - baseLen) / baseLen) * 100).toFixed(1);
          insightEl.innerHTML = `<strong>実測結果：</strong>上の基準線は 220px、あなたが同じ長さに見えると調整した下の線は <strong>${Math.round(val)}px（誤差 ${errPct >= 0 ? "+" : ""}${errPct}%）</strong> でした。多くの人は外向き矢羽の線を長く錯覚するため、下の線を+10〜25%長く調整してしまいます。`;
        } else {
          insightEl.innerHTML = "スライダーを動かして「上の横線と下の横線がちょうど同じ長さ」に見えるところで<strong>「答え合わせ」</strong>を押してください。";
        }
      } else if (mode === "ebbinghaus") {
        sliderLabel.textContent = "右の中心円を「左と同じ大きさ」に調整";
        const baseR = 26;
        const rightR = 14 + ((val - 140) / 180) * 28;
        sliderVal.textContent = revealed ? `半径 ${rightR.toFixed(1)} px（基準 ${baseR} px）` : "調整中（非表示）";

        // Left group: large surrounding circles -> makes center look SMALLER
        const lx = 155;
        const rx = 385;
        const cy = 152;

        ctx.fillStyle = t.primary;
        ctx.globalAlpha = 0.28;
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI * 2) / 6;
          ctx.beginPath();
          ctx.arc(lx + Math.cos(a) * 78, cy + Math.sin(a) * 78, 34, 0, Math.PI * 2);
          ctx.fill();
        }
        // Right group: tiny surrounding circles -> makes center look LARGER
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI * 2) / 8;
          ctx.beginPath();
          ctx.arc(rx + Math.cos(a) * 52, cy + Math.sin(a) * 52, 11, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        // Center circles
        ctx.fillStyle = t.terracotta;
        ctx.beginPath();
        ctx.arc(lx, cy, baseR, 0, Math.PI * 2);
        ctx.fill();

        ctx.beginPath();
        ctx.arc(rx, cy, rightR, 0, Math.PI * 2);
        ctx.fill();

        if (revealed) {
          ctx.save();
          ctx.setLineDash([4, 4]);
          ctx.strokeStyle = t.ink;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(rx, cy, baseR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();

          const errPct = (((rightR - baseR) / baseR) * 100).toFixed(1);
          insightEl.innerHTML = `<strong>実測結果：</strong>左の基準半径は 26.0px、あなたの調整値は <strong>${rightR.toFixed(1)}px（誤差 ${errPct >= 0 ? "+" : ""}${errPct}%）</strong>。点線が本当の基準サイズです。小さな円に囲まれた右側は大きく見えるため、多くの人は右を小さめに調整します。`;
        } else {
          insightEl.innerHTML = "左右のオレンジ色の中心円がちょうど同じ大きさに見えるよう調整して、<strong>「答え合わせ」</strong>を押してください。";
        }
      } else {
        // Rubin's Vase interactive contrast & focus
        sliderLabel.textContent = "図と地のコントラストを調整";
        const ratio = (val - 140) / 180; // 0..1
        sliderVal.textContent = ratio < 0.42 ? "壺（中央）強調" : ratio > 0.58 ? "横顔（左右）強調" : "完全均衡（反転しやすい）";

        const bg = t.ink;
        const fg = t.paper;
        ctx.fillStyle = bg;
        ctx.globalAlpha = 0.72 + ratio * 0.28;
        ctx.fillRect(90, 24, 360, 252);
        ctx.globalAlpha = 1;

        // Draw classic symmetric vase silhouette in center
        ctx.fillStyle = fg;
        ctx.globalAlpha = 1 - ratio * 0.22;
        ctx.beginPath();
        ctx.moveTo(190, 32);
        ctx.lineTo(350, 32);
        // Right side profile (from forehead down to chin/neck)
        ctx.bezierCurveTo(338, 62, 300, 74, 305, 92); // forehead to brow
        ctx.bezierCurveTo(312, 102, 286, 114, 288, 126); // nose tip
        ctx.bezierCurveTo(306, 134, 302, 144, 294, 152); // upper lip
        ctx.bezierCurveTo(304, 158, 300, 168, 295, 174); // lower lip
        ctx.bezierCurveTo(312, 184, 312, 198, 292, 206); // chin
        ctx.bezierCurveTo(286, 224, 316, 242, 342, 268); // neck to base
        ctx.lineTo(198, 268);
        // Left side mirror
        ctx.bezierCurveTo(224, 242, 254, 224, 248, 206);
        ctx.bezierCurveTo(228, 198, 228, 184, 245, 174);
        ctx.bezierCurveTo(240, 168, 236, 158, 246, 152);
        ctx.bezierCurveTo(238, 144, 234, 134, 252, 126);
        ctx.bezierCurveTo(254, 114, 228, 102, 235, 92);
        ctx.bezierCurveTo(240, 74, 202, 62, 190, 32);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 1;

        if (revealed) {
          ctx.fillStyle = t.terracotta;
          ctx.beginPath();
          ctx.arc(215, 102, 4, 0, Math.PI * 2);
          ctx.arc(325, 102, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.font = "600 12px 'Noto Sans JP', sans-serif";
          ctx.fillStyle = t.terracotta;
          ctx.fillText("横顔の目線", 118, 106);
          ctx.fillText("横顔の目線", 362, 106);
        }

        insightEl.innerHTML = "<strong>ルビンの壺（図と地の反転）：</strong>中央の明るい領域を「図」として見ると壺に、左右の暗い領域を「図」として見ると向かい合う2人の横顔に見えます。両方を<strong>同時に</strong>見ることはできないのが知覚の排他性です。";
      }
    }

    modeBtns.forEach((btn) =>
      btn.addEventListener("click", () => {
        mode = btn.getAttribute("data-illusion-mode");
        revealed = false;
        slider.value = mode === "muller" ? "260" : mode === "ebbinghaus" ? "200" : "230";
        modeBtns.forEach((b) => b.classList.toggle("is-active", b === btn));
        revealBtn.textContent = mode === "rubin" ? "横顔の補助ガイドを表示" : "答え合わせ（真の長さを表示）";
        drawIllusion();
      })
    );

    slider.addEventListener("input", () => {
      drawIllusion();
    });

    revealBtn.addEventListener("click", () => {
      revealed = !revealed;
      drawIllusion();
    });

    resetBtn.addEventListener("click", () => {
      revealed = false;
      slider.value = mode === "muller" ? "180" : "230";
      drawIllusion();
    });

    drawIllusion();
    redrawHooks.push(drawIllusion);
  }

  /* ========================================================================
     LAB 5: マジカルナンバー＆チャンク化実験
     ======================================================================== */
  function initMemoryLab() {
    const startUnchunkBtn = document.getElementById("mem-start-unchunk");
    const startChunkBtn = document.getElementById("mem-start-chunk");
    const displayEl = document.getElementById("mem-display");
    const inputEl = document.getElementById("mem-input");
    const checkBtn = document.getElementById("mem-check-btn");
    const unchunkScoreEl = document.getElementById("mem-score-unchunk");
    const chunkScoreEl = document.getElementById("mem-score-chunk");
    const insightEl = document.getElementById("mem-insight");

    if (!startUnchunkBtn || !displayEl) return;

    const UNCHUNKED_POOL = ["X Q M J K P R V T B N L", "Z K W F H D Q M Y C P X", "B V R T N K J X Q M L S"];
    const CHUNKED_POOL = ["NHK JR USA FBI", "SNS AI WEB PDF", "ATM GPS DVD USB"];

    let currentMode = null;
    let targetClean = "";
    let timerId = null;

    function runRound(mode) {
      if (timerId) clearTimeout(timerId);
      currentMode = mode;
      const pool = mode === "unchunk" ? UNCHUNKED_POOL : CHUNKED_POOL;
      const shown = pool[Math.floor(Math.random() * pool.length)];
      targetClean = shown.replace(/\s+/g, "");

      inputEl.value = "";
      inputEl.disabled = true;
      checkBtn.disabled = true;
      displayEl.textContent = shown;
      insightEl.innerHTML = `<strong>4秒間</strong>記憶してください…（${mode === "unchunk" ? "12個の独立した文字" : "意味のある4つのチャンクに束ねた12文字"}）`;

      timerId = window.setTimeout(() => {
        displayEl.textContent = "覚えた文字列を入力してください";
        inputEl.disabled = false;
        checkBtn.disabled = false;
        inputEl.focus();
      }, 4000);
    }

    function grade() {
      if (!targetClean) return;
      const ans = inputEl.value.toUpperCase().replace(/[^A-Z]/g, "");
      let hits = 0;
      for (let i = 0; i < targetClean.length; i++) {
        if (ans[i] === targetClean[i]) hits += 1;
      }
      const text = `${hits} / ${targetClean.length} 文字`;
      if (currentMode === "unchunk") {
        unchunkScoreEl.textContent = text;
      } else {
        chunkScoreEl.textContent = text;
      }
      displayEl.textContent = `正解: ${targetClean}`;
      inputEl.disabled = true;
      checkBtn.disabled = true;
      insightEl.innerHTML =
        currentMode === "unchunk"
          ? `<strong>未チャンク結果：${text}。</strong>12文字はワーキングメモリの容量（コーワンの4±1／ミラーの7±2）を大きく超えるため、中盤以降が抜け落ちやすくなります。次に<strong>「チャンク化あり」</strong>を試して差を体感してみてください。`
          : `<strong>チャンク化結果：${text}！</strong>文字数はほぼ同じでも、既存の長期記憶（NHK・USAなど）と結びつけて<strong>4チャンク</strong>に圧縮するだけで、短期記憶の限界を一気に突破できます。`;
    }

    startUnchunkBtn.addEventListener("click", () => runRound("unchunk"));
    startChunkBtn.addEventListener("click", () => runRound("chunk"));
    checkBtn.addEventListener("click", grade);
    inputEl.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !checkBtn.disabled) grade();
    });
  }

  function initTabs() {
    const tabBtns = Array.from(document.querySelectorAll("[data-lab-tab]"));
    const panels = Array.from(document.querySelectorAll("[data-lab-panel]"));

    tabBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-lab-tab");
        tabBtns.forEach((b) => {
          const active = b === btn;
          b.classList.toggle("is-active", active);
          b.setAttribute("aria-selected", active ? "true" : "false");
        });
        panels.forEach((p) => {
          p.hidden = p.getAttribute("data-lab-panel") !== id;
        });
        redrawAll();
      });
    });
  }

  function redrawAll() {
    redrawHooks.forEach((fn) => {
      try {
        fn();
      } catch (_) {}
    });
  }

  function init() {
    initTabs();
    initStroopLab();
    initProspectLab();
    initForgettingLab();
    initIllusionLab();
    initMemoryLab();
  }

  return { init, redrawAll };
})();
