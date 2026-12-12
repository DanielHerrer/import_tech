/* =====================================================================
   index.js — Productos destacados en la home
   Requiere config.js cargado antes (usa el objeto IT).
   ===================================================================== */

(() => {
    "use strict";

    function crearBadge(clase, texto) {
        const badge = document.createElement("div");
        badge.classList.add(clase);
        badge.textContent = texto;
        return badge;
    }

    function crearCardDestacada(prod) {
        const imagenes = prod.versiones[prod.versiones.length - 1].imagenes;

        const card = document.createElement("div");
        card.classList.add("producto-card");
        card.innerHTML = `
            <div class="producto-img">
                <img class="img-card" src="${IT.primeraImagen(imagenes)}" data-respaldo="${IT.respaldoImagenes(imagenes)}" alt="${prod.nombre}">
            </div>
            <div class="producto-info">
                <h3 class="title-card">${prod.nombre}</h3>
                <p class="subtitle-card">${prod.marca} · ${prod.categoria}</p>
                <span class="btn-card">Ver más <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></span>
            </div>
        `;

        if (prod.versiones.length > 1) {
            card.appendChild(crearBadge("producto-versiones", "Varias versiones"));
        }
        if (IT.esNovedad(prod)) {
            card.appendChild(crearBadge("producto-nuevo", "Nuevo ingreso"));
        }

        card.addEventListener("click", () => {
            window.location.href = `./html/detalles.html?id=${prod.id}`;
        });

        return card;
    }

    // Analytics: clic en "Ver todos los productos" (debajo de los destacados).
    // gtag manda el evento con sendBeacon, así no se pierde al cambiar de página.
    document.addEventListener("click", (e) => {
        if (!e.target.closest(".productos-ver .btn-productos")) return;
        if (typeof window.gtag === "function") {
            window.gtag("event", "ver_todos_productos", { ubicacion: "inicio_destacados" });
        }
    });

    document.addEventListener("DOMContentLoaded", async () => {
        const contenedor = document.querySelector(".productos-grid");
        if (!contenedor) return;

        try {
            const productos = await IT.cargarCatalogo();
            const destacados = IT.ordenarCatalogo(productos).slice(0, IT.cantidadDestacados());

            contenedor.innerHTML = "";
            const fragment = document.createDocumentFragment();
            destacados.forEach((prod) => fragment.appendChild(crearCardDestacada(prod)));
            contenedor.appendChild(fragment);
        } catch (error) {
            console.error("Error cargando productos destacados:", error);
        }
    });
})();
