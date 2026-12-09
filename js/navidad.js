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

    // Número "al azar" entre 0 y 1, pero siempre igual para la misma semilla
    // (así la guirnalda no cambia de forma cada vez que se redibuja)
    const azar = (n) => {
        const s = Math.sin(n * 12.9898) * 43758.5453;
        return s - Math.floor(s);
    };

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
        // Degradados lineales: [id, x2, y2, paradas]
        const lineal = (id, x2, y2, paradas) => {
            const grad = crear("linearGradient", { id, x1: "0", y1: "0", x2, y2 });
            paradas.forEach(([offset, color]) => grad.appendChild(crear("stop", { offset, "stop-color": color })));
            defs.appendChild(grad);
        };
        // Cinta satinada del moño (vertical, con un brillo en el medio)
        lineal("cintaLazo", "0", "1", [["0%", "#ff5a6a"], ["35%", "#e01a32"], ["70%", "#b80f24"], ["100%", "#6f0612"]]);
        // Oro de las campanas: franjas que imitan el reflejo del metal
        lineal("oroCampana", "1", "0", [["0%", "#8a5a0c"], ["22%", "#e0a42a"], ["40%", "#fff1b3"], ["55%", "#f2c94c"], ["85%", "#b07a14"], ["100%", "#6e4508"]]);
        // Cajas de regalo: más oscuras hacia la derecha (volumen)
        lineal("cajaRoja", "1", "0", [["0%", "#e3283b"], ["60%", "#c4162a"], ["100%", "#8a0c1b"]]);
        lineal("cajaVerde", "1", "0", [["0%", "#2f9a48"], ["60%", "#1f7a35"], ["100%", "#124f22"]]);
        lineal("cintaOro", "1", "0", [["0%", "#ffe680"], ["50%", "#f2c14e"], ["100%", "#c9962b"]]);
        lineal("cintaRoja", "1", "0", [["0%", "#ff5a6a"], ["50%", "#e0202f"], ["100%", "#a10e1e"]]);
        svg.appendChild(defs);

        // Eje de la guirnalda: casi recta, con una ondulación suave
        const centro = ancho * 0.3;
        const amplitud = ancho * 0.07;
        const periodo = 220;
        const xEn = (y) => centro + amplitud * Math.sin(y / periodo * Math.PI * 2);

        // Ramas de pino: penachos de agujas que salen del eje en abanico,
        // inclinadas hacia abajo como un pino real. Tres capas: sombra, verde
        // medio y puntas claras; el largo varía (al azar, pero estable).
        const largoAguja = Math.max(4, ancho * 0.26);
        const capas = [
            { tono: "#0b3315", largo: 1.05, grosor: 0.05, paso: 4 },
            { tono: "#1d6a2c", largo: 0.9, grosor: 0.042, paso: 4 },
            { tono: "#4fae57", largo: 0.6, grosor: 0.032, paso: 7 }
        ];
        capas.forEach((capa, c) => {
            let d = "";
            for (let y = -6; y <= alto + 6; y += capa.paso) {
                const x = xEn(y);
                for (let k = 0; k < 4; k++) {
                    const semilla = y * 7.13 + k * 3.7 + c * 11.1;
                    const lado = k % 2 ? 1 : -1;
                    // abanico entre 20° y 75° respecto de la horizontal, apuntando hacia abajo
                    const ang = (20 + azar(semilla) * 55) * Math.PI / 180;
                    const largo = largoAguja * capa.largo * (0.65 + azar(semilla + 1) * 0.45);
                    const dx = Math.cos(ang) * largo * lado;
                    const dy = Math.sin(ang) * largo * 0.75;
                    d += `M${x.toFixed(1)} ${y}q${(dx * 0.5).toFixed(1)} ${(dy * 0.2).toFixed(1)} ${dx.toFixed(1)} ${dy.toFixed(1)}`;
                }
            }
            svg.appendChild(crear("path", {
                d, fill: "none", stroke: capa.tono,
                "stroke-width": Math.max(0.9, ancho * capa.grosor), "stroke-linecap": "round"
            }));
        });

        // Escarcha: algunos puntitos blancos sobre las puntas del pino
        let escarcha = "";
        for (let y = 10; y < alto; y += 9) {
            if (azar(y * 1.7) < 0.55) continue;
            const x = xEn(y) + (azar(y * 2.3) - 0.5) * largoAguja * 1.4;
            const r = Math.max(0.5, ancho * 0.018);
            escarcha += `M${(x - r).toFixed(1)} ${y}a${r} ${r} 0 1 0 ${(r * 2).toFixed(1)} 0a${r} ${r} 0 1 0 ${(-r * 2).toFixed(1)} 0`;
        }
        svg.appendChild(crear("path", { d: escarcha, fill: "#fff", opacity: "0.55" }));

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
        regalos.appendChild(regalo(anchoRegalo * 0.7, anchoRegalo * 0.55, "cajaVerde", "cintaRoja", "#e0202f",
            anchoRegalo * 0.12, -anchoRegalo * 1.3, false));
        regalos.appendChild(regalo(anchoRegalo, anchoRegalo * 0.75, "cajaRoja", "cintaOro", "#f2c14e",
            0, -anchoRegalo * 0.75, true));
        svg.appendChild(regalos);

        // Focos colgando de la guirnalda y, entre medio, adornos del otro lado
        // (acebo, bolita brillante, estrella y campana, en ese orden)
        const ADORNOS = [acebo, bolaBrillante, estrella, campana];
        const separacion = 64;
        const limite = alto - anchoRegalo * 1.6;

        // Cable de las luces: pasa por cada portalámparas y entre foco y foco
        // se "esconde" dentro del pino, formando curvitas
        const xFoco = (y) => xEn(y) + largoAguja * 0.5;
        let cable = `M${xEn(0).toFixed(1)} 0`;
        for (let y = 70; y < limite; y += separacion) {
            const yAntes = y - separacion / 2;
            cable += `Q${(xEn(yAntes) - largoAguja * 0.15).toFixed(1)} ${yAntes} ${xFoco(y).toFixed(1)} ${y}`;
        }
        svg.appendChild(crear("path", {
            d: cable, fill: "none", stroke: "#123d1c", "stroke-width": Math.max(0.8, ancho * 0.022), opacity: "0.9"
        }));

        let i = 0;
        for (let y = 70; y < limite; y += separacion, i++) {
            const x = xEn(y);

            // El adorno va entre foco y foco; si quedaría encima de los regalos, se omite.
            // Va dentro de un <g> que se balancea suavecito (ver navidad.css)
            if (y + separacion / 2 + tamFoco * 3 < limite) {
                const adorno = ADORNOS[i % ADORNOS.length](tamFoco, i);
                const soporte = crear("g", {
                    transform: `translate(${(x - largoAguja * 0.25).toFixed(1)} ${y + separacion / 2})`
                });
                const vaiven = crear("g", {
                    class: "adorno",
                    style: `--demora:${(-azar(i + 0.5) * 4).toFixed(2)}s`
                });
                vaiven.appendChild(adorno);
                soporte.appendChild(vaiven);
                svg.appendChild(soporte);
            }

            const color = COLORES_LUCES[i % COLORES_LUCES.length];
            const giro = i % 2 === 0 ? -25 : -10;
            const g = crear("g", {
                class: "foco",
                transform: `translate(${xFoco(y).toFixed(1)} ${y}) rotate(${giro})`,
                style: `--duracion:${(1.8 + azar(i) * 1.8).toFixed(2)}s;--demora:${(-azar(i + 9) * 3).toFixed(2)}s`
            });
            // Halo de luz
            g.appendChild(crear("ellipse", {
                class: "foco-halo",
                cx: 0, cy: tamFoco * 1.3, rx: tamFoco * 1.05, ry: tamFoco * 1.3,
                fill: color, filter: "url(#brilloFoco)"
            }));
            // Portalámparas verde oscuro con dos rayitas
            g.appendChild(crear("rect", {
                x: -tamFoco * 0.32, y: 0, width: tamFoco * 0.64, height: tamFoco * 0.6,
                rx: tamFoco * 0.12, fill: "#1e4d27", stroke: "#0d2a14", "stroke-width": Math.max(0.4, tamFoco * 0.05)
            }));
            g.appendChild(crear("path", {
                d: `M${-tamFoco * 0.3} ${tamFoco * 0.22}h${tamFoco * 0.6}M${-tamFoco * 0.3} ${tamFoco * 0.4}h${tamFoco * 0.6}`,
                stroke: "#3f7a48", "stroke-width": Math.max(0.3, tamFoco * 0.06)
            }));
            // Bombita con forma de gota y reflejo
            const b = tamFoco;
            g.appendChild(crear("path", {
                class: "foco-vidrio",
                d: `M${-b * 0.3} ${b * 0.58} C${-b * 0.75} ${b * 1.1} ${-b * 0.45} ${b * 2.15} 0 ${b * 2.15}
                    C${b * 0.45} ${b * 2.15} ${b * 0.75} ${b * 1.1} ${b * 0.3} ${b * 0.58} Z`,
                fill: color
            }));
            g.appendChild(crear("ellipse", {
                cx: -b * 0.17, cy: b * 1.2, rx: b * 0.11, ry: b * 0.3, fill: "#fff", opacity: "0.7"
            }));
            svg.appendChild(g);
        }

        // Arriba de todo: acebo, dos campanas y un moño de cinta
        const m = tamFoco * 1.3;
        // corrido lo justo para que el lazo de afuera no quede cortado por el borde
        const xArriba = Math.max(xEn(0), m * 1.7);
        const arriba = crear("g", { transform: `translate(${xArriba.toFixed(1)} ${m * 1.6})` });
        const hojas = acebo(tamFoco * 1.4);
        hojas.setAttribute("transform", `translate(${m * 0.6} ${-m * 0.4})`);
        arriba.appendChild(hojas);
        // Orden de dibujo: colas del moño atrás, campanas en el medio, lazos adelante
        const moño = lazo(m);
        arriba.appendChild(moño.colas);
        [[-0.62, 1.05, 14], [0.62, 1.2, -12]].forEach(([dx, dy, giro], k) => {
            // cordoncito rojo del que cuelga cada campana
            arriba.appendChild(crear("path", {
                d: `M0 ${m * 0.1}Q${m * dx * 0.4} ${m * dy * 0.6} ${m * dx} ${m * dy}`,
                fill: "none", stroke: "#8f0b18", "stroke-width": Math.max(0.5, m * 0.06)
            }));
            const soporte = crear("g", { transform: `translate(${(m * dx).toFixed(1)} ${(m * dy).toFixed(1)}) rotate(${giro})` });
            const vaiven = crear("g", { class: "adorno", style: `--demora:${-k * 1.3}s` });
            vaiven.appendChild(campana(tamFoco * 1.05));
            soporte.appendChild(vaiven);
            arriba.appendChild(soporte);
        });
        arriba.appendChild(moño.lazos);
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

    // Moño de cinta satinada. Devuelve dos grupos para poder dibujar las
    // campanas en el medio: { colas } (atrás) y { lazos } (adelante).
    function lazo(m) {
        const colas = crear("g", {});
        const lazos = crear("g", {});
        const relleno = "url(#cintaLazo)";
        const fino = Math.max(0.5, m * 0.045);
        const borde = { stroke: "#5c040e", "stroke-width": fino, "stroke-linejoin": "round" };

        [-1, 1].forEach((lado) => {
            const l = (v) => (v * lado).toFixed(2);

            // Cola ondulada, con corte en V en la punta
            colas.appendChild(crear("path", {
                d: `M${l(m * 0.12)} ${m * 0.15}
                    C${l(m * 0.55)} ${m * 0.8} ${l(m * 0.3)} ${m * 1.5} ${l(m * 0.85)} ${m * 2.35}
                    L${l(m * 0.6)} ${m * 2.2} L${l(m * 0.45)} ${m * 2.5}
                    C${l(m * 0.0)} ${m * 1.6} ${l(m * 0.25)} ${m * 0.9} ${l(-m * 0.1)} ${m * 0.25} Z`,
                fill: relleno, ...borde
            }));
            // Sombra del giro de la cola
            colas.appendChild(crear("path", {
                d: `M${l(m * 0.3)} ${m * 0.7} C${l(m * 0.45)} ${m * 1.0} ${l(m * 0.3)} ${m * 1.3} ${l(m * 0.45)} ${m * 1.6}
                    C${l(m * 0.3)} ${m * 1.3} ${l(m * 0.15)} ${m * 1.0} ${l(m * 0.3)} ${m * 0.7} Z`,
                fill: "#5c040e", opacity: "0.45"
            }));

            // Lazo: forma de gota redondeada que sale del nudo
            lazos.appendChild(crear("path", {
                d: `M0 0 C${l(m * 0.25)} ${-m * 0.95} ${l(m * 1.55)} ${-m * 1.15} ${l(m * 1.6)} ${-m * 0.35}
                    C${l(m * 1.65)} ${m * 0.3} ${l(m * 0.75)} ${m * 0.5} 0 0 Z`,
                fill: relleno, ...borde
            }));
            // Hueco interior del lazo (se ve la cara de adentro, más oscura)
            lazos.appendChild(crear("path", {
                d: `M${l(m * 0.22)} ${-m * 0.1} C${l(m * 0.45)} ${-m * 0.68} ${l(m * 1.2)} ${-m * 0.8} ${l(m * 1.27)} ${-m * 0.32}
                    C${l(m * 1.0)} ${-m * 0.18} ${l(m * 0.55)} ${-m * 0.02} ${l(m * 0.22)} ${-m * 0.1} Z`,
                fill: "#5c040e", opacity: "0.6"
            }));
            // Pliegue de abajo del lazo
            lazos.appendChild(crear("path", {
                d: `M${l(m * 0.25)} ${m * 0.12} Q${l(m * 0.8)} ${m * 0.32} ${l(m * 1.4)} ${m * 0.05}`,
                fill: "none", stroke: "#5c040e", "stroke-width": fino, opacity: "0.5", "stroke-linecap": "round"
            }));
            // Brillo satinado sobre el borde de arriba
            lazos.appendChild(crear("path", {
                d: `M${l(m * 0.3)} ${-m * 0.55} C${l(m * 0.65)} ${-m * 0.9} ${l(m * 1.2)} ${-m * 0.88} ${l(m * 1.42)} ${-m * 0.5}`,
                fill: "none", stroke: "#ffc2c9", "stroke-width": Math.max(0.6, m * 0.09), "stroke-linecap": "round", opacity: "0.75"
            }));
        });

        // Nudo del centro, con arruguitas y brillo
        lazos.appendChild(crear("rect", {
            x: -m * 0.3, y: -m * 0.32, width: m * 0.6, height: m * 0.64, rx: m * 0.2,
            fill: relleno, ...borde
        }));
        lazos.appendChild(crear("path", {
            d: `M${-m * 0.14} ${-m * 0.26} Q${-m * 0.2} 0 ${-m * 0.14} ${m * 0.26}M${m * 0.14} ${-m * 0.26} Q${m * 0.2} 0 ${m * 0.14} ${m * 0.26}`,
            fill: "none", stroke: "#5c040e", "stroke-width": fino, opacity: "0.5"
        }));
        lazos.appendChild(crear("ellipse", { cx: -m * 0.03, cy: -m * 0.12, rx: m * 0.08, ry: m * 0.14, fill: "#ffc2c9", opacity: "0.7" }));
        return { colas, lazos };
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

    // Campanita dorada: cuerpo con la boca acampanada, borde marcado,
    // badajo, argollita arriba y reflejo metálico
    function campana(t) {
        const r = t * 0.95;
        const fino = Math.max(0.5, t * 0.07);
        const g = crear("g", {});
        // argollita
        g.appendChild(crear("circle", { cx: 0, cy: r * 0.02, r: r * 0.16, fill: "none", stroke: "#a8740f", "stroke-width": fino * 1.4 }));
        // badajo (asoma por debajo)
        g.appendChild(crear("circle", { cx: 0, cy: r * 1.92, r: r * 0.2, fill: "#8a5a0c" }));
        // cuerpo
        g.appendChild(crear("path", {
            d: `M${-r * 0.3} ${r * 0.18}
                C${-r * 0.58} ${r * 0.24} ${-r * 0.6} ${r * 0.8} ${-r * 0.64} ${r * 1.22}
                C${-r * 0.68} ${r * 1.52} ${-r * 0.92} ${r * 1.62} ${-r * 1.0} ${r * 1.8}
                L${r * 1.0} ${r * 1.8}
                C${r * 0.92} ${r * 1.62} ${r * 0.68} ${r * 1.52} ${r * 0.64} ${r * 1.22}
                C${r * 0.6} ${r * 0.8} ${r * 0.58} ${r * 0.24} ${r * 0.3} ${r * 0.18}
                Q0 ${r * 0.06} ${-r * 0.3} ${r * 0.18} Z`,
            fill: "url(#oroCampana)", stroke: "#8a5a0c", "stroke-width": fino, "stroke-linejoin": "round"
        }));
        // borde de la boca
        g.appendChild(crear("ellipse", {
            cx: 0, cy: r * 1.8, rx: r * 1.0, ry: r * 0.15,
            fill: "url(#oroCampana)", stroke: "#8a5a0c", "stroke-width": fino
        }));
        // anillo decorativo en la cintura
        g.appendChild(crear("path", {
            d: `M${-r * 0.66} ${r * 1.32} Q0 ${r * 1.45} ${r * 0.66} ${r * 1.32}`,
            fill: "none", stroke: "#8a5a0c", "stroke-width": fino, opacity: "0.6"
        }));
        // reflejo
        g.appendChild(crear("path", {
            d: `M${-r * 0.38} ${r * 1.2} C${-r * 0.4} ${r * 0.8} ${-r * 0.35} ${r * 0.45} ${-r * 0.15} ${r * 0.3}`,
            fill: "none", stroke: "#fffbe6", "stroke-width": Math.max(0.6, t * 0.13), "stroke-linecap": "round", opacity: "0.85"
        }));
        return g;
    }

    // Caja de regalo (x, y = esquina de arriba a la izquierda de la tapa).
    // cuerpo con volumen, tapa que sobresale con su sombra, cinta con brillo,
    // lunares opcionales y moñito arriba
    function regalo(w, h, gradCaja, gradCinta, colorCinta, x, y, lunares) {
        const g = crear("g", { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})` });
        const c = w * 0.16;                 // ancho de la cinta
        const tapa = h * 0.24;
        const r = Math.max(1, w * 0.04);    // esquinas redondeadas
        const contorno = { stroke: "rgba(0,0,0,0.35)", "stroke-width": Math.max(0.5, w * 0.025) };

        // Cuerpo
        g.appendChild(crear("rect", { x: 0, y: tapa * 0.6, width: w, height: h - tapa * 0.6, rx: r, fill: `url(#${gradCaja})`, ...contorno }));
        if (lunares) {
            let d = "";
            const rl = w * 0.035;
            [[0.18, 0.5], [0.8, 0.45], [0.25, 0.82], [0.75, 0.8], [0.12, 0.68], [0.88, 0.65]].forEach(([px, py]) => {
                const cx = w * px, cy = h * py;
                d += `M${(cx - rl).toFixed(1)} ${cy.toFixed(1)}a${rl} ${rl} 0 1 0 ${(rl * 2).toFixed(1)} 0a${rl} ${rl} 0 1 0 ${(-rl * 2).toFixed(1)} 0`;
            });
            g.appendChild(crear("path", { d, fill: "#fff", opacity: "0.35" }));
        }
        // Cinta vertical del cuerpo, con brillo
        g.appendChild(crear("rect", { x: w / 2 - c / 2, y: tapa, width: c, height: h - tapa, fill: `url(#${gradCinta})` }));
        // Sombra que proyecta la tapa
        g.appendChild(crear("rect", { x: 0, y: tapa, width: w, height: h * 0.06, fill: "#000", opacity: "0.25" }));
        // Tapa (un poco más ancha que la caja)
        g.appendChild(crear("rect", { x: -w * 0.05, y: 0, width: w * 1.1, height: tapa, rx: r, fill: `url(#${gradCaja})`, ...contorno }));
        g.appendChild(crear("rect", { x: w / 2 - c / 2, y: 0, width: c, height: tapa, fill: `url(#${gradCinta})` }));
        // Brillo sobre el borde de la tapa
        g.appendChild(crear("rect", { x: -w * 0.02, y: tapa * 0.12, width: w * 1.04, height: tapa * 0.18, rx: tapa * 0.09, fill: "#fff", opacity: "0.25" }));
        g.appendChild(moñito(w / 2, 0, c * 1.5, colorCinta, gradCinta));
        return g;
    }

    // Moñito de los regalos: dos lazos con su hueco, dos colitas y el nudo
    function moñito(cx, cy, m, color, gradCinta) {
        const g = crear("g", { transform: `translate(${cx.toFixed(1)} ${cy.toFixed(1)})` });
        const relleno = gradCinta ? `url(#${gradCinta})` : color;
        const borde = { stroke: "rgba(0,0,0,0.4)", "stroke-width": Math.max(0.4, m * 0.07), "stroke-linejoin": "round" };
        [-1, 1].forEach((lado) => {
            const l = (v) => (v * lado).toFixed(2);
            // Colita (cae sobre la tapa)
            g.appendChild(crear("path", {
                d: `M${l(m * 0.05)} ${-m * 0.1} L${l(m * 0.75)} ${m * 0.55} L${l(m * 0.5)} ${m * 0.5} L${l(m * 0.48)} ${m * 0.75} L${l(-m * 0.1)} ${m * 0.05} Z`,
                fill: relleno, ...borde
            }));
            // Lazo
            g.appendChild(crear("path", {
                d: `M0 ${-m * 0.15} C${l(m * 0.15)} ${-m * 1.15} ${l(m * 1.3)} ${-m * 1.05} ${l(m * 1.05)} ${-m * 0.3}
                    C${l(m * 0.9)} ${m * 0.05} ${l(m * 0.35)} ${m * 0.05} 0 ${-m * 0.15} Z`,
                fill: relleno, ...borde
            }));
            // Hueco interior del lazo (sombra)
            g.appendChild(crear("path", {
                d: `M${l(m * 0.22)} ${-m * 0.3} C${l(m * 0.32)} ${-m * 0.82} ${l(m * 0.92)} ${-m * 0.78} ${l(m * 0.8)} ${-m * 0.38} Z`,
                fill: "rgba(0,0,0,0.32)"
            }));
        });
        // Nudo con brillo
        g.appendChild(crear("ellipse", { cx: 0, cy: -m * 0.2, rx: m * 0.28, ry: m * 0.25, fill: relleno, ...borde }));
        g.appendChild(crear("ellipse", { cx: -m * 0.08, cy: -m * 0.28, rx: m * 0.1, ry: m * 0.07, fill: "#fff", opacity: "0.55" }));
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
