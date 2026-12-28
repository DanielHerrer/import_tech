/* =====================================================================
   global.js — Lógica compartida por todas las páginas
   (canvas de partículas, animaciones, botón "arriba", modal diario, etc.)

   Requiere config.js cargado antes (usa el objeto IT).
   Cada bloque verifica que sus elementos existan, así una página que no
   tenga (por ejemplo) el canvas o el botón flotante no rompe el resto.
   ===================================================================== */

(() => {
    "use strict";

    /* ------- Recargar página => volver arriba ------- */
    window.addEventListener("beforeunload", () => window.scrollTo(0, 0));

    /* ------- Número de WhatsApp (sale de IT.WHATSAPP en config.js) ------- */
    // Corrige cualquier link wa.me de la página (botón flotante, contacto,
    // datos para Google) y los textos marcados con data-wpp-numero.
    const WPP_URL = /wa\.me\/\d+/g;
    document.querySelectorAll('a[href*="wa.me/"]').forEach((a) => {
        a.href = a.href.replace(WPP_URL, `wa.me/${IT.WHATSAPP}`);
    });
    document.querySelectorAll('script[type="application/ld+json"]').forEach((el) => {
        el.textContent = el.textContent.replace(WPP_URL, `wa.me/${IT.WHATSAPP}`);
    });
    document.querySelectorAll("[data-wpp-numero]").forEach((el) => {
        el.textContent = IT.telefonoVisible();
    });

    /* ------- Imágenes de producto rotas => siguiente foto o ícono ------- */
    // Si la imagen tiene fotos de respaldo (data-respaldo), prueba la
    // siguiente; si no quedan, muestra el ícono "sin imagen".
    // El evento "error" de <img> no burbujea, por eso se escucha en fase de
    // captura: así cubre también las imágenes que se crean después con JS.
    const SELECTOR_IMG_PRODUCTO = ".img-card, .img-1 img, .sub-img img, #modalImg";
    document.addEventListener("error", (e) => {
        const img = e.target;
        if (!(img instanceof HTMLImageElement)) return;
        if (!img.matches(SELECTOR_IMG_PRODUCTO)) return;
        if (!img.getAttribute("src")) return; // aún sin cargar (src="")
        if (img.src === IT.IMG_NO_DISPONIBLE) return; // evita bucles

        const [siguiente, ...resto] = (img.dataset.respaldo || "").split(" ").filter(Boolean);
        if (siguiente) {
            img.dataset.respaldo = resto.join(" ");
            img.src = decodeURIComponent(siguiente);
        } else {
            img.src = IT.IMG_NO_DISPONIBLE;
        }
    }, true);

    /* ------- Botón flotante de WhatsApp ------- */
    const botonWpp = document.querySelector(".social-buttons .whatsapp");
    if (botonWpp) {
        // Al tocarlo arma un mensaje según la página: en detalles menciona
        // el producto que se está mirando. Y si Analytics está activo,
        // registra el clic para saber cuántas consultas salen de la web.
        botonWpp.addEventListener("click", () => {
            const titulo = document.getElementById("producto-title")?.textContent.trim();
            const texto = titulo && !/cargando/i.test(titulo)
                ? `¡Hola! Estoy viendo el ${titulo} en la web y quería hacer una consulta.`
                : "¡Hola! Vengo de la web de Import Tech BA y quería hacer una consulta.";
            botonWpp.href = IT.urlWhatsApp(texto);
            if (window.gtag) window.gtag("event", "click_whatsapp", { pagina: location.pathname });
        });

        // Saludo: la etiqueta "¿Consultas? Escribinos" se muestra sola unos
        // segundos, una vez por visita, si no está el aviso de cookies abierto.
        let yaSaludo = false;
        try { yaSaludo = sessionStorage.getItem("wppSaludo") === "1"; } catch { /* modo privado */ }
        if (!yaSaludo) {
            setTimeout(() => {
                if (document.querySelector(".cookies-aviso.visible")) return;
                botonWpp.classList.add("saludo");
                try { sessionStorage.setItem("wppSaludo", "1"); } catch { /* modo privado */ }
                setTimeout(() => botonWpp.classList.remove("saludo"), 5000);
            }, 4000);
        }
    }

    /* ------- Rueda de carga en las imágenes de producto ------- */
    // Mientras la imagen carga, el CSS la oculta y muestra una rueda giratoria
    // (ver "RUEDA DE CARGA" en global.css). Cuando termina de cargar al 100%
    // se le pone la clase .img-cargada y aparece con un fundido.
    // Si cambia el src (foto de respaldo, otra versión, miniatura) vuelve a
    // mostrarse la rueda hasta que cargue la nueva.
    const SELECTOR_IMG_CARGA = ".img-card, .img-1 img, .sub-img img";

    const revisarCarga = (img) => {
        const cargada = img.complete && img.naturalWidth > 0;
        img.classList.toggle("img-cargada", cargada);
    };

    document.addEventListener("load", (e) => {
        const img = e.target;
        if (img instanceof HTMLImageElement && img.matches(SELECTOR_IMG_CARGA)) {
            img.classList.add("img-cargada");
        }
    }, true);

    new MutationObserver((cambios) => {
        cambios.forEach((c) => {
            if (c.type === "attributes") {
                if (c.target.matches(SELECTOR_IMG_CARGA)) revisarCarga(c.target);
                return;
            }
            c.addedNodes.forEach((nodo) => {
                if (!(nodo instanceof Element)) return;
                if (nodo.matches(SELECTOR_IMG_CARGA)) revisarCarga(nodo);
                nodo.querySelectorAll(SELECTOR_IMG_CARGA).forEach(revisarCarga);
            });
        });
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["src"] });

    // Las que ya estaban en la página al cargar este script
    document.querySelectorAll(SELECTOR_IMG_CARGA).forEach(revisarCarga);

    /* ------- Menú hamburguesa (celulares) ------- */
    const menuBtn = document.getElementById("menuBtn");
    const navLinks = document.getElementById("navLinks");
    if (menuBtn && navLinks) {
        const alternarMenu = (abrir) => {
            navLinks.classList.toggle("abierto", abrir);
            menuBtn.setAttribute("aria-expanded", String(abrir));
            menuBtn.setAttribute("aria-label", abrir ? "Cerrar menú" : "Abrir menú");
        };
        const estaAbierto = () => navLinks.classList.contains("abierto");

        menuBtn.addEventListener("click", () => alternarMenu(!estaAbierto()));

        // Se cierra al tocar un link, tocar afuera o apretar Escape.
        navLinks.addEventListener("click", (e) => {
            if (e.target.closest("a")) alternarMenu(false);
        });
        document.addEventListener("click", (e) => {
            if (estaAbierto() && !e.target.closest(".navbar")) alternarMenu(false);
        });
        document.addEventListener("keydown", (e) => {
            if (e.key === "Escape" && estaAbierto()) {
                alternarMenu(false);
                menuBtn.focus();
            }
        });
    }

    /* ===================================================================
       ANIMACIÓN DE PARTÍCULAS (CANVAS)
       =================================================================== */
    const canvas = document.getElementById("canvas1");
    if (canvas) {
        const ctx = canvas.getContext("2d");
        let particlesArray = [];

        const PARTICLES_MULTIPLIER = 1.5;
        const PARTICLE_COLOR = "#ffffff";

        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;

        class Particle {
            constructor(x, y, directionX, directionY, size) {
                this.x = x;
                this.y = y;
                this.directionX = directionX;
                this.directionY = directionY;
                this.size = size;
            }

            draw() {
                ctx.beginPath();
                ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2, false);
                ctx.fillStyle = PARTICLE_COLOR;
                ctx.fill();
            }

            update() {
                if (this.x > canvas.width || this.x < 0) this.directionX = -this.directionX;
                if (this.y > canvas.height || this.y < 0) this.directionY = -this.directionY;

                this.x += this.directionX * 0.25;
                this.y += this.directionY * 0.25;
                this.draw();
            }
        }

        function init() {
            particlesArray = [];
            const numberOfParticles = (canvas.height * canvas.width) / 9000;

            for (let i = 0; i < numberOfParticles * PARTICLES_MULTIPLIER; i++) {
                const size = Math.random() * 5 + 1;
                const x = Math.random() * (innerWidth - size * 4) + size * 2;
                const y = Math.random() * (innerHeight - size * 4) + size * 2;
                const directionX = Math.random() * 5 - 2.5;
                const directionY = Math.random() * 5 - 2.5;
                particlesArray.push(new Particle(x, y, directionX, directionY, size));
            }
        }

        function connect() {
            for (let a = 0; a < particlesArray.length; a++) {
                for (let b = a; b < particlesArray.length; b++) {
                    const dx = particlesArray[a].x - particlesArray[b].x;
                    const dy = particlesArray[a].y - particlesArray[b].y;
                    const distance = dx * dx + dy * dy;

                    if (distance < (canvas.width / 7) * (canvas.height / 7)) {
                        const opacityValue = 1 - distance / 20000;
                        ctx.strokeStyle = `rgba(255,255,255,${opacityValue})`;
                        ctx.lineWidth = 1;
                        ctx.beginPath();
                        ctx.moveTo(particlesArray[a].x, particlesArray[a].y);
                        ctx.lineTo(particlesArray[b].x, particlesArray[b].y);
                        ctx.stroke();
                    }
                }
            }
        }

        function animate() {
            requestAnimationFrame(animate);
            ctx.clearRect(0, 0, innerWidth, innerHeight);
            particlesArray.forEach((p) => p.update());
            connect();
        }

        window.addEventListener("resize", () => {
            canvas.width = window.innerWidth;
            canvas.height = window.innerHeight;
            init();
        });

        init();
        animate();
    }

    /* ===================================================================
       ANIMACIONES (Intersection Observer)
       =================================================================== */
    const elementosAnimados = document.querySelectorAll(
        ".animado-up, .animado-down, .animado-left, .animado-right"
    );

    if (elementosAnimados.length > 0) {
        const observer = new IntersectionObserver(
            (observados) => {
                observados.forEach((o) => {
                    if (o.isIntersecting) {
                        o.target.style["animation-play-state"] = "running";
                    }
                });
            },
            { threshold: 0.25 }
        );
        elementosAnimados.forEach((el) => observer.observe(el));
    }

    /* ===================================================================
       TÍTULO PARPADEANTE cuando la pestaña está inactiva
       =================================================================== */
    const MENSAJES_TITULO = ["¡Volvé!", "No te lo pierdas.."];
    let intervalId;
    let originalTitle = document.title;
    let mensajeIndex = 0;

    document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
            originalTitle = document.title; // guardar el título real antes de reemplazarlo
            intervalId = setInterval(() => {
                document.title = MENSAJES_TITULO[mensajeIndex];
                mensajeIndex = (mensajeIndex + 1) % MENSAJES_TITULO.length;
            }, 500);
        } else {
            clearInterval(intervalId);
            document.title = window.tituloProducto || originalTitle;
        }
    });

    /* ===================================================================
       BOTÓN "ARRIBA"
       =================================================================== */
    const scrollTopBtn = document.getElementById("scrollTopBtn");
    if (scrollTopBtn) {
        window.addEventListener("scroll", () => {
            scrollTopBtn.style.display = window.scrollY > 500 ? "flex" : "none";
        });
        scrollTopBtn.addEventListener("click", () => {
            window.scrollTo({ top: 0, behavior: "smooth" });
        });
    }

    /* ===================================================================
       FOOTER: link de atención al cliente + año automático
       =================================================================== */
    document.addEventListener("DOMContentLoaded", () => {
        const wppLink = document.querySelector(".link-atencion");
        if (wppLink) {
            wppLink.href = IT.urlWhatsApp("Hola, quiero hacer un reclamo sobre mi compra.");
        }

        const anio = document.querySelector(".footer-anio");
        if (anio) anio.textContent = new Date().getFullYear();
    });

    /* ===================================================================
       AVISO DE COOKIES + Google Analytics
       - Analytics solo se carga si el visitante toca "Aceptar".
       - Mientras no decida, el modal diario espera (primero el aviso,
         después las novedades), así nunca se tapan entre sí.
       - Los links/botones con data-abrir-cookies vuelven a mostrar el aviso.
       =================================================================== */
    const CLAVE_COOKIES = "cookiesConsentimiento";

    const leerConsentimiento = () => {
        try { return localStorage.getItem(CLAVE_COOKIES); } catch { return null; }
    };
    const guardarConsentimiento = (valor) => {
        try { localStorage.setItem(CLAVE_COOKIES, valor); } catch { /* modo privado */ }
    };

    const alDecidir = [];
    const cuandoDecida = (fn) => (leerConsentimiento() ? fn() : alDecidir.push(fn));

    function cargarAnalitica() {
        if (!IT.GA_ID) return;
        window[`ga-disable-${IT.GA_ID}`] = false;
        if (window.gtag) return;
        window.dataLayer = window.dataLayer || [];
        window.gtag = function () { window.dataLayer.push(arguments); };
        window.gtag("js", new Date());
        window.gtag("config", IT.GA_ID);
        const s = document.createElement("script");
        s.async = true;
        s.src = `https://www.googletagmanager.com/gtag/js?id=${IT.GA_ID}`;
        document.head.appendChild(s);
    }

    function apagarAnalitica() {
        if (!IT.GA_ID) return;
        window[`ga-disable-${IT.GA_ID}`] = true;
        // Borra las cookies _ga que hayan quedado de una aceptación anterior
        const host = location.hostname;
        const dominios = ["", `; domain=${host}`, `; domain=.${host.replace(/^www\./, "")}`];
        document.cookie.split(";")
            .map((c) => c.split("=")[0].trim())
            .filter((n) => n === "_ga" || n.startsWith("_ga_"))
            .forEach((n) => dominios.forEach((d) => {
                document.cookie = `${n}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${d}`;
            }));
    }

    // Ruta a la política de privacidad desde la página actual
    const rutaPrivacidad = location.pathname.includes("/html/") ? "privacidad.html" : "html/privacidad.html";

    let avisoCookies = null;

    function crearAviso() {
        avisoCookies = document.createElement("div");
        avisoCookies.className = "cookies-aviso";
        avisoCookies.setAttribute("role", "region");
        avisoCookies.setAttribute("aria-label", "Aviso de cookies");
        avisoCookies.innerHTML = `
            <span class="cookies-icono" aria-hidden="true"><i class="fa-solid fa-cookie-bite"></i></span>
            <p class="cookies-texto">
                Usamos cookies de <b>Google Analytics</b> para saber cuántas personas nos visitan y mejorar la tienda.
                Solo se activan si aceptás. <a href="${rutaPrivacidad}#cookies">Más información</a>
            </p>
            <div class="cookies-botones">
                <button type="button" class="cookies-btn cookies-rechazar">Rechazar</button>
                <button type="button" class="cookies-btn cookies-aceptar">Aceptar</button>
            </div>`;
        document.body.appendChild(avisoCookies);

        avisoCookies.querySelector(".cookies-aceptar").addEventListener("click", () => decidir("aceptado"));
        avisoCookies.querySelector(".cookies-rechazar").addEventListener("click", () => decidir("rechazado"));
    }

    function mostrarAviso() {
        if (!avisoCookies) crearAviso();
        avisoCookies.hidden = false;
        void avisoCookies.offsetWidth; // fuerza el reflow para que se vea la animación de entrada
        avisoCookies.classList.add("visible");
    }

    function ocultarAviso() {
        if (!avisoCookies) return;
        avisoCookies.classList.remove("visible");
        setTimeout(() => { avisoCookies.hidden = true; }, 300);
    }

    function decidir(valor) {
        guardarConsentimiento(valor);
        if (valor === "aceptado") cargarAnalitica();
        else apagarAnalitica();
        ocultarAviso();
        alDecidir.splice(0).forEach((fn) => fn());
    }

    if (leerConsentimiento() === "aceptado") cargarAnalitica();
    else if (!leerConsentimiento()) setTimeout(mostrarAviso, 600);

    document.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-abrir-cookies]");
        if (!btn) return;
        e.preventDefault();
        mostrarAviso();
    });

    /* ===================================================================
       MODAL diario (Novedades / avisos)
       =================================================================== */
    // Para cambiar el aviso alcanza con tocar estos datos.
    const NOVEDADES = {
        titulo: "Novedades",
        texto: "¡Ofertas todos los días!",
        // Aviso anterior: "Estamos teniendo inconvenientes con Instagram" · "Gracias por su comprensión"
        imgHorizontal: "/img/banner_4_year.jpeg",        // o "/img/banner_error_ig.jpeg"
        imgVertical: "/img/banner_4_vertical_year.jpeg", // o "/img/banner_error_ig_vertical.png"
        alt: "Promos y ofertas de fin de año en Import Tech BA. ¡Felices fiestas y próspero año nuevo!",
        mensajeWpp: "¡Hola! Vi las promos en la web y quería consultar qué productos tienen en promoción."
    };

    const overlay = document.getElementById("overlay");
    const modal = overlay && overlay.querySelector(".modal");

    if (overlay && modal) {
        const yaSeMostroHoy = () => {
            try { return localStorage.getItem("popupFecha") === new Date().toDateString(); } catch { return false; }
        };

        const enProductos = /\/productos\.html$/.test(location.pathname);
        let focoAnterior = null;

        const armarModal = (rutaImg) => {
            modal.removeAttribute("aria-label");
            modal.setAttribute("aria-labelledby", "modal-title");
            modal.innerHTML = `
                <div class="modal-encabezado">
                    <p id="modal-title" class="modal-titulo"><b>${NOVEDADES.titulo}</b><span>${NOVEDADES.texto}</span></p>
                    <button type="button" class="modal-cerrar" aria-label="Cerrar">
                        <i class="fa-solid fa-xmark" aria-hidden="true"></i>
                    </button>
                </div>
                <img class="modal-flyer" src="${rutaImg}" alt="${NOVEDADES.alt}">
                <div class="modal-acciones">
                    <a class="modal-btn modal-wpp" href="${IT.urlWhatsApp(NOVEDADES.mensajeWpp)}" target="_blank" rel="noopener noreferrer">
                        <i class="fa-brands fa-whatsapp" aria-hidden="true"></i>Consultar
                    </a>
                    <a class="modal-btn modal-catalogo" href="/html/productos.html">Ver catálogo</a>
                </div>
            `;

            modal.querySelector(".modal-cerrar").addEventListener("click", cerrarModal);
            modal.querySelector(".modal-wpp").addEventListener("click", () => {
                if (window.gtag) window.gtag("event", "click_whatsapp", { pagina: location.pathname, ubicacion: "modal_novedades" });
                cerrarModal();
            });
            modal.querySelector(".modal-catalogo").addEventListener("click", (e) => {
                if (enProductos) e.preventDefault(); // ya está en el catálogo
                cerrarModal();
            });
        };

        const alTeclear = (e) => {
            if (e.key === "Escape") cerrarModal();
            if (e.key !== "Tab") return;
            // El foco del teclado no se escapa del modal
            const focos = [...modal.querySelectorAll("button, a[href]")];
            const primero = focos[0];
            const ultimo = focos[focos.length - 1];
            if (!modal.contains(document.activeElement)) { e.preventDefault(); primero.focus(); }
            else if (e.shiftKey && document.activeElement === primero) { e.preventDefault(); ultimo.focus(); }
            else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primero.focus(); }
        };

        const mostrarModal = () => {
            focoAnterior = document.activeElement;
            overlay.hidden = false;
            overlay.removeAttribute("aria-hidden");
            // Frena el scroll del fondo (y compensa el ancho de la barra para que no salte)
            const barra = window.innerWidth - document.documentElement.clientWidth;
            document.body.style.paddingRight = barra > 0 ? `${barra}px` : "";
            document.documentElement.style.overflow = "hidden";
            void overlay.offsetWidth; // fuerza el reflow para que se vea la animación de entrada
            overlay.classList.add("visible");
            document.addEventListener("keydown", alTeclear);
            modal.querySelector(".modal-cerrar").focus({ preventScroll: true });
            try { localStorage.setItem("popupFecha", new Date().toDateString()); } catch { /* modo privado */ }
        };

        function cerrarModal() {
            if (!overlay.classList.contains("visible")) return;
            overlay.classList.remove("visible");
            overlay.setAttribute("aria-hidden", "true");
            document.removeEventListener("keydown", alTeclear);
            document.documentElement.style.overflow = "";
            document.body.style.paddingRight = "";
            if (focoAnterior && focoAnterior.focus) focoAnterior.focus({ preventScroll: true });
        }

        // Tocar afuera del cuadro también lo cierra
        overlay.addEventListener("click", (e) => {
            if (e.target === overlay) cerrarModal();
        });

        // El modal espera a que el visitante responda el aviso de cookies
        if (!yaSeMostroHoy()) cuandoDecida(() => {
            // Pantalla más alta que ancha (celular): flyer vertical. Si no, horizontal.
            const rutaImg = window.innerHeight > window.innerWidth
                ? NOVEDADES.imgVertical
                : NOVEDADES.imgHorizontal;

            // Se precarga la imagen en segundo plano y recién cuando está
            // completamente cargada se muestra el modal (evita el cuadro vacío).
            // Si falla la carga, no se muestra y se reintenta en la próxima visita.
            const precarga = new Image();
            precarga.onload = () => {
                armarModal(rutaImg);
                mostrarModal();
            };
            precarga.src = rutaImg;
        });
    }
})();
