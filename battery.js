// ===== Li-Ion Battery Visualization Engine =====
(function () {
    "use strict";

    const canvas = document.getElementById("batteryCanvas");
    const ctx = canvas.getContext("2d");

    // --- State ---
    let mode = "discharge"; // "discharge" | "charge"
    let paused = false;
    let speed = 1;
    let soc = 72; // state of charge %
    let animTime = 0;
    let dpr = window.devicePixelRatio || 1;

    // --- Particles ---
    const ions = [];      // Li+ through electrolyte
    const electrons = [];  // e- through external wire

    // --- Layout (recalculated on resize) ---
    let W, H;
    let anodeRect, cathodeRect, separatorRect, electrolyteRect;
    let wirePathTop; // external circuit path points

    function resize() {
        const rect = canvas.getBoundingClientRect();
        W = rect.width;
        H = rect.height;
        canvas.width = W * dpr;
        canvas.height = H * dpr;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        calcLayout();
    }

    function calcLayout() {
        const pad = 40;
        const batteryW = Math.min(W - pad * 2, 700);
        const batteryH = Math.min(H - 140, 320);
        const bx = (W - batteryW) / 2;
        const by = (H - batteryH) / 2 + 20;

        const anodeW = batteryW * 0.28;
        const cathodeW = batteryW * 0.28;
        const sepW = 8;
        const gapW = (batteryW - anodeW - cathodeW - sepW) / 2;

        anodeRect = { x: bx, y: by, w: anodeW, h: batteryH };
        cathodeRect = { x: bx + batteryW - cathodeW, y: by, w: cathodeW, h: batteryH };
        separatorRect = { x: bx + anodeW + gapW, y: by, w: sepW, h: batteryH };
        electrolyteRect = { x: bx + anodeW, y: by, w: batteryW - anodeW - cathodeW, h: batteryH };

        // Wire path: goes from top of anode → up → across → down to top of cathode
        const wireY = by - 50;
        wirePathTop = {
            anodeTop: { x: anodeRect.x + anodeRect.w / 2, y: by },
            anodeWire: { x: anodeRect.x + anodeRect.w / 2, y: wireY },
            cathodeWire: { x: cathodeRect.x + cathodeRect.w / 2, y: wireY },
            cathodeTop: { x: cathodeRect.x + cathodeRect.w / 2, y: by },
        };

        initParticles();
    }

    // --- Particle Init ---
    function initParticles() {
        ions.length = 0;
        electrons.length = 0;

        // Create ions (travel through electrolyte)
        for (let i = 0; i < 14; i++) {
            ions.push({
                t: Math.random(),          // progress 0-1
                lane: electrolyteRect.y + 25 + Math.random() * (electrolyteRect.h - 50),
                speed: 0.15 + Math.random() * 0.12,
                size: 3.5 + Math.random() * 2,
                glow: 0.4 + Math.random() * 0.6,
            });
        }

        // Create electrons (travel through wire)
        for (let i = 0; i < 10; i++) {
            electrons.push({
                t: Math.random(),
                speed: 0.25 + Math.random() * 0.15,
                size: 2.5 + Math.random() * 1.5,
            });
        }
    }

    // --- Drawing Helpers ---
    function roundRect(x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r);
        ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        ctx.lineTo(x + r, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath();
    }

    function drawGlow(x, y, r, color, alpha) {
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, color.replace(")", `, ${alpha})`).replace("rgb", "rgba"));
        g.addColorStop(1, "transparent");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
    }

    // --- Main Draw ---
    function draw() {
        ctx.clearRect(0, 0, W, H);

        drawBatteryBody();
        drawSeparator();
        drawElectrolyteBackground();
        drawLabels();
        drawExternalCircuit();
        drawIons();
        drawElectrons();
        drawLoadOrCharger();
        drawLegend();
    }

    function drawBatteryBody() {
        // Anode
        const ag = ctx.createLinearGradient(anodeRect.x, 0, anodeRect.x + anodeRect.w, 0);
        ag.addColorStop(0, "rgba(30, 64, 175, 0.45)");
        ag.addColorStop(1, "rgba(59, 130, 246, 0.25)");
        ctx.fillStyle = ag;
        roundRect(anodeRect.x, anodeRect.y, anodeRect.w, anodeRect.h, 12);
        ctx.fill();
        ctx.strokeStyle = "rgba(59, 130, 246, 0.5)";
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Graphite layers in anode
        ctx.save();
        ctx.clip();
        ctx.strokeStyle = "rgba(59, 130, 246, 0.15)";
        ctx.lineWidth = 1;
        for (let i = 0; i < 10; i++) {
            const ly = anodeRect.y + 20 + i * (anodeRect.h - 40) / 9;
            ctx.beginPath();
            ctx.moveTo(anodeRect.x + 10, ly);
            ctx.lineTo(anodeRect.x + anodeRect.w - 10, ly);
            ctx.stroke();
        }
        ctx.restore();

        // Cathode
        const cg = ctx.createLinearGradient(cathodeRect.x, 0, cathodeRect.x + cathodeRect.w, 0);
        cg.addColorStop(0, "rgba(239, 68, 68, 0.25)");
        cg.addColorStop(1, "rgba(185, 28, 28, 0.45)");
        ctx.fillStyle = cg;
        roundRect(cathodeRect.x, cathodeRect.y, cathodeRect.w, cathodeRect.h, 12);
        ctx.fill();
        ctx.strokeStyle = "rgba(239, 68, 68, 0.5)";
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Oxide layers in cathode
        ctx.save();
        roundRect(cathodeRect.x, cathodeRect.y, cathodeRect.w, cathodeRect.h, 12);
        ctx.clip();
        ctx.strokeStyle = "rgba(239, 68, 68, 0.15)";
        for (let i = 0; i < 10; i++) {
            const ly = cathodeRect.y + 20 + i * (cathodeRect.h - 40) / 9;
            ctx.beginPath();
            ctx.moveTo(cathodeRect.x + 10, ly);
            ctx.lineTo(cathodeRect.x + cathodeRect.w - 10, ly);
            ctx.stroke();
        }
        ctx.restore();
    }

    function drawSeparator() {
        ctx.fillStyle = "rgba(251, 191, 36, 0.3)";
        roundRect(separatorRect.x - 2, separatorRect.y, separatorRect.w + 4, separatorRect.h, 4);
        ctx.fill();
        ctx.strokeStyle = "rgba(251, 191, 36, 0.55)";
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        ctx.stroke();
        ctx.setLineDash([]);

        // Porous dots
        ctx.fillStyle = "rgba(251, 191, 36, 0.4)";
        for (let i = 0; i < 12; i++) {
            const py = separatorRect.y + 15 + i * ((separatorRect.h - 30) / 11);
            ctx.beginPath();
            ctx.arc(separatorRect.x + separatorRect.w / 2, py, 2, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    function drawElectrolyteBackground() {
        // Left electrolyte region
        const leftX = anodeRect.x + anodeRect.w;
        const leftW = separatorRect.x - leftX;
        ctx.fillStyle = "rgba(139, 92, 246, 0.08)";
        ctx.fillRect(leftX, electrolyteRect.y, leftW, electrolyteRect.h);

        // Right electrolyte region
        const rightX = separatorRect.x + separatorRect.w;
        const rightW = cathodeRect.x - rightX;
        ctx.fillStyle = "rgba(139, 92, 246, 0.08)";
        ctx.fillRect(rightX, electrolyteRect.y, rightW, electrolyteRect.h);
    }

    function drawLabels() {
        ctx.font = "600 13px 'Inter', sans-serif";
        ctx.textAlign = "center";

        // Anode label
        ctx.fillStyle = "#60a5fa";
        ctx.fillText("ANODE (−)", anodeRect.x + anodeRect.w / 2, anodeRect.y + anodeRect.h + 22);
        ctx.font = "400 10px 'JetBrains Mono', monospace";
        ctx.fillStyle = "#94a3b8";
        ctx.fillText("Graphite (C₆)", anodeRect.x + anodeRect.w / 2, anodeRect.y + anodeRect.h + 37);

        // Cathode label
        ctx.font = "600 13px 'Inter', sans-serif";
        ctx.fillStyle = "#f87171";
        ctx.fillText("CATHODE (+)", cathodeRect.x + cathodeRect.w / 2, cathodeRect.y + cathodeRect.h + 22);
        ctx.font = "400 10px 'JetBrains Mono', monospace";
        ctx.fillStyle = "#94a3b8";
        ctx.fillText("LiCoO₂", cathodeRect.x + cathodeRect.w / 2, cathodeRect.y + cathodeRect.h + 37);

        // Separator label
        ctx.save();
        ctx.translate(separatorRect.x + separatorRect.w / 2, separatorRect.y + separatorRect.h / 2);
        ctx.rotate(-Math.PI / 2);
        ctx.font = "600 9px 'Inter', sans-serif";
        ctx.fillStyle = "#fbbf24";
        ctx.textAlign = "center";
        ctx.fillText("SEPARATOR", 0, -10);
        ctx.restore();

        // Electrolyte label
        const elCenterX = (anodeRect.x + anodeRect.w + separatorRect.x) / 2;
        ctx.font = "500 9px 'Inter', sans-serif";
        ctx.fillStyle = "#a78bfa";
        ctx.textAlign = "center";
        ctx.fillText("Electrolyte", elCenterX, electrolyteRect.y + 14);
        ctx.fillText("(LiPF₆)", elCenterX, electrolyteRect.y + 26);

        const erCenterX = (separatorRect.x + separatorRect.w + cathodeRect.x) / 2;
        ctx.fillText("Electrolyte", erCenterX, electrolyteRect.y + 14);
        ctx.fillText("(LiPF₆)", erCenterX, electrolyteRect.y + 26);
    }

    function drawExternalCircuit() {
        const wp = wirePathTop;
        ctx.strokeStyle = "rgba(250, 204, 21, 0.35)";
        ctx.lineWidth = 2.5;
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(wp.anodeTop.x, wp.anodeTop.y);
        ctx.lineTo(wp.anodeWire.x, wp.anodeWire.y);
        ctx.lineTo(wp.cathodeWire.x, wp.cathodeWire.y);
        ctx.lineTo(wp.cathodeTop.x, wp.cathodeTop.y);
        ctx.stroke();

        // Wire label
        ctx.font = "500 9px 'Inter', sans-serif";
        ctx.fillStyle = "#facc15";
        ctx.textAlign = "center";
        ctx.fillText("External Circuit (e⁻ flow)", (wp.anodeWire.x + wp.cathodeWire.x) / 2, wp.anodeWire.y - 10);

        // Arrow showing electron direction
        const arrowY = wp.anodeWire.y;
        const arrowX = (wp.anodeWire.x + wp.cathodeWire.x) / 2;
        const arrowDir = mode === "discharge" ? 1 : -1; // discharge: anode→cathode (left→right)
        ctx.fillStyle = "#facc15";
        ctx.beginPath();
        ctx.moveTo(arrowX + 12 * arrowDir, arrowY - 6);
        ctx.lineTo(arrowX + 22 * arrowDir, arrowY);
        ctx.lineTo(arrowX + 12 * arrowDir, arrowY + 6);
        ctx.fill();
    }

    function drawLoadOrCharger() {
        const wp = wirePathTop;
        const cx = (wp.anodeWire.x + wp.cathodeWire.x) / 2;
        const cy = wp.anodeWire.y;

        if (mode === "discharge") {
            // Light bulb icon
            ctx.save();
            const bulbR = 16;
            // Glow
            const pulse = 0.5 + 0.5 * Math.sin(animTime * 3);
            drawGlow(cx, cy, 35, "rgb(250, 204, 21)", 0.1 + 0.08 * pulse);
            // Bulb body
            ctx.fillStyle = `rgba(250, 204, 21, ${0.25 + 0.15 * pulse})`;
            ctx.strokeStyle = "rgba(250, 204, 21, 0.6)";
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(cx, cy, bulbR, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            // Bulb text
            ctx.font = "700 10px 'Inter', sans-serif";
            ctx.fillStyle = "#facc15";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("LOAD", cx, cy);
            ctx.restore();
        } else {
            // Charger icon
            ctx.save();
            const boxW = 44, boxH = 26;
            ctx.fillStyle = "rgba(52, 211, 153, 0.2)";
            ctx.strokeStyle = "rgba(52, 211, 153, 0.6)";
            ctx.lineWidth = 1.5;
            roundRect(cx - boxW / 2, cy - boxH / 2, boxW, boxH, 6);
            ctx.fill();
            ctx.stroke();
            ctx.font = "700 9px 'Inter', sans-serif";
            ctx.fillStyle = "#34d399";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("CHARGER", cx, cy);
            ctx.restore();
        }
    }

    function drawIons() {
        // Direction: discharge → anode to cathode (left to right)
        //            charge   → cathode to anode (right to left)
        const fromX = mode === "discharge"
            ? anodeRect.x + anodeRect.w + 5
            : cathodeRect.x - 5;
        const toX = mode === "discharge"
            ? cathodeRect.x - 5
            : anodeRect.x + anodeRect.w + 5;

        const ionDir = mode === "discharge" ? "Li⁺ →" : "← Li⁺";

        ions.forEach((ion) => {
            if (paused) return;
            ion.t += ion.speed * speed * 0.004;
            if (ion.t > 1) {
                ion.t -= 1;
                ion.lane = electrolyteRect.y + 30 + Math.random() * (electrolyteRect.h - 60);
            }

            const x = fromX + (toX - fromX) * ion.t;
            const y = ion.lane + Math.sin(ion.t * Math.PI * 4 + ion.lane) * 6;

            // Glow
            drawGlow(x, y, 14, "rgb(34, 211, 238)", 0.12 * ion.glow);

            // Ion body
            ctx.fillStyle = `rgba(34, 211, 238, ${0.7 + 0.3 * ion.glow})`;
            ctx.beginPath();
            ctx.arc(x, y, ion.size, 0, Math.PI * 2);
            ctx.fill();

            // Li+ text
            ctx.font = `600 ${Math.max(7, ion.size * 1.8)}px 'JetBrains Mono', monospace`;
            ctx.fillStyle = "#fff";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("Li⁺", x, y);
        });

        // Ion direction label in electrolyte
        ctx.font = "600 10px 'Inter', sans-serif";
        ctx.fillStyle = "rgba(34, 211, 238, 0.6)";
        ctx.textAlign = "center";
        const elMidX = (anodeRect.x + anodeRect.w + cathodeRect.x) / 2;
        ctx.fillText(ionDir, elMidX, electrolyteRect.y + electrolyteRect.h - 12);
    }

    function drawElectrons() {
        const wp = wirePathTop;
        // Path: anode top → anodeWire → cathodeWire → cathode top (discharge)
        // Reverse for charge
        const pathPoints = mode === "discharge"
            ? [wp.anodeTop, wp.anodeWire, wp.cathodeWire, wp.cathodeTop]
            : [wp.cathodeTop, wp.cathodeWire, wp.anodeWire, wp.anodeTop];

        // Calc total path length
        const segs = [];
        let totalLen = 0;
        for (let i = 0; i < pathPoints.length - 1; i++) {
            const dx = pathPoints[i + 1].x - pathPoints[i].x;
            const dy = pathPoints[i + 1].y - pathPoints[i].y;
            const len = Math.sqrt(dx * dx + dy * dy);
            segs.push({ from: pathPoints[i], to: pathPoints[i + 1], len });
            totalLen += len;
        }

        electrons.forEach((e) => {
            if (paused) return;
            e.t += e.speed * speed * 0.003;
            if (e.t > 1) e.t -= 1;

            // Find position along path
            let dist = e.t * totalLen;
            let px = 0, py = 0;
            for (const seg of segs) {
                if (dist <= seg.len) {
                    const frac = dist / seg.len;
                    px = seg.from.x + (seg.to.x - seg.from.x) * frac;
                    py = seg.from.y + (seg.to.y - seg.from.y) * frac;
                    break;
                }
                dist -= seg.len;
            }

            // Glow
            drawGlow(px, py, 10, "rgb(250, 204, 21)", 0.15);

            // Electron body
            ctx.fillStyle = "rgba(250, 204, 21, 0.9)";
            ctx.beginPath();
            ctx.arc(px, py, e.size, 0, Math.PI * 2);
            ctx.fill();

            // e- text
            ctx.font = `600 ${Math.max(7, e.size * 2)}px 'JetBrains Mono', monospace`;
            ctx.fillStyle = "#1a1a2e";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("e⁻", px, py);
        });
    }

    function drawLegend() {
        const lx = 16;
        const ly = 16;
        ctx.font = "500 10px 'Inter', sans-serif";

        const items = [
            { color: "#22d3ee", label: "Li⁺ ions" },
            { color: "#facc15", label: "Electrons (e⁻)" },
        ];

        items.forEach((item, i) => {
            ctx.fillStyle = item.color;
            ctx.beginPath();
            ctx.arc(lx + 5, ly + i * 20 + 5, 5, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "#94a3b8";
            ctx.textAlign = "left";
            ctx.textBaseline = "middle";
            ctx.fillText(item.label, lx + 16, ly + i * 20 + 5);
        });
    }

    // --- UI Updates ---
    function updateUI() {
        // SOC
        if (!paused) {
            if (mode === "discharge") {
                soc = Math.max(5, soc - 0.015 * speed);
            } else {
                soc = Math.min(98, soc + 0.015 * speed);
            }
        }

        const socEl = document.getElementById("socValue");
        const socRing = document.getElementById("socRing");
        const voltEl = document.getElementById("voltageValue");
        const voltFill = document.getElementById("voltageFill");

        if (socEl) socEl.textContent = Math.round(soc) + "%";

        // SOC ring
        if (socRing) {
            const circumference = 2 * Math.PI * 42;
            const offset = circumference - (soc / 100) * circumference;
            socRing.style.strokeDasharray = circumference;
            socRing.style.strokeDashoffset = offset;
            socRing.style.stroke = soc > 60 ? "#34d399" : soc > 25 ? "#fb923c" : "#f87171";
        }

        // Voltage (map SOC to 2.5V - 4.2V roughly)
        if (voltEl) {
            const v = 2.5 + (soc / 100) * 1.7;
            voltEl.textContent = v.toFixed(2) + "V";
        }

        if (voltFill) {
            voltFill.style.width = ((soc / 100) * 100) + "%";
        }
    }

    function updateReactions() {
        const anodeR = document.getElementById("anodeReaction");
        const cathodeR = document.getElementById("cathodeReaction");
        const overallR = document.getElementById("overallReaction");
        const statusBadge = document.getElementById("statusBadge");

        if (mode === "discharge") {
            if (anodeR) anodeR.textContent = "LiC₆ → Li⁺ + e⁻ + C₆";
            if (cathodeR) cathodeR.textContent = "Li⁺ + e⁻ + CoO₂ → LiCoO₂";
            if (overallR) overallR.textContent = "LiC₆ + CoO₂ → C₆ + LiCoO₂";
            if (statusBadge) { statusBadge.textContent = "● Discharging"; statusBadge.className = "badge badge-green"; }
        } else {
            if (anodeR) anodeR.textContent = "Li⁺ + e⁻ + C₆ → LiC₆";
            if (cathodeR) cathodeR.textContent = "LiCoO₂ → Li⁺ + e⁻ + CoO₂";
            if (overallR) overallR.textContent = "C₆ + LiCoO₂ → LiC₆ + CoO₂";
            if (statusBadge) { statusBadge.textContent = "● Charging"; statusBadge.className = "badge badge-orange"; }
        }

        // Highlight active explanation card
        const expD = document.getElementById("expDischarge");
        const expC = document.getElementById("expCharge");
        if (expD) expD.classList.toggle("active-mode", mode === "discharge");
        if (expC) expC.classList.toggle("active-mode", mode === "charge");
    }

    // --- Animation Loop ---
    function loop(ts) {
        if (!paused) {
            animTime += 0.016 * speed;
        }
        draw();
        updateUI();
        requestAnimationFrame(loop);
    }

    // --- Event Listeners ---
    document.getElementById("btnDischarge").addEventListener("click", () => {
        mode = "discharge";
        document.getElementById("btnDischarge").classList.add("active");
        document.getElementById("btnCharge").classList.remove("active");
        updateReactions();
    });

    document.getElementById("btnCharge").addEventListener("click", () => {
        mode = "charge";
        document.getElementById("btnCharge").classList.add("active");
        document.getElementById("btnDischarge").classList.remove("active");
        updateReactions();
    });

    document.getElementById("speedSlider").addEventListener("input", (e) => {
        speed = parseFloat(e.target.value);
    });

    document.getElementById("pauseBtn").addEventListener("click", () => {
        paused = !paused;
        document.getElementById("pauseBtn").textContent = paused ? "▶ Play" : "⏸ Pause";
    });

    // Add inline SVG gradient for SOC ring
    const svgRing = document.querySelector(".soc-ring");
    if (svgRing) {
        const defs = document.createElementNS("http://www.w3.org/2000/svg", "defs");
        const grad = document.createElementNS("http://www.w3.org/2000/svg", "linearGradient");
        grad.setAttribute("id", "socGradient");
        const s1 = document.createElementNS("http://www.w3.org/2000/svg", "stop");
        s1.setAttribute("offset", "0%");
        s1.setAttribute("stop-color", "#22d3ee");
        const s2 = document.createElementNS("http://www.w3.org/2000/svg", "stop");
        s2.setAttribute("offset", "100%");
        s2.setAttribute("stop-color", "#34d399");
        grad.appendChild(s1);
        grad.appendChild(s2);
        defs.appendChild(grad);
        svgRing.insertBefore(defs, svgRing.firstChild);
    }

    // Badge orange class
    const style = document.createElement("style");
    style.textContent = `.badge-orange { background: rgba(251,146,60,0.15); color: #fb923c; border-color: rgba(251,146,60,0.25); }`;
    document.head.appendChild(style);

    // --- Init ---
    window.addEventListener("resize", resize);
    resize();
    updateReactions();
    requestAnimationFrame(loop);
})();
