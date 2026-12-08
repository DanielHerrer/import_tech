/* =====================================================================
   productos.js — Catálogo Import Tech BA
   Buscador en memoria, instantáneo, con paginación. Sin recargas.

   Requiere config.js cargado antes (usa el objeto IT).
   ===================================================================== */

(() => {
    "use strict";

    /* ------------------------- Configuración ------------------------- */
    const DEBOUNCE_MS = 180;
    const OPCIONES_POR_PAGINA = [10, 20, 30, 40];
    const POR_PAGINA_DEFAULT = 20;

    /* ----------------------------- Estado ---------------------------- */
    const estado = {
        productos: [],            // catálogo completo (cargado una sola vez)
        busqueda: "",
        categoria: "",
        porPagina: POR_PAGINA_DEFAULT,
        paginaActual: 1
    };

    /* ----------- Referencias al DOM (se llenan en init) -------------- */
    const dom = {};

    /* ----------- Lógica de filtrado (pura: no muta, no toca DOM) ------ */

    /* ---------------------- Sinónimos de búsqueda --------------------- */
    // Cada grupo junta palabras que la gente usa para lo mismo.
    //   palabras:  términos genéricos; buscar cualquiera activa el grupo entero.
    //   incluye:   marcas/modelos que se buscan cuando se activa el grupo, pero que
    //              NO lo activan (buscar "celular" encuentra iPhone, pero buscar
    //              "iphone" no trae Redmi ni Motorola).
    //   categoria: (opcional) suma puntos a los productos de esa categoría.
    // Escribir en minúscula, sin acentos y en singular (los plurales se resuelven solos).
    // Para agregar uno nuevo, sumar una línea con el mismo formato.
    const SINONIMOS = [
        { palabras: ["auricular", "audifono", "headphone", "headset", "earbud"], incluye: ["airpod", "bud"] },
        { palabras: ["parlante", "bocina", "speaker", "altavoz"], incluye: ["jbl", "homepod", "echo"] },
        { palabras: ["celular", "telefono", "smartphone", "movil"], incluye: ["iphone", "motorola", "moto", "redmi", "poco"], categoria: "Celular" },
        { palabras: ["notebook", "laptop", "computadora", "computador", "ordenador"], incluye: ["macbook", "imac", "mac"], categoria: "Ordenador" },
        { palabras: ["tablet", "tableta", "lector"], incluye: ["ipad", "pad", "kindle"], categoria: "Tablet" },
        { palabras: ["consola", "videojuego", "juego", "gamer", "gaming"], incluye: ["playstation", "ps5", "xbox", "nintendo", "joystick", "joy-con"], categoria: "Videojuegos" },
        { palabras: ["joystick", "gamepad"], incluye: ["joy-con"] },
        { palabras: ["camara", "fotografia", "mirrorless", "reflex", "dslr"], incluye: ["gopro", "insta360", "osmo", "canon", "nikon"], categoria: "Fotografía" },
        { palabras: ["dron", "drone", "cuadricoptero"], incluye: ["mavic", "avata"], categoria: "Dron" },
        { palabras: ["reloj", "smartwatch"], incluye: ["watch", "garmin"] },
        { palabras: ["anteojo", "gafa", "glasses"], incluye: ["ray-ban", "rayban"], categoria: "Lentes" },
        { palabras: ["microfono"], incluye: ["mic"] },
        { palabras: ["vr", "visor"], incluye: ["quest", "realidad virtual"] },
        { palabras: ["aspiradora"], incluye: ["vacuum"] },
        { palabras: ["secador", "secadora"], incluye: ["dyson"] },
        { palabras: ["tv", "television", "streaming"], incluye: ["chromecast"] }
    ];

    // Raíz simple para tolerar plurales: "auriculares" -> "auricular", "drones" -> "dron".
    function raiz(w) {
        if (w.length > 5 && w.endsWith("es")) return w.slice(0, -2);
        if (w.length > 3 && w.endsWith("s")) return w.slice(0, -1);
        return w;
    }

    // Una palabra buscada pertenece a un grupo si su raíz y la de algún término
    // empiezan igual (mín. 4 letras): así "celu" ya activa el grupo de celulares.
    const GRUPOS = SINONIMOS.map((g) => ({
        raices: g.palabras.map((p) => raiz(IT.normalizar(p))),
        incluye: (g.incluye || []).map((p) => IT.normalizar(p)),
        categoria: g.categoria || ""
    }));

    function gruposDe(r) {
        if (r.length < 4) return GRUPOS.filter((g) => g.raices.includes(r));
        return GRUPOS.filter((g) =>
            g.raices.some((t) => t === r || (t.length >= 4 && (t.startsWith(r) || r.startsWith(t))))
        );
    }

    /* ----------------------- Índice de productos ---------------------- */
    // Texto normalizado de cada producto, calculado una sola vez (las descripciones son largas).
    const indice = new WeakMap();

    function textosDe(producto) {
        let t = indice.get(producto);
        if (!t) {
            const versiones = Array.isArray(producto.versiones) ? producto.versiones : [];
            t = {
                nombre: IT.normalizar([producto.nombre, ...versiones.map((v) => v.nombre_version)].join(" | ")),
                marca: IT.normalizar(producto.marca),
                categoria: IT.normalizar(producto.categoria),
                // la primera versión se usa para puntuar (cuántas veces y qué tan arriba)
                desc: IT.normalizar(versiones[0] && versiones[0].descripcion),
                descTodas: IT.normalizar(versiones.map((v) => v.descripcion).join(" | "))
            };
            indice.set(producto, t);
        }
        return t;
    }

    /* ---------------------------- Puntaje ----------------------------- */
    const escaparRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    // En la descripción (texto largo) la palabra tiene que empezar en un borde,
    // y las cortas o numéricas ("pro", "15") tienen que estar enteras,
    // para que "pro" no encuentre "procesador" ni "15" encuentre "1500mAh".
    function regexDescripcion(texto) {
        const entera = texto.length <= 3 || /^\d+$/.test(texto);
        return new RegExp(`(^|[^a-z0-9])${escaparRegex(texto)}${entera ? "(?![a-z0-9])" : ""}`, "g");
    }

    // Prepara cada palabra buscada con sus alternativas (ella misma + sinónimos).
    function prepararPalabra(texto) {
        const r = raiz(texto);
        const grupos = gruposDe(r);
        const sinonimos = new Set();
        for (const g of grupos) for (const t of [...g.raices, ...g.incluye]) if (t !== r) sinonimos.add(t);
        const alternativas = [{ texto: r, sinonimo: false }, ...[...sinonimos].map((t) => ({ texto: t, sinonimo: true }))];
        for (const a of alternativas) a.regex = regexDescripcion(a.texto);
        return {
            alternativas,
            categorias: new Set(grupos.map((g) => g.categoria).filter(Boolean))
        };
    }

    // Puntos que aporta la descripción: más si se menciona varias veces y arriba de todo.
    function puntosDescripcion(alt, t) {
        alt.regex.lastIndex = 0;
        let cant = 0;
        let primera = -1;
        let m;
        while ((m = alt.regex.exec(t.desc)) && cant < 6) {
            if (primera < 0) primera = m.index;
            cant++;
        }
        if (!cant) {
            // aparece solo en otra versión: coincide, pero suma poco
            alt.regex.lastIndex = 0;
            return alt.regex.test(t.descTodas) ? 2 : 0;
        }
        const arriba = primera < 300 ? 20 : primera < 1000 ? 10 : 0;
        const pts = cant * 3 + arriba;
        return alt.sinonimo ? Math.round(pts * 0.6) : pts;
    }

    // Puntaje de una palabra en un producto (0 = no aparece en ningún lado).
    //   nombre: 100 (sinónimo 80) · categoría: 60 · marca: 50 · descripción: hasta ~38
    function puntosPalabra(w, p, t) {
        let fuerte = 0;
        let desc = 0;
        for (const alt of w.alternativas) {
            if (t.nombre.includes(alt.texto)) fuerte = Math.max(fuerte, alt.sinonimo ? 80 : 100);
            if (t.categoria.includes(alt.texto)) fuerte = Math.max(fuerte, 60);
            if (t.marca.includes(alt.texto)) fuerte = Math.max(fuerte, 50);
            desc = Math.max(desc, puntosDescripcion(alt, t));
        }
        if (w.categorias.has(p.categoria)) fuerte = Math.max(fuerte, 60);
        return fuerte + desc;
    }

    // Puntaje total; -1 si alguna palabra no aparece en ningún lado.
    function puntaje(p, termino, palabras) {
        const t = textosDe(p);
        let total = t.nombre.includes(termino) ? 150 : 0; // frase completa en el nombre
        for (const w of palabras) {
            const pts = puntosPalabra(w, p, t);
            if (!pts) return -1;
            total += pts;
        }
        return total;
    }

    function filtrar({ productos, busqueda, categoria }) {
        const termino = IT.normalizar(busqueda).replace(/\s+/g, " ").trim();
        const enCategoria = productos.filter((p) => !categoria || p.categoria === categoria);

        // Sin búsqueda: orden único del sitio (novedades primero, luego más recientes)
        if (!termino) return enCategoria.sort(IT.comparadorNovedadFecha);

        const palabras = termino.split(" ").map(prepararPalabra);
        const resultado = [];
        for (const p of enCategoria) {
            const pts = puntaje(p, termino, palabras);
            if (pts > 0) resultado.push({ p, pts });
        }

        // Más puntaje primero; si empatan, el orden de siempre
        resultado.sort((a, b) => b.pts - a.pts || IT.comparadorNovedadFecha(a.p, b.p));
        return resultado.map((x) => x.p);
    }

    /* -------------------------- Paginación --------------------------- */

    // Ventana de páginas a mostrar, con elipsis (…) en los huecos.
    // Ej: total 18, actual 9 -> [1, "…", 8, 9, 10, "…", 18]
    function rangoPaginas(actual, total) {
        const delta = 1;
        const paginas = [];
        const izq = Math.max(2, actual - delta);
        const der = Math.min(total - 1, actual + delta);

        paginas.push(1);
        if (izq > 2) paginas.push("…");
        for (let i = izq; i <= der; i++) paginas.push(i);
        if (der < total - 1) paginas.push("…");
        if (total > 1) paginas.push(total);

        return paginas;
    }

    /* ------------------------------ Render --------------------------- */

    function crearBadge(clase, texto) {
        const badge = document.createElement("div");
        badge.classList.add(clase);
        badge.textContent = texto;
        return badge;
    }

    function crearCard(prod) {
        const ultimaVersion = prod.versiones[prod.versiones.length - 1];

        const card = document.createElement("div");
        card.className = "producto-card";
        card.setAttribute("role", "listitem");
        card.setAttribute("itemscope", "");
        card.setAttribute("itemtype", "https://schema.org/Product");

        card.innerHTML = `
            <img class="img-card" src="${IT.primeraImagen(ultimaVersion.imagenes)}" data-respaldo="${IT.respaldoImagenes(ultimaVersion.imagenes)}" alt="${prod.nombre}" itemprop="image">
            <h3 class="title-card" itemprop="name">${prod.nombre}</h3>
            <a href="detalles.html?id=${prod.id}" class="btn-card" itemprop="url">Ver más</a>
        `;

        if (prod.versiones.length > 1) {
            card.appendChild(crearBadge("producto-versiones", "Varias versiones"));
        }
        if (IT.esNovedad(prod)) {
            card.appendChild(crearBadge("producto-nuevo", "Nuevo ingreso"));
        }

        card.addEventListener("click", () => {
            window.location.href = `detalles.html?id=${prod.id}`;
        });

        return card;
    }

    function renderCards(productos) {
        dom.contenedor.innerHTML = "";

        if (productos.length === 0) {
            dom.mensaje.textContent = "No hay productos para mostrar...";
            dom.mensaje.style.display = "block";
            return;
        }
        dom.mensaje.textContent = "";
        dom.mensaje.style.display = "none";

        const fragment = document.createDocumentFragment();
        productos.forEach((prod) => fragment.appendChild(crearCard(prod)));
        dom.contenedor.appendChild(fragment);
    }

    // Indicador de rango: "1–12 de 216 productos"
    function renderRangoInfo(total, inicio, fin) {
        dom.rangoInfo.textContent =
            total === 0 ? "0 productos" : `${inicio}–${fin} de ${total} productos`;
    }

    function renderPaginacion(totalPaginas) {
        dom.paginacion.innerHTML = "";
        if (totalPaginas <= 1) return;

        const irA = (pagina) => {
            estado.paginaActual = pagina;
            aplicarFiltros();
            scrollAlCatalogo();
        };

        dom.paginacion.appendChild(
            crearBotonPagina("‹", estado.paginaActual - 1, {
                deshabilitado: estado.paginaActual === 1,
                aria: "Página anterior",
                onClick: irA
            })
        );

        for (const item of rangoPaginas(estado.paginaActual, totalPaginas)) {
            if (item === "…") {
                const span = document.createElement("span");
                span.className = "pagina-elipsis";
                span.textContent = "…";
                dom.paginacion.appendChild(span);
            } else {
                dom.paginacion.appendChild(
                    crearBotonPagina(item, item, {
                        activa: item === estado.paginaActual,
                        aria: `Página ${item}`,
                        onClick: irA
                    })
                );
            }
        }

        dom.paginacion.appendChild(
            crearBotonPagina("›", estado.paginaActual + 1, {
                deshabilitado: estado.paginaActual === totalPaginas,
                aria: "Página siguiente",
                onClick: irA
            })
        );
    }

    function crearBotonPagina(texto, pagina, { activa, deshabilitado, aria, onClick }) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "pagina-btn";
        btn.textContent = texto;
        if (aria) btn.setAttribute("aria-label", aria);

        if (activa) {
            btn.classList.add("activa");
            btn.setAttribute("aria-current", "page");
        }
        if (deshabilitado) {
            btn.disabled = true;
        } else {
            btn.addEventListener("click", () => onClick(pagina));
        }
        return btn;
    }

    /* --------------------------- Orquestación ------------------------ */

    function aplicarFiltros() {
        const filtrados = filtrar(estado);
        const total = filtrados.length;
        const totalPaginas = Math.max(1, Math.ceil(total / estado.porPagina));

        estado.paginaActual = Math.min(Math.max(1, estado.paginaActual), totalPaginas);

        const desde = (estado.paginaActual - 1) * estado.porPagina;
        const hasta = desde + estado.porPagina;
        const pagina = filtrados.slice(desde, hasta);

        renderCards(pagina);
        renderRangoInfo(total, desde + 1, Math.min(hasta, total));
        renderPaginacion(totalPaginas);
        sincronizarURL();
    }

    function scrollAlCatalogo() {
        const top = dom.contenedor.getBoundingClientRect().top + window.scrollY - 120;
        window.scrollTo({ top, behavior: "smooth" });
    }

    function sincronizarURL() {
        const params = new URLSearchParams();
        if (estado.busqueda) params.set("busqueda", estado.busqueda);
        if (estado.categoria) params.set("categoria", estado.categoria);
        if (estado.porPagina !== POR_PAGINA_DEFAULT) params.set("porPagina", estado.porPagina);
        if (estado.paginaActual > 1) params.set("pagina", estado.paginaActual);

        const query = params.toString();
        history.replaceState(null, "", query ? `?${query}` : location.pathname);
    }

    function marcarChipActiva() {
        dom.chips.forEach((chip) =>
            chip.classList.toggle("activa", chip.value === estado.categoria)
        );
    }

    function mostrarClearBtn() {
        dom.clearBtn.style.display = dom.input.value.length > 0 ? "block" : "none";
    }

    /* --------- Estado inicial desde la URL (deep-links / SEO) -------- */
    function leerEstadoInicial() {
        const params = new URLSearchParams(location.search);
        estado.busqueda = params.get("busqueda") || "";
        estado.categoria = params.get("categoria") || "";

        const pp = parseInt(params.get("porPagina"), 10);
        estado.porPagina = OPCIONES_POR_PAGINA.includes(pp) ? pp : POR_PAGINA_DEFAULT;

        const pag = parseInt(params.get("pagina"), 10);
        estado.paginaActual = Number.isInteger(pag) && pag > 0 ? pag : 1;

        dom.input.value = estado.busqueda;
        dom.porPagina.value = String(estado.porPagina);
    }

    /* ----------------------------- Eventos --------------------------- */
    function conectarEventos() {
        dom.form.addEventListener("submit", (e) => e.preventDefault());

        const buscarDebounced = IT.debounce(() => {
            estado.busqueda = dom.input.value.trim();
            estado.paginaActual = 1;
            aplicarFiltros();
        }, DEBOUNCE_MS);

        dom.input.addEventListener("input", () => {
            mostrarClearBtn();
            buscarDebounced();
        });

        dom.clearBtn.addEventListener("click", () => {
            dom.input.value = "";
            estado.busqueda = "";
            estado.paginaActual = 1;
            mostrarClearBtn();
            dom.input.focus();
            aplicarFiltros();
        });

        dom.chips.forEach((chip) => {
            chip.addEventListener("click", () => {
                estado.categoria = chip.value;
                estado.paginaActual = 1;
                marcarChipActiva();
                aplicarFiltros();
            });
        });

        dom.porPagina.addEventListener("change", () => {
            estado.porPagina = parseInt(dom.porPagina.value, 10) || POR_PAGINA_DEFAULT;
            estado.paginaActual = 1;
            aplicarFiltros();
        });
    }

    /* ------------------------------- Init ---------------------------- */
    async function init() {
        dom.input = document.getElementById("texto");
        dom.clearBtn = document.getElementById("clearInput");
        dom.porPagina = document.getElementById("porPagina");
        dom.chips = Array.from(document.querySelectorAll(".chip"));
        dom.contenedor = document.getElementById("contenedor-productos");
        dom.rangoInfo = document.getElementById("rango-info");
        dom.paginacion = document.getElementById("paginacion");
        dom.mensaje = document.getElementById("mensaje-productos");
        dom.form = document.querySelector("form.busqueda");

        leerEstadoInicial();
        mostrarClearBtn();
        marcarChipActiva();
        conectarEventos();

        try {
            const data = await IT.cargarCatalogo();
            estado.productos = data.filter((p) => p.activo === true);
            aplicarFiltros();
        } catch (err) {
            console.error("Error al cargar productos:", err);
            dom.mensaje.textContent =
                "No se pudieron cargar los productos. Intentá de nuevo más tarde.";
            dom.mensaje.style.display = "block";
        }
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }
})();
