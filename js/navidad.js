/* =====================================================================
   navidad.js — Dibuja las guirnaldas navideñas de los costados (solo index)
   Requiere config.js cargado antes (usa IT.debounce).

   La guirnalda se dibuja en SVG según el alto de la pantalla, así se ve
   nítida en cualquier dispositivo. Se redibuja si cambia el tamaño.
   Los estilos y la animación de las luces están en css/navidad.css.
   ===================================================================== */

(() => {
    "use strict";

    const SVG_NS = "http://www.w3.org/2000/svg";
    const COLORES_LUCES = ["#ff4d5e", "#ffd54a", "#4dff8b", "#4dc4ff", "#d77bff"];
    // Bolitas de adorno: [brillo, color, sombra]
    const COLORES_BOLAS = {
        roja: ["#ff8a8a", "#d0162b", "#6e0711"],
        dorada: ["#fff1b8", "#e0a82e", "#7a5410"],
        violeta: ["#e7b8ff", "#9245a1", "#3d1347"]
    };

    // Crea los dos costados (izquierda y derecha)
    const lados = ["izquierda", "derecha"].map((lado) => {
        const el = document.createElement("div");
        el.className = `navidad-lado navidad-${lado}`;
        el.setAttribute("aria-hidden", "true");
        document.body.appendChild(el);
        return el;
    });

    const crear = (tag, attrs) => {
        const el = document.createElementNS(SVG_NS, tag);
        Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
        return el;
    };

    function dibujarGuirnalda(ancho, alto) {
        const svg = crear("svg", { viewBox: `0 0 ${ancho} ${alto}`, preserveAspectRatio: "none" });

        // Halo borroso detrás de cada foco (se define una sola vez)
        const defs = crear("defs", {});
        const filtro = crear("filter", { id: "brilloFoco", x: "-150%", y: "-150%", width: "400%", height: "400%" });
        filtro.appendChild(crear("feGaussianBlur", { stdDeviation: Math.max(1.5, ancho * 0.07) }));
        defs.appendChild(filtro);

        // Degradados: bolitas brillantes (luz arriba a la izquierda) y moño
        Object.entries(COLORES_BOLAS).forEach(([nombre, [claro, medio, oscuro]]) => {
            const grad = crear("radialGradient", { id: `bola-${nombre}`, cx: "35%", cy: "30%", r: "75%" });
            grad.appendChild(crear("stop", { offset: "0%", "stop-color": claro }));
            grad.appendChild(crear("stop", { offset: "45%", "stop-color": medio }));
            grad.appendChild(crear("stop", { offset: "100%", "stop-color": oscuro }));
            defs.appendChild(grad);
        });
        const gradLazo = crear("linearGradient", { id: "cintaLazo", x1: "0", y1: "0", x2: "0", y2: "1" });
        gradLazo.appendChild(crear("stop", { offset: "0%", "stop-color": "#e8283c" }));
        gradLazo.appendChild(crear("stop", { offset: "100%", "stop-color": "#8f0b18" }));
        defs.appendChild(gradLazo);
        svg.appendChild(defs);

        // Eje de la guirnalda: casi recta, con una ondulación suave
        const centro = ancho * 0.3;
        const amplitud = ancho * 0.07;
        const periodo = 220;
        const xEn = (y) => centro + amplitud * Math.sin(y / periodo * Math.PI * 2);

        // Ramitas de pino: muchas "agujas" cortas en tres tonos de verde
        const largoAguja = Math.max(4, ancho * 0.26);
        const tonos = ["#0f3d1a", "#1f6b2d", "#3f9a4a"];
        tonos.forEach((tono, t) => {
            let d = "";
            for (let y = 0; y <= alto; y += 3) {
                const x = xEn(y);
                const ang = (y * 37 + t * 60) % 360 * Math.PI / 180;  // ángulo "aleatorio" estable
                const largo = largoAguja * (1 - t * 0.22);
                d += `M${x.toFixed(1)} ${y}l${(Math.cos(ang) * largo).toFixed(1)} ${(Math.sin(ang) * largo * 0.6).toFixed(1)}`;
            }
            svg.appendChild(crear("path", {
                d, fill: "none", stroke: tono, "stroke-width": Math.max(1.2, ancho * 0.045), "stroke-linecap": "round"
            }));
        });

        // Cinta roja que envuelve la guirnalda
        let cinta = "";
        for (let y = 0; y <= alto; y += 4) {
            const x = xEn(y) + largoAguja * 0.55 * Math.sin(y / 75 * Math.PI);
            cinta += `${y ? "L" : "M"}${x.toFixed(1)} ${y}`;
        }
        const grosorCinta = Math.max(2, ancho * 0.075);
        svg.appendChild(crear("path", { d: cinta, fill: "none", stroke: "#c8102e", "stroke-width": grosorCinta }));
        svg.appendChild(crear("path", { d: cinta, fill: "none", stroke: "#ff8a8a", "stroke-width": grosorCinta * 0.3, opacity: "0.6" }));

        const tamFoco = Math.min(11, Math.max(4, ancho * 0.2));

        // Regalos apilados abajo de todo
        const anchoRegalo = Math.max(14, ancho * 0.8);
        const regalos = crear("g", { transform: `translate(${(xEn(alto) - anchoRegalo * 0.3).toFixed(1)} ${alto})` });
        // Se dibuja primero el verde para que el rojo (y su moñito) quede por delante
        regalos.appendChild(regalo(anchoRegalo * 0.7, anchoRegalo * 0.55, "#1f6b2d", "#e0202f",
            anchoRegalo * 0.12, -anchoRegalo * 1.3));
        regalos.appendChild(regalo(anchoRegalo, anchoRegalo * 0.75, "#b3121f", "#ffd54a", 0, -anchoRegalo * 0.75));
        svg.appendChild(regalos);

        // Focos colgando de la guirnalda y, entre medio, adornos del otro lado
        // (acebo, bolita brillante, estrella y campana, en ese orden)
        const ADORNOS = [acebo, bolaBrillante, estrella, campana];
        const separacion = 64;
        let i = 0;
        for (let y = 70; y < alto - anchoRegalo * 1.6; y += separacion, i++) {
            const x = xEn(y);

            // El adorno va entre foco y foco; si quedaría encima de los regalos, se omite
            if (y + separacion / 2 + tamFoco * 3 < alto - anchoRegalo * 1.6) {
                const adorno = ADORNOS[i % ADORNOS.length](tamFoco, i);
                adorno.setAttribute("transform", `translate(${(x - largoAguja * 0.25).toFixed(1)} ${y + separacion / 2})`);
                svg.appendChild(adorno);
            }

            const color = COLORES_LUCES[i % COLORES_LUCES.length];
            const giro = i % 2 === 0 ? -25 : -10;
            const g = crear("g", {
                class: "foco",
                transform: `translate(${(x + largoAguja * 0.5).toFixed(1)} ${y}) rotate(${giro})`,
                style: `--duracion:${(1.4 + Math.random() * 1.6).toFixed(2)}s;--demora:${(-Math.random() * 3).toFixed(2)}s`
            });
            g.appendChild(crear("ellipse", {
                cx: 0, cy: tamFoco * 1.3, rx: tamFoco * 1.3, ry: tamFoco * 1.6,
                fill: color, filter: "url(#brilloFoco)", opacity: "0.95"
            }));
            g.appendChild(crear("rect", {
                x: -tamFoco * 0.35, y: 0, width: tamFoco * 0.7, height: tamFoco * 0.55, rx: 1, fill: "#9a9a9a"
            }));
            g.appendChild(crear("ellipse", {
                cx: 0, cy: tamFoco * 1.3, rx: tamFoco * 0.5, ry: tamFoco * 0.8, fill: color
            }));
            svg.appendChild(g);
        }

        // Arriba de todo: acebo, dos campanas y un moño de cinta
        const xArriba = xEn(0);
        const m = tamFoco * 1.3;
        const arriba = crear("g", { transform: `translate(${xArriba.toFixed(1)} ${m * 1.6})` });
        const hojas = acebo(tamFoco * 1.4);
        hojas.setAttribute("transform", `translate(${m * 0.6} ${-m * 0.4})`);
        arriba.appendChild(hojas);
        [-0.55, 0.55].forEach((dx) => {
            const c = campana(tamFoco * 1.1);
            c.setAttribute("transform", `translate(${m * dx} ${m * 1.5}) rotate(${dx * 25})`);
            arriba.appendChild(c);
        });
        arriba.appendChild(lazo(m));
        svg.appendChild(arriba);

        return svg;
    }

    /* ----------------------------- Adornos ----------------------------- */
    // Cada función devuelve un <g> dibujado alrededor del (0, 0);
    // quien lo usa lo ubica con transform.

    // Dos hojas de acebo con tres bayas rojas
    function acebo(t) {
        const g = crear("g", {});
        const hoja = `M0 0 Q ${t * 0.6} ${-t * 0.45} ${t * 1.3} 0 Q ${t * 0.6} ${t * 0.45} 0 0 Z`;
        [-35, 215].forEach((giro) => {
            g.appendChild(crear("path", {
                d: hoja, fill: "#1d7a3a", stroke: "#0f4d22", "stroke-width": Math.max(0.6, t * 0.08),
                transform: `rotate(${giro})`
            }));
        });
        [[0, 0], [t * 0.3, t * 0.25], [-t * 0.25, t * 0.28]].forEach(([cx, cy]) => {
            g.appendChild(crear("circle", { cx, cy, r: t * 0.24, fill: "#d0162b" }));
            g.appendChild(crear("circle", { cx: cx - t * 0.07, cy: cy - t * 0.07, r: t * 0.07, fill: "#fff", opacity: "0.6" }));
        });
        return g;
    }

    // Bolita brillante (roja, dorada o violeta, alternando) con su ganchito
    function bolaBrillante(t, i = 0) {
        const r = t * 1.05;
        const nombres = Object.keys(COLORES_BOLAS);
        const g = crear("g", {});
        g.appendChild(crear("rect", { x: -r * 0.28, y: -r * 0.3, width: r * 0.56, height: r * 0.4, rx: r * 0.08, fill: "#c9a24a" }));
        g.appendChild(crear("circle", { cx: 0, cy: r, r, fill: `url(#bola-${nombres[Math.floor(i / 4) % nombres.length]})` }));
        g.appendChild(crear("ellipse", {
            cx: -r * 0.35, cy: r * 0.6, rx: r * 0.28, ry: r * 0.17, fill: "#fff", opacity: "0.75",
            transform: `rotate(-35 ${-r * 0.35} ${r * 0.6})`
        }));
        return g;
    }

    // Moño de cinta: dos lazos con pliegue, nudo y dos colas con corte en V
    function lazo(m) {
        const g = crear("g", {});
        const relleno = "url(#cintaLazo)";
        const borde = { stroke: "#6e0711", "stroke-width": Math.max(0.6, m * 0.05), "stroke-linejoin": "round" };

        // Colas (detrás de los lazos)
        [-1, 1].forEach((lado) => {
            const l = (v) => (v * lado).toFixed(1);
            g.appendChild(crear("path", {
                d: `M${l(m * 0.1)} ${m * 0.15} C${l(m * 0.35)} ${m * 0.8} ${l(m * 0.55)} ${m * 1.4} ${l(m * 0.75)} ${m * 2.1}
                    L${l(m * 0.5)} ${m * 1.9} L${l(m * 0.32)} ${m * 2.15}
                    C${l(m * 0.25)} ${m * 1.4} ${l(m * 0.1)} ${m * 0.8} ${l(-m * 0.05)} ${m * 0.2} Z`,
                fill: relleno, ...borde
            }));
        });

        // Lazos con su pliegue interior más oscuro
        [-1, 1].forEach((lado) => {
            const l = (v) => (v * lado).toFixed(1);
            g.appendChild(crear("path", {
                d: `M0 0 C${l(m * 0.3)} ${-m * 0.75} ${l(m * 1.45)} ${-m * 0.85} ${l(m * 1.4)} ${-m * 0.1}
                    C${l(m * 1.35)} ${m * 0.45} ${l(m * 0.5)} ${m * 0.35} 0 0 Z`,
                fill: relleno, ...borde
            }));
            g.appendChild(crear("path", {
                d: `M${l(m * 0.15)} ${-m * 0.05} C${l(m * 0.4)} ${-m * 0.45} ${l(m * 0.95)} ${-m * 0.5} ${l(m * 1.0)} ${-m * 0.15}
                    C${l(m * 0.8)} ${-m * 0.05} ${l(m * 0.45)} ${m * 0.05} ${l(m * 0.15)} ${-m * 0.05} Z`,
                fill: "#7a0915", opacity: "0.55"
            }));
            // Brillo sobre el borde de arriba del lazo
            g.appendChild(crear("path", {
                d: `M${l(m * 0.35)} ${-m * 0.45} C${l(m * 0.7)} ${-m * 0.7} ${l(m * 1.15)} ${-m * 0.65} ${l(m * 1.25)} ${-m * 0.35}`,
                fill: "none", stroke: "#ff9aa5", "stroke-width": Math.max(0.6, m * 0.07), "stroke-linecap": "round", opacity: "0.7"
            }));
        });

        // Nudo del centro
        g.appendChild(crear("rect", {
            x: -m * 0.28, y: -m * 0.3, width: m * 0.56, height: m * 0.6, rx: m * 0.18,
            fill: relleno, ...borde
        }));
        g.appendChild(crear("rect", { x: -m * 0.12, y: -m * 0.22, width: m * 0.1, height: m * 0.44, rx: m * 0.05, fill: "#ff9aa5", opacity: "0.5" }));
        return g;
    }

    // Estrella dorada de cinco puntas
    function estrella(t) {
        const r = t * 1.05;
        let d = "";
        for (let k = 0; k < 10; k++) {
            const radio = k % 2 ? r * 0.45 : r;
            const ang = -Math.PI / 2 + k * Math.PI / 5;
            d += `${k ? "L" : "M"}${(Math.cos(ang) * radio).toFixed(1)} ${(r + Math.sin(ang) * radio).toFixed(1)}`;
        }
        return crear("path", { d: d + "Z", fill: "#f2c14e", stroke: "#c9962b", "stroke-width": Math.max(0.6, t * 0.08) });
    }

    // Campanita dorada
    function campana(t) {
        const r = t * 0.95;
        const g = crear("g", {});
        g.appendChild(crear("path", {
            d: `M${-r} ${r * 1.7} Q${-r * 0.85} ${r * 0.2} 0 0 Q${r * 0.85} ${r * 0.2} ${r} ${r * 1.7} Z`,
            fill: "#e8b93a", stroke: "#b8871f", "stroke-width": Math.max(0.6, t * 0.08)
        }));
        g.appendChild(crear("circle", { cx: 0, cy: r * 1.8, r: r * 0.25, fill: "#b8871f" }));
        g.appendChild(crear("path", {
            d: `M${-r * 0.45} ${r * 0.6} Q${-r * 0.4} ${r * 0.3} ${-r * 0.1} ${r * 0.2}`,
            fill: "none", stroke: "#fff3c4", "stroke-width": Math.max(0.6, t * 0.12), opacity: "0.8"
        }));
        return g;
    }

    // Caja de regalo con cinta y moñito (x, y = esquina de arriba a la izquierda)
    function regalo(w, h, colorCaja, colorCinta, x, y) {
        const g = crear("g", { transform: `translate(${x} ${y})` });
        const c = w * 0.16;
        g.appendChild(crear("rect", { x: 0, y: 0, width: w, height: h, rx: 2, fill: colorCaja }));
        g.appendChild(crear("rect", { x: -w * 0.04, y: 0, width: w * 1.08, height: h * 0.22, rx: 1.5, fill: colorCaja, opacity: "0.85" }));
        g.appendChild(crear("rect", { x: w / 2 - c / 2, y: 0, width: c, height: h, fill: colorCinta }));
        g.appendChild(crear("rect", { x: -w * 0.04, y: h * 0.07, width: w * 1.08, height: c * 0.7, fill: colorCinta }));
        g.appendChild(moñito(w / 2, 0, c * 1.5, colorCinta));
        return g;
    }

    // Moñito de cinta para los regalos: dos lazos redondeados que salen
    // del nudo, con el hueco interior marcado y un nudo al centro
    function moñito(cx, cy, m, color) {
        const g = crear("g", { transform: `translate(${cx.toFixed(1)} ${cy.toFixed(1)})` });
        const borde = { stroke: "rgba(0,0,0,0.35)", "stroke-width": Math.max(0.5, m * 0.08), "stroke-linejoin": "round" };
        [-1, 1].forEach((lado) => {
            const l = (v) => (v * lado).toFixed(1);
            // Lazo
            g.appendChild(crear("path", {
                d: `M0 ${-m * 0.15} C${l(m * 0.2)} ${-m * 1.1} ${l(m * 1.25)} ${-m * 1.0} ${l(m * 1.0)} ${-m * 0.3}
                    C${l(m * 0.85)} ${m * 0.05} ${l(m * 0.35)} ${m * 0.05} 0 ${-m * 0.15} Z`,
                fill: color, ...borde
            }));
            // Hueco interior del lazo (sombra)
            g.appendChild(crear("path", {
                d: `M${l(m * 0.22)} ${-m * 0.3} C${l(m * 0.35)} ${-m * 0.8} ${l(m * 0.9)} ${-m * 0.75} ${l(m * 0.78)} ${-m * 0.38} Z`,
                fill: "rgba(0,0,0,0.3)"
            }));
        });
        // Nudo
        g.appendChild(crear("ellipse", { cx: 0, cy: -m * 0.2, rx: m * 0.28, ry: m * 0.24, fill: color, ...borde }));
        g.appendChild(crear("ellipse", { cx: -m * 0.08, cy: -m * 0.27, rx: m * 0.1, ry: m * 0.07, fill: "#fff", opacity: "0.45" }));
        return g;
    }

    function dibujar() {
        const alto = window.innerHeight;
        lados.forEach((el) => {
            el.replaceChildren(dibujarGuirnalda(el.offsetWidth, alto));
        });
    }

    dibujar();
    window.addEventListener("resize", IT.debounce(dibujar, 200));
})();
