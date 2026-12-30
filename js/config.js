/* =====================================================================
   config.js — Configuración y utilidades compartidas de Import Tech BA

   ⚠️ IMPORTANTE: este archivo debe cargarse ANTES que el resto de los
   scripts de cada página (global.js, index.js, productos.js, etc.).

   Centraliza acá todo lo que antes estaba repetido en varios archivos:
   la ruta del JSON, los nombres de novedades, el número de WhatsApp y
   las funciones que se usan en más de una página.
   ===================================================================== */

const IT = (() => {
    "use strict";

    /* ----------------------------- Constantes ----------------------------- */
    const RUTA_JSON = "../data/productos_2026-12-30_13-38-18.json";

    const NOMBRES_NOVEDAD = [
        "iPhone 18",
        "Samsung Galaxy Z Fold8 Ultra",
        "Samsung Galaxy Z Flip8",
        "DJI Osmo Pocket 4 Pro"
    ];

    // Número de WhatsApp de toda la web (sin "+", espacios ni guiones).
    // Al cambiarlo se actualizan solos todos los links wa.me y los textos
    // con data-wpp-numero (ver global.js).
    const WHATSAPP = "5491162817467";

    // ID de Google Analytics 4. Se saca de analytics.google.com
    // > Administrar > Flujos de datos. Mientras esté vacío no se carga Analytics.
    // Solo se activa si el visitante acepta las cookies (ver global.js).
    const GA_ID = "G-J7J3MP6MQE";

    // Imagen de reemplazo (ícono de cámara gris) para productos sin foto
    // o con el link de la imagen roto. Es un SVG embebido: no depende de rutas.
    const IMG_NO_DISPONIBLE =
        "data:image/svg+xml;charset=utf-8," +
        encodeURIComponent(
            "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200'>" +
            "<rect width='200' height='200' fill='#f0f0f0'/>" +
            "<g fill='none' stroke='#b4b4b4' stroke-width='6' stroke-linejoin='round'>" +
            "<path d='M62 82h18l8-12h24l8 12h18a6 6 0 0 1 6 6v44a6 6 0 0 1-6 6H62a6 6 0 0 1-6-6V88a6 6 0 0 1 6-6z'/>" +
            "<circle cx='100' cy='109' r='16'/>" +
            "</g></svg>"
        );

    /* ----------------------------- Utilidades ----------------------------- */
    const esNovedad = (producto) => NOMBRES_NOVEDAD.includes(producto.nombre);

    // Texto normalizado: minúsculas + sin acentos (búsqueda tolerante).
    const normalizar = (txt) =>
        (txt ?? "")
            .toString()
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "");

    // Debounce genérico reutilizable.
    const debounce = (fn, ms) => {
        let timer;
        return (...args) => {
            clearTimeout(timer);
            timer = setTimeout(() => fn(...args), ms);
        };
    };

    // Orden único usado en todo el sitio:
    // novedades primero y, dentro de cada grupo, más recientes primero.
    const comparadorNovedadFecha = (a, b) => {
        const an = esNovedad(a);
        const bn = esNovedad(b);
        if (an !== bn) return an ? -1 : 1;
        return new Date(b.fecha_publicacion) - new Date(a.fecha_publicacion);
    };

    // Filtra activos y los devuelve ya ordenados (sin mutar el original).
    const ordenarCatalogo = (productos) =>
        productos.filter((p) => p.activo === true).sort(comparadorNovedadFecha);

    // Cantidad de productos destacados según el ancho de pantalla.
    const cantidadDestacados = () => {
        const ancho = window.innerWidth;
        if (ancho >= 992) return 8; // PC
        if (ancho >= 576) return 6; // Tablet
        return 4;                   // Celular
    };

    // Los monitores vienen cargados como "Ordenador" en el JSON: acá pasan a su
    // propia categoría. Se reconocen porque el nombre empieza con "Monitor".
    const separarMonitores = (p) =>
        p.categoria === "Ordenador" && /^monitor\b/i.test((p.nombre || "").trim())
            ? { ...p, categoria: "Monitor" }
            : p;

    // Descarga el catálogo (una sola vez por página).
    const cargarCatalogo = async () => {
        const resp = await fetch(RUTA_JSON);
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        return (await resp.json()).map(separarMonitores);
    };

    // Imagen principal de un producto: la primera de sus (hasta 4) fotos,
    // o el ícono "sin imagen" si no tiene ninguna.
    const fotosProducto = (imagenes) => (imagenes || []).filter(Boolean).slice(0, 4);
    const primeraImagen = (imagenes) => fotosProducto(imagenes)[0] || IMG_NO_DISPONIBLE;

    // Fotos de respaldo (2da, 3ra y 4ta) para el atributo data-respaldo.
    // Si la principal está rota, global.js prueba estas en orden.
    // Se codifican y se separan con espacios (una URL codificada no los tiene).
    const respaldoImagenes = (imagenes) =>
        fotosProducto(imagenes).slice(1).map(encodeURIComponent).join(" ");

    // Arma una URL de WhatsApp con el mensaje ya codificado.
    const urlWhatsApp = (texto) =>
        `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(texto)}`;

    // Número para mostrar en pantalla: "5491162817467" => "+54 9 11 62817467".
    // Pensado para celulares de CABA/GBA (549 + 11 + 8 dígitos); si el número
    // tiene otro formato, se muestra entero con "+" adelante.
    const telefonoVisible = () =>
        /^54911\d{8}$/.test(WHATSAPP)
            ? `+54 9 11 ${WHATSAPP.slice(5)}`
            : `+${WHATSAPP}`;

    return {
        RUTA_JSON,
        NOMBRES_NOVEDAD,
        WHATSAPP,
        GA_ID,
        IMG_NO_DISPONIBLE,
        primeraImagen,
        respaldoImagenes,
        esNovedad,
        normalizar,
        debounce,
        comparadorNovedadFecha,
        ordenarCatalogo,
        cantidadDestacados,
        cargarCatalogo,
        urlWhatsApp,
        telefonoVisible
    };
})();
