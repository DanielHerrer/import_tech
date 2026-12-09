/* =====================================================================
   detalles.js — Página de detalle de producto
   (galería con miniaturas, flechas, swipe y modal; zoom; versiones;
    botones de compra por WhatsApp; barra de compra fija en celular;
    JSON-LD; productos relacionados)

   Requiere config.js cargado antes (usa el objeto IT).
   ===================================================================== */

(() => {
    "use strict";

    document.addEventListener("DOMContentLoaded", async () => {

        /* ===========================================================
           ESTADO DE LA GALERÍA
           =========================================================== */
        const galeria = {
            fotos: [],   // fotos de la versión elegida (máx. 4)
            indice: 0    // foto que se ve en grande
        };

        const img1 = document.querySelector(".img-1");
        const mainImg = document.getElementById("img-main");
        const miniaturas = document.getElementById("miniaturas");
        const contador = document.getElementById("galeria-contador");
        const flechaAnt = img1.querySelector(".galeria-flecha.anterior");
        const flechaSig = img1.querySelector(".galeria-flecha.siguiente");

        // Muestra en grande la foto i y marca su miniatura
        function verFoto(i) {
            const total = galeria.fotos.length;
            if (!total) return;
            galeria.indice = (i + total) % total;

            const actual = galeria.fotos[galeria.indice];
            // si esta foto falla, global.js prueba con las demás
            mainImg.dataset.respaldo = galeria.fotos
                .filter((_, j) => j !== galeria.indice)
                .map(encodeURIComponent)
                .join(" ");
            mainImg.src = actual;

            miniaturas.querySelectorAll(".sub-img").forEach((m, j) => {
                m.classList.toggle("activa", j === galeria.indice);
                m.setAttribute("aria-current", j === galeria.indice ? "true" : "false");
            });

            contador.textContent = total > 1 ? `${galeria.indice + 1} / ${total}` : "";
        }

        function armarGaleria(imagenes) {
            galeria.fotos = (imagenes || []).filter(Boolean).slice(0, 4);
            galeria.indice = 0;

            miniaturas.innerHTML = "";
            galeria.fotos.forEach((url, i) => {
                const boton = document.createElement("button");
                boton.type = "button";
                boton.className = "sub-img";
                boton.setAttribute("aria-label", `Ver foto ${i + 1}`);
                const img = document.createElement("img");
                img.src = url;
                img.alt = "";
                img.loading = "lazy";
                boton.appendChild(img);
                boton.addEventListener("click", () => verFoto(i));
                boton.addEventListener("mouseenter", () => verFoto(i)); // en PC, pasar el mouse ya la muestra
                miniaturas.appendChild(boton);
            });

            const varias = galeria.fotos.length > 1;
            flechaAnt.hidden = !varias;
            flechaSig.hidden = !varias;
            miniaturas.hidden = !varias;

            if (galeria.fotos.length) {
                verFoto(0);
            } else {
                mainImg.src = IT.IMG_NO_DISPONIBLE;
                contador.textContent = "";
            }
        }

        flechaAnt.addEventListener("click", (e) => { e.stopPropagation(); verFoto(galeria.indice - 1); });
        flechaSig.addEventListener("click", (e) => { e.stopPropagation(); verFoto(galeria.indice + 1); });

        /* ===========================================================
           MODAL GALERÍA DE FOTOS (pantalla completa)
           =========================================================== */
        const divOverlay = document.getElementById("divOverlay");
        const imgOverlay = document.getElementById("imgOverlay");
        const modalImg = document.getElementById("modalImg");
        const closeImgModal = document.getElementById("closeImgModal");
        const btnPrev = divOverlay.querySelector(".prev");
        const btnNext = divOverlay.querySelector(".next");
        let modalIndex = 0;

        const modalAbierto = () => divOverlay.style.display === "block";

        function abrirModal(index = 0) {
            if (!galeria.fotos.length) return;
            divOverlay.style.display = "block";
            modalIndex = index;
            modalImg.src = galeria.fotos[modalIndex];

            const mostrarFlechas = galeria.fotos.length > 1 ? "block" : "none";
            btnPrev.style.display = mostrarFlechas;
            btnNext.style.display = mostrarFlechas;
        }

        function cerrarModal() {
            divOverlay.style.display = "none";
            verFoto(modalIndex); // al cerrar, queda en grande la última que se miró
        }

        function cambiarImagenModal(dir) {
            modalImg.classList.add("fade");
            setTimeout(() => {
                const total = galeria.fotos.length;
                modalIndex = (modalIndex + dir + total) % total;
                modalImg.src = galeria.fotos[modalIndex];
                modalImg.classList.remove("fade");
            }, 150);
        }

        btnPrev.addEventListener("click", (e) => { e.stopPropagation(); cambiarImagenModal(-1); });
        btnNext.addEventListener("click", (e) => { e.stopPropagation(); cambiarImagenModal(1); });
        closeImgModal.addEventListener("click", cerrarModal);
        imgOverlay.addEventListener("click", (e) => {
            if (e.target === imgOverlay) cerrarModal();
        });

        // Swipe en el modal
        let modalStartX = 0;
        modalImg.addEventListener("touchstart", (e) => {
            modalStartX = e.touches[0].clientX;
        }, { passive: true });
        modalImg.addEventListener("touchend", (e) => {
            const diff = modalStartX - e.changedTouches[0].clientX;
            if (Math.abs(diff) > 50) cambiarImagenModal(diff > 0 ? 1 : -1);
        });

        // Teclado: ← → en la galería o el modal, ESC cierra el modal
        document.addEventListener("keydown", (e) => {
            if (modalAbierto()) {
                if (e.key === "ArrowRight") cambiarImagenModal(1);
                if (e.key === "ArrowLeft") cambiarImagenModal(-1);
                if (e.key === "Escape") cerrarModal();
            }
        });

        mainImg.addEventListener("click", () => abrirModal(galeria.indice));

        /* ===========================================================
           ZOOM DE LA IMAGEN PRINCIPAL (sigue el puntero / pinch)
           =========================================================== */
        let initialDistance = 0;
        let currentScale = 1;

        const getDistance = (t1, t2) => Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
        const resetZoom = () => {
            mainImg.style.transformOrigin = "center";
            mainImg.style.transform = "scale(1)";
        };

        // Desktop (mouse): solo sobre la imagen, no sobre las flechas
        img1.addEventListener("mousemove", (e) => {
            if (e.target !== mainImg) return resetZoom();
            const rect = img1.getBoundingClientRect();
            const x = ((e.clientX - rect.left) / rect.width) * 100;
            const y = ((e.clientY - rect.top) / rect.height) * 100;
            mainImg.style.transformOrigin = `${x}% ${y}%`;
            mainImg.style.transform = "scale(2)";
        });
        img1.addEventListener("mouseleave", resetZoom);

        // Mobile: pinch con 2 dedos = zoom · deslizar con 1 dedo = cambiar foto
        let swipeX = null;
        img1.addEventListener("touchstart", (e) => {
            if (e.touches.length === 2) {
                e.preventDefault();
                swipeX = null;
                initialDistance = getDistance(e.touches[0], e.touches[1]);
            } else if (e.touches.length === 1) {
                swipeX = e.touches[0].clientX;
            }
        }, { passive: false });

        img1.addEventListener("touchmove", (e) => {
            if (e.touches.length === 2) {
                e.preventDefault();
                const scaleChange = getDistance(e.touches[0], e.touches[1]) / initialDistance;
                currentScale = Math.min(Math.max(1, scaleChange), 3); // entre 1x y 3x

                const rect = img1.getBoundingClientRect();
                const midX = ((e.touches[0].clientX + e.touches[1].clientX) / 2 - rect.left) / rect.width * 100;
                const midY = ((e.touches[0].clientY + e.touches[1].clientY) / 2 - rect.top) / rect.height * 100;

                mainImg.style.transformOrigin = `${midX}% ${midY}%`;
                mainImg.style.transform = `scale(${currentScale})`;
            }
        }, { passive: false });

        img1.addEventListener("touchend", (e) => {
            if (e.touches.length < 2) resetZoom();
            if (swipeX !== null && e.changedTouches.length) {
                const diff = swipeX - e.changedTouches[0].clientX;
                if (Math.abs(diff) > 45) verFoto(galeria.indice + (diff > 0 ? 1 : -1));
                swipeX = null;
            }
        });

        /* ===========================================================
           CARGA DEL PRODUCTO SEGÚN EL ID DE LA URL
           =========================================================== */
        const params = new URLSearchParams(window.location.search);
        const productId = params.get("id");

        // Canonical y og:url dinámicos según el producto
        if (productId) {
            const urlProducto =
                `${window.location.origin}${window.location.pathname}?id=${encodeURIComponent(productId)}`;
            let canonical = document.querySelector('link[rel="canonical"]');
            if (!canonical) {
                canonical = document.createElement("link");
                canonical.rel = "canonical";
                document.head.appendChild(canonical);
            }
            canonical.href = urlProducto;
            const ogUrl = document.querySelector('meta[property="og:url"]');
            if (ogUrl) ogUrl.setAttribute("content", urlProducto);
        }

        let producto = null;
        let versionActual = null;

        try {
            const productos = await IT.cargarCatalogo();
            producto = productId ? productos.find((p) => p.id === productId) : null;

            if (!producto) {
                mostrarNoEncontrado();
                return;
            }

            const nombreCompleto = (version) => `${producto.nombre} ${version.nombre_version}`.trim();

            /* ----------- Actualiza la vista según la versión elegida ----------- */
            function mostrarVersion(version) {
                versionActual = version;

                // Textos
                document.querySelector(".breadcrumb-active").textContent = producto.nombre;
                const migaCategoria = document.getElementById("breadcrumb-categoria");
                migaCategoria.textContent = producto.categoria;
                migaCategoria.href = `productos.html?categoria=${encodeURIComponent(producto.categoria)}`;

                document.querySelector(".title-producto").textContent = nombreCompleto(version);
                // "MARCA · CATEGORÍA": cada parte lleva al catálogo ya filtrado
                // (la marca, dentro de su categoría, como el chip con marca)
                const cat = encodeURIComponent(producto.categoria);
                const enlace = (texto, href, titulo) => {
                    const a = document.createElement("a");
                    a.textContent = texto;
                    a.href = href;
                    a.title = titulo;
                    return a;
                };
                document.querySelector(".subtitle-producto").replaceChildren(
                    enlace(producto.marca, `productos.html?categoria=${cat}&marca=${encodeURIComponent(producto.marca)}`,
                        `Ver más productos ${producto.marca} en ${producto.categoria}`),
                    " · ",
                    enlace(producto.categoria, `productos.html?categoria=${cat}`,
                        `Ver todos los productos de ${producto.categoria}`)
                );
                document.title =
                    `${nombreCompleto(version)} · Import Tech BA | Celulares y Tecnología en Argentina`;
                window.tituloProducto = document.title;

                // Galería
                mainImg.alt = nombreCompleto(version);
                armarGaleria(version.imagenes);

                // Descripción (se recorta si es larga, con botón para expandir)
                const descContainer = document.querySelector(".descripcion");
                const descP = document.querySelector(".description-producto");
                const toggleBtn = document.querySelector(".toggle-descripcion");

                descP.textContent = version.descripcion || "";
                descContainer.classList.remove("expandida", "recortada");
                toggleBtn.setAttribute("aria-expanded", "false");
                toggleBtn.innerHTML = `Ver descripción completa <i class="fa-solid fa-chevron-down" aria-hidden="true"></i>`;

                requestAnimationFrame(() => {
                    const larga = descP.scrollHeight > descContainer.clientHeight + 20;
                    descContainer.classList.toggle("recortada", larga);
                    toggleBtn.hidden = !larga;
                });

                toggleBtn.onclick = () => {
                    const expandida = descContainer.classList.toggle("expandida");
                    toggleBtn.setAttribute("aria-expanded", String(expandida));
                    toggleBtn.innerHTML = expandida
                        ? `Ver menos <i class="fa-solid fa-chevron-up" aria-hidden="true"></i>`
                        : `Ver descripción completa <i class="fa-solid fa-chevron-down" aria-hidden="true"></i>`;
                    if (!expandida) {
                        document.querySelector(".descripcion-tarjeta").scrollIntoView({ behavior: "smooth", block: "start" });
                    }
                };

                // Etiquetas (stock)
                const tags = document.getElementById("tags-area");
                tags.innerHTML = "";
                const tagStock = document.createElement("span");
                tagStock.className = version.stock ? "tag tag-stock" : "tag tag-sin-stock";
                tagStock.innerHTML = version.stock
                    ? `<i class="fa-solid fa-circle-check" aria-hidden="true"></i> En stock`
                    : `<i class="fa-solid fa-clock" aria-hidden="true"></i> Sin stock · consultá disponibilidad`;
                tags.appendChild(tagStock);

                // Barra fija de celular
                document.getElementById("barra-compra-nombre").textContent = nombreCompleto(version);
                const barraStock = document.getElementById("barra-compra-stock");
                barraStock.textContent = version.stock ? "En stock" : "Sin stock";
                barraStock.classList.toggle("sin", !version.stock);

                // JSON-LD del producto
                actualizarJsonLd(producto, version);
            }

            /* ----------- Actualiza el JSON-LD para SEO ----------- */
            function actualizarJsonLd(product, version) {
                try {
                    const node = document.getElementById("product-jsonld");
                    if (!node) return;
                    const base = JSON.parse(node.textContent);
                    if (product.nombre && version.nombre_version) base.name = nombreCompleto(version);
                    if (version.descripcion) base.description = version.descripcion;
                    if (version.imagenes && version.imagenes.length) base.image = version.imagenes;
                    node.textContent = JSON.stringify(base, null, 2);
                } catch (e) {
                    console.warn("No se pudo actualizar JSON-LD del producto", e);
                }
            }

            /* ----------- Render de versiones ----------- */
            const versionesDiv = document.getElementById("versiones-list");
            versionesDiv.innerHTML = "";

            const versiones = [...producto.versiones].reverse(); // la más nueva primero
            versiones.forEach((version, index) => {
                const boton = document.createElement("button");
                boton.type = "button";
                boton.className = "version";
                boton.setAttribute("role", "listitem");
                boton.textContent = version.nombre_version;
                boton.title = nombreCompleto(version);
                if (!version.stock) boton.classList.add("sin-stock");
                if (index === 0) boton.classList.add("v-on"); // primera por defecto
                boton.setAttribute("aria-pressed", index === 0 ? "true" : "false");

                boton.addEventListener("click", () => {
                    versionesDiv.querySelectorAll(".version").forEach((v) => {
                        v.classList.remove("v-on");
                        v.setAttribute("aria-pressed", "false");
                    });
                    boton.classList.add("v-on");
                    boton.setAttribute("aria-pressed", "true");
                    mostrarVersion(version);
                });

                versionesDiv.appendChild(boton);
            });

            // Si hay una sola versión, el selector no aporta nada
            document.querySelector(".versiones").hidden = versiones.length <= 1;

            // Badge "Nuevo ingreso" sobre la foto
            document.getElementById("badge-nuevo").hidden = !IT.esNovedad(producto);

            if (versiones.length > 0) mostrarVersion(versiones[0]);

            /* ----------- Botones de compra / consulta ----------- */
            function abrirWhatsApp(tipo) {
                const nombre = `*${nombreCompleto(versionActual)}*`;
                const mensaje = tipo === "consulta"
                    ? `¡Hola! Quería consultar el precio y los colores disponibles de ${nombre}.`
                    : `¡Hola!\nQuisiera realizar una orden de compra.\n${nombre}.\nPor favor, necesito más detalles.`;

                if (typeof window.gtag === "function") {
                    window.gtag("event", tipo === "consulta" ? "consulta_producto" : "comprar_producto", {
                        item_name: nombreCompleto(versionActual),
                        item_category: producto.categoria
                    });
                }
                window.open(IT.urlWhatsApp(mensaje), "_blank", "noopener");
            }

            document.getElementById("btn-comprar").addEventListener("click", () => abrirWhatsApp("compra"));
            document.getElementById("barra-compra-btn").addEventListener("click", () => abrirWhatsApp("compra"));
            document.getElementById("btn-consultar").addEventListener("click", () => abrirWhatsApp("consulta"));

            iniciarBarraCompra();

            /* ----------- Productos relacionados ----------- */
            // Primero los de la misma categoría, después los de la misma marca
            const relacionados = productos
                .filter((p) =>
                    (p.marca === producto.marca || p.categoria === producto.categoria) &&
                    p.id !== producto.id &&
                    p.activo === true
                )
                .sort((a, b) =>
                    (b.categoria === producto.categoria) - (a.categoria === producto.categoria) ||
                    IT.comparadorNovedadFecha(a, b)
                )
                .slice(0, IT.cantidadDestacados());

            const contenedor = document.getElementById("contenedor-productos");
            contenedor.innerHTML = "";
            relacionados.forEach((prod) => contenedor.appendChild(crearCardRelacionada(prod)));
            document.querySelector("section.productos").hidden = relacionados.length === 0;

        } catch (error) {
            console.error("Error cargando productos:", error);
        }
    });

    /* ----------- Barra de compra fija (celular) -----------
       Aparece cuando el botón "Comprar" principal no está en pantalla. */
    function iniciarBarraCompra() {
        const barra = document.getElementById("barra-compra");
        const comprar = document.querySelector(".comprar");
        if (!barra || !comprar || !("IntersectionObserver" in window)) return;

        const obs = new IntersectionObserver(([entrada]) => {
            const visible = !entrada.isIntersecting;
            barra.classList.toggle("visible", visible);
            barra.setAttribute("aria-hidden", visible ? "false" : "true");
            document.getElementById("barra-compra-btn").tabIndex = visible ? 0 : -1;
            document.body.classList.toggle("con-barra-compra", visible);
        });
        obs.observe(comprar);
    }

    /* ----------- Producto inexistente ----------- */
    function mostrarNoEncontrado() {
        document.querySelector(".title-producto").textContent = "Producto no encontrado";
        document.querySelector(".subtitle-producto").textContent = "Puede que ya no esté disponible";
        document.querySelector(".breadcrumb-active").textContent = "No encontrado";
        document.querySelector(".description-producto").textContent =
            "No encontramos este producto. Podés ver todo el catálogo o escribirnos por WhatsApp y te ayudamos a encontrarlo.";
        document.querySelector(".versiones").hidden = true;
        document.getElementById("btn-comprar").hidden = true;
        document.querySelector(".info-comprar").hidden = true;
        const consultar = document.getElementById("btn-consultar");
        consultar.innerHTML = `<i class="fa-brands fa-whatsapp" aria-hidden="true"></i> Escribinos por WhatsApp`;
        consultar.addEventListener("click", () =>
            window.open(IT.urlWhatsApp("¡Hola! Estoy buscando un producto y no lo encontré en la web."), "_blank", "noopener")
        );
        document.getElementById("miniaturas").hidden = true;
        document.getElementById("img-main").src = IT.IMG_NO_DISPONIBLE;
        document.querySelector("section.productos").hidden = true;
    }

    /* ----------- Helpers de tarjetas relacionadas ----------- */
    function crearBadge(clase, texto) {
        const badge = document.createElement("div");
        badge.classList.add(clase);
        badge.textContent = texto;
        return badge;
    }

    function crearCardRelacionada(prod) {
        const imagenes = prod.versiones[prod.versiones.length - 1].imagenes;

        const card = document.createElement("a");
        card.className = "producto-card";
        card.href = `./detalles.html?id=${encodeURIComponent(prod.id)}`;
        card.setAttribute("role", "listitem");
        card.innerHTML = `
            <img class="img-card" src="${IT.primeraImagen(imagenes)}" data-respaldo="${IT.respaldoImagenes(imagenes)}" alt="${prod.nombre}" loading="lazy">
            <div class="producto-info">
                <h3 class="title-card">${prod.nombre}</h3>
                <p class="subtitle-card">${prod.marca} · ${prod.categoria}</p>
                <span class="btn-card">Ver más</span>
            </div>
        `;

        if (prod.versiones.length > 1) card.appendChild(crearBadge("producto-versiones", "Varias versiones"));
        if (IT.esNovedad(prod)) card.appendChild(crearBadge("producto-nuevo", "Nuevo ingreso"));

        return card;
    }
})();
