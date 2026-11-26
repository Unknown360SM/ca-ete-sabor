// =========================================================================
// 1. CONFIGURACIÓN DE CONEXIÓN A SUPABASE
// =========================================================================
const SUPABASE_URL = "https://cztptdfkyaysmphetqvl.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_KpOUTmPhU9AyGCg0iyGhCw_T9KH7QPt";

const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Estado actual de sesión, filtros y búsqueda
let usuarioActual = JSON.parse(localStorage.getItem("canete_sabor_usuario")) || null;
let categoriaActual = "todas";
let busquedaActual = "";
let appInicializada = false;

// =========================================================================
// 2. INICIALIZACIÓN DE LA APLICACIÓN
// =========================================================================
document.addEventListener("DOMContentLoaded", async () => {
    configurarEventosAuth();
    await verificarEstadoAcceso();
});

async function verificarEstadoAcceso() {
    const loginScreen = document.getElementById("login-screen");
    const appWrapper = document.getElementById("app-wrapper");

    if (!usuarioActual) {
        // Mostrar SOLO el Login inicial
        loginScreen.style.display = "flex";
        appWrapper.style.display = "none";
        return;
    }

    // Ocultar Login y mostrar el sistema según el rol
    loginScreen.style.display = "none";
    appWrapper.style.display = "block";
    aplicarPermisosUI();

    if (!appInicializada) {
        await cargarDashboard();
        await cargarFiltrosCategorias();
        await renderizarPlatos();
        await cargarFiltroDistritos();
        await renderizarRestaurantes("todos");
        await cargarSelectRestaurantes();
        await renderizarValoraciones();
        configurarEventosApp();
        appInicializada = true;
    } else {
        await renderizarPlatos();
    }
}

// =========================================================================
// 3. GESTIÓN DE SESIÓN Y CONTROL DE PERMISOS POR ROL
// =========================================================================
function aplicarPermisosUI() {
    const authControls = document.getElementById("auth-controls");
    const btnNuevoPlato = document.getElementById("btn-nuevo-plato");
    const subtituloPlatos = document.getElementById("subtitulo-platos");
    const formValoracion = document.getElementById("form-valoracion");
    const avisoResena = document.getElementById("aviso-login-resena");

    const nombreRol = usuarioActual.rol === "restaurante" ? "Restaurante"
                    : usuarioActual.rol === "admin" ? "Admin"
                    : "Usuario";

    const etiquetaUsuario = usuarioActual.restaurante?.nombre
        ? usuarioActual.restaurante.nombre
        : usuarioActual.nombre_completo;

    authControls.innerHTML = `
        <div class="user-session-badge">
            <span class="role-pill ${usuarioActual.rol}">${nombreRol}</span>
            <span>${etiquetaUsuario}</span>
        </div>
        <button class="btn-crud delete" id="btn-cerrar-sesion" style="flex:none; padding: 0.4rem 0.75rem;">Cerrar Sesión</button>
    `;
    document.getElementById("btn-cerrar-sesion").addEventListener("click", cerrarSesion);

    // Permisos en Carta Gastronómica (Solo 'restaurante' o 'admin')
    if (usuarioActual.rol === "restaurante" || usuarioActual.rol === "admin") {
        btnNuevoPlato.style.display = "inline-block";
        subtituloPlatos.textContent = usuarioActual.rol === "restaurante"
            ? `Administra los platillos publicados por ${usuarioActual.restaurante?.nombre || "tu restaurante"}.`
            : "Modo Administrador: tienes control total sobre la carta gastronómica.";
    } else {
        btnNuevoPlato.style.display = "none";
        subtituloPlatos.textContent = "Explora los platos típicos registrados por los restaurantes de Cañete.";
    }

    // Permisos en Valoraciones (Solo 'turista' / usuario común)
    if (usuarioActual.rol === "turista") {
        avisoResena.style.display = "none";
        formValoracion.style.display = "block";
        document.getElementById("turista-nombres").value = `${usuarioActual.nombre_completo} (@${usuarioActual.username})`;
    } else {
        formValoracion.style.display = "none";
        avisoResena.innerHTML = `ℹ️ Has ingresado con rol <strong>${nombreRol}</strong>. Solo los usuarios comunes (visitantes) pueden publicar opiniones.`;
        avisoResena.style.display = "block";
    }
}

async function cerrarSesion() {
    usuarioActual = null;
    localStorage.removeItem("canete_sabor_usuario");
    document.getElementById("form-login").reset();
    await verificarEstadoAcceso();
}

function autocompletarDemo(username, password) {
    document.getElementById("login-username").value = username;
    document.getElementById("login-password").value = password;
}

// =========================================================================
// 4. EVENTOS DEL LOGIN Y REGISTRO INICIAL
// =========================================================================
function configurarEventosAuth() {
    document.getElementById("ir-a-registro").addEventListener("click", (e) => {
        e.preventDefault();
        document.getElementById("form-login").style.display = "none";
        document.getElementById("form-registro").style.display = "block";
    });

    document.getElementById("ir-a-login").addEventListener("click", (e) => {
        e.preventDefault();
        document.getElementById("form-registro").style.display = "none";
        document.getElementById("form-login").style.display = "block";
    });

    // LOGIN contra public.usuario
    document.getElementById("form-login").addEventListener("submit", async (e) => {
        e.preventDefault();
        const btn = document.getElementById("btn-submit-login");
        btn.disabled = true;
        btn.textContent = "Verificando...";

        const username = document.getElementById("login-username").value.trim().toLowerCase();
        const password = document.getElementById("login-password").value;

        try {
            const { data: usuario, error } = await supabaseClient
                .from("usuario")
                .select(`
                    id_usuario,
                    nombre_completo,
                    username,
                    correo,
                    rol,
                    id_restaurante,
                    restaurante ( nombre )
                `)
                .eq("username", username)
                .eq("password", password)
                .maybeSingle();

            if (error) throw error;

            if (!usuario) {
                alert("Usuario o contraseña incorrectos.");
                return;
            }

            usuarioActual = usuario;
            localStorage.setItem("canete_sabor_usuario", JSON.stringify(usuarioActual));
            await verificarEstadoAcceso();
        } catch (err) {
            console.error("Error en login:", err);
            alert("Error al conectar con Supabase. Verifica que ejecutaste el SQL de actualización.");
        } finally {
            btn.disabled = false;
            btn.textContent = "Ingresar al Sistema";
        }
    });

    // REGISTRO rápido de Usuario Común (Turista)
    document.getElementById("form-registro").addEventListener("submit", async (e) => {
        e.preventDefault();
        const btn = document.getElementById("btn-submit-registro");
        btn.disabled = true;
        btn.textContent = "Creando cuenta...";

        const nombre_completo = document.getElementById("reg-nombre").value.trim();
        const username = document.getElementById("reg-username").value.trim().toLowerCase();
        const correo = document.getElementById("reg-correo").value.trim().toLowerCase();
        const password = document.getElementById("reg-password").value;

        try {
            const { data: nuevoUsuario, error: errUser } = await supabaseClient
                .from("usuario")
                .insert({
                    nombre_completo,
                    username,
                    correo,
                    password,
                    rol: "turista",
                    id_restaurante: null
                })
                .select("id_usuario, nombre_completo, username, correo, rol, id_restaurante")
                .single();

            if (errUser) throw errUser;

            await supabaseClient
                .from("turista")
                .upsert(
                    { id_usuario: nuevoUsuario.id_usuario, nombres: nombre_completo, correo },
                    { onConflict: "correo" }
                );

            usuarioActual = nuevoUsuario;
            localStorage.setItem("canete_sabor_usuario", JSON.stringify(usuarioActual));
            e.target.reset();
            await verificarEstadoAcceso();
        } catch (err) {
            console.error("Error en registro:", err);
            alert("Ese nombre de usuario o correo ya está en uso.");
        } finally {
            btn.disabled = false;
            btn.textContent = "Registrarme e Ingresar";
        }
    });
}

// =========================================================================
// 5. DASHBOARD (INDICADORES CALCULADOS DESDE SUPABASE)
// =========================================================================
async function cargarDashboard() {
    const [resPlatos, resRest, resVal] = await Promise.all([
        supabaseClient.from("plato").select("precio_referencial"),
        supabaseClient.from("restaurante").select("id_restaurante"),
        supabaseClient.from("valoracion").select("puntuacion")
    ]);

    const platos = resPlatos.data || [];
    const restaurantes = resRest.data || [];
    const valoraciones = resVal.data || [];

    document.getElementById("kpi-platos").textContent = platos.length;
    const precioProm = platos.length > 0
        ? platos.reduce((acc, p) => acc + Number(p.precio_referencial || 0), 0) / platos.length
        : 0;
    document.getElementById("kpi-precio-promedio").textContent = `S/ ${precioProm.toFixed(2)}`;

    document.getElementById("kpi-restaurantes").textContent = restaurantes.length;

    const promEstrellas = valoraciones.length > 0
        ? (valoraciones.reduce((acc, v) => acc + Number(v.puntuacion || 0), 0) / valoraciones.length).toFixed(1)
        : "0.0";
    document.getElementById("kpi-promedio").textContent = `${promEstrellas} ⭐`;
    document.getElementById("kpi-total-resenas").textContent = `${valoraciones.length} reseñas registradas`;
}

// =========================================================================
// 6. CATEGORÍAS Y CRUD DE PLATOS (FILTRADO POR DUEÑO / ROL)
// =========================================================================
async function cargarFiltrosCategorias() {
    const { data: categorias, error } = await supabaseClient
        .from("categoria_plato")
        .select("*")
        .order("id_categoria");

    if (error) return console.error("Error cargando categorías:", error);

    const contenedor = document.getElementById("filtros-categoria");
    const selectCrud = document.getElementById("crud-plato-categoria");
    selectCrud.innerHTML = "";

    categorias.forEach(cat => {
        const btn = document.createElement("button");
        btn.className = "filter-btn";
        btn.textContent = cat.nombre;
        btn.dataset.categoria = cat.id_categoria;
        contenedor.appendChild(btn);

        const option = document.createElement("option");
        option.value = cat.id_categoria;
        option.textContent = cat.nombre;
        selectCrud.appendChild(option);
    });
}

async function renderizarPlatos() {
    const grid = document.getElementById("grid-platos");
    grid.innerHTML = "<p>Cargando platos...</p>";

    let query = supabaseClient
        .from("plato")
        .select(`
            id_plato,
            id_restaurante,
            nombre,
            descripcion,
            precio_referencial,
            imagen_url,
            categoria_plato ( nombre ),
            restaurante ( nombre )
        `)
        .order("id_plato", { ascending: false });

    if (categoriaActual !== "todas") {
        query = query.eq("id_categoria", Number(categoriaActual));
    }

    if (busquedaActual !== "") {
        query = query.ilike("nombre", `%${busquedaActual}%`);
    }

    const { data: platos, error } = await query;

    if (error) {
        grid.innerHTML = "<p>Error al cargar la carta.</p>";
        return console.error(error);
    }

    if (platos.length === 0) {
        grid.innerHTML = "<p>No se encontraron platos con ese criterio.</p>";
        return;
    }

    grid.innerHTML = "";
    platos.forEach(plato => {
        const nombreCategoria = plato.categoria_plato ? plato.categoria_plato.nombre : "General";
        const nombreRestaurante = plato.restaurante ? plato.restaurante.nombre : "Carta Regional";
        const precio = Number(plato.precio_referencial).toFixed(2);
        const imagenHtml = plato.imagen_url
            ? `<img src="${plato.imagen_url}" alt="${plato.nombre}" class="card-img" loading="lazy">`
            : "";

        const puedeEditar = usuarioActual && (
            usuarioActual.rol === "admin" ||
            (usuarioActual.rol === "restaurante" && usuarioActual.id_restaurante === plato.id_restaurante)
        );

        const crudButtonsHtml = puedeEditar ? `
            <div class="card-crud-actions">
                <button class="btn-crud edit" onclick="abrirModalEditarPlato(${plato.id_plato})">✏️ Editar</button>
                <button class="btn-crud delete" onclick="eliminarPlato(${plato.id_plato}, '${plato.nombre.replace(/'/g, "\\'")}')">🗑️ Eliminar</button>
            </div>
        ` : "";

        const card = document.createElement("div");
        card.className = "card";
        card.innerHTML = `
            <div>
                ${imagenHtml}
                <div class="card-tags-row">
                    <span class="card-tag">${nombreCategoria}</span>
                    <span class="card-tag rest-tag">🏪 ${nombreRestaurante}</span>
                </div>
                <h4>${plato.nombre}</h4>
                <p>${plato.descripcion || ""}</p>
            </div>
            <div>
                <div class="card-footer">
                    <span class="price">S/ ${precio}</span>
                    <button class="btn-outline" onclick="abrirModalIngredientes(${plato.id_plato})">Ver Ingredientes</button>
                </div>
                ${crudButtonsHtml}
            </div>
        `;
        grid.appendChild(card);
    });
}

function abrirModalNuevoPlato() {
    document.getElementById("form-plato-crud").reset();
    document.getElementById("crud-plato-id").value = "";
    document.getElementById("crud-titulo-modal").textContent = "Registrar Nuevo Plato";
    document.getElementById("btn-guardar-plato").textContent = "Guardar Plato";

    const grupoRest = document.getElementById("grupo-select-restaurante-crud");
    grupoRest.style.display = usuarioActual.rol === "admin" ? "block" : "none";

    document.getElementById("modal-plato-crud").classList.add("active");
}

async function abrirModalEditarPlato(idPlato) {
    const { data: plato, error } = await supabaseClient
        .from("plato")
        .select("*")
        .eq("id_plato", idPlato)
        .single();

    if (error) return alert("No se pudo cargar el plato para editar.");

    document.getElementById("crud-plato-id").value = plato.id_plato;
    document.getElementById("crud-plato-nombre").value = plato.nombre;
    document.getElementById("crud-plato-categoria").value = plato.id_categoria;
    document.getElementById("crud-plato-precio").value = plato.precio_referencial;
    document.getElementById("crud-plato-imagen").value = plato.imagen_url || "";
    document.getElementById("crud-plato-descripcion").value = plato.descripcion || "";

    const grupoRest = document.getElementById("grupo-select-restaurante-crud");
    if (usuarioActual.rol === "admin") {
        grupoRest.style.display = "block";
        document.getElementById("crud-plato-restaurante").value = plato.id_restaurante || "";
    } else {
        grupoRest.style.display = "none";
    }

    document.getElementById("crud-titulo-modal").textContent = "Editar Plato";
    document.getElementById("btn-guardar-plato").textContent = "Actualizar Cambios";
    document.getElementById("modal-plato-crud").classList.add("active");
}

async function eliminarPlato(idPlato, nombrePlato) {
    const confirmar = confirm(`¿Seguro que deseas eliminar "${nombrePlato}" de la base de datos?`);
    if (!confirmar) return;

    await supabaseClient.from("plato_ingrediente").delete().eq("id_plato", idPlato);

    const { error } = await supabaseClient
        .from("plato")
        .delete()
        .eq("id_plato", idPlato);

    if (error) {
        console.error("Error al eliminar:", error);
        return alert("No se pudo eliminar el plato.");
    }

    await renderizarPlatos();
    await cargarDashboard();
    alert("Plato eliminado correctamente.");
}

async function abrirModalIngredientes(idPlato) {
    const modal = document.getElementById("modal-ingredientes");
    const lista = document.getElementById("modal-lista-ingredientes");
    lista.innerHTML = "<li>Cargando ingredientes...</li>";
    modal.classList.add("active");

    const { data: plato, error } = await supabaseClient
        .from("plato")
        .select(`
            nombre,
            descripcion,
            precio_referencial,
            categoria_plato ( nombre ),
            plato_ingrediente (
                cantidad_referencial,
                ingrediente ( nombre )
            )
        `)
        .eq("id_plato", idPlato)
        .single();

    if (error) return console.error("Error cargando detalle del plato:", error);

    document.getElementById("modal-categoria").textContent = plato.categoria_plato?.nombre || "Plato";
    document.getElementById("modal-titulo").textContent = plato.nombre;
    document.getElementById("modal-descripcion").textContent = plato.descripcion || "";
    document.getElementById("modal-precio").textContent = `Precio referencial: S/ ${Number(plato.precio_referencial).toFixed(2)}`;

    lista.innerHTML = "";
    if (!plato.plato_ingrediente || plato.plato_ingrediente.length === 0) {
        lista.innerHTML = "<li>No hay ingredientes registrados para este plato.</li>";
    } else {
        plato.plato_ingrediente.forEach(item => {
            const li = document.createElement("li");
            li.innerHTML = `
                <span>${item.ingrediente.nombre}</span>
                <span class="qty">${item.cantidad_referencial}</span>
            `;
            lista.appendChild(li);
        });
    }
}

// =========================================================================
// 7. DISTRITOS, RESTAURANTES Y VALORACIONES
// =========================================================================
async function cargarFiltroDistritos() {
    const { data: distritos, error } = await supabaseClient
        .from("distrito")
        .select("*")
        .order("nombre");

    if (error) return console.error("Error cargando distritos:", error);

    const select = document.getElementById("filtro-distrito");
    distritos.forEach(dist => {
        const option = document.createElement("option");
        option.value = dist.id_distrito;
        option.textContent = dist.nombre;
        select.appendChild(option);
    });
}

async function renderizarRestaurantes(idDistritoFiltro) {
    const grid = document.getElementById("grid-restaurantes");
    grid.innerHTML = "<p>Cargando restaurantes...</p>";

    let query = supabaseClient
        .from("restaurante")
        .select(`
            id_restaurante,
            nombre,
            direccion,
            telefono,
            distrito ( nombre ),
            valoracion ( puntuacion )
        `);

    if (idDistritoFiltro !== "todos") {
        query = query.eq("id_distrito", Number(idDistritoFiltro));
    }

    const { data: restaurantes, error } = await query;

    if (error) {
        grid.innerHTML = "<p>Error al cargar restaurantes.</p>";
        return console.error(error);
    }

    grid.innerHTML = "";
    restaurantes.forEach(rest => {
        const nombreDistrito = rest.distrito ? rest.distrito.nombre : "Cañete";
        const vals = rest.valoracion || [];
        const promedio = vals.length > 0
            ? (vals.reduce((acc, v) => acc + v.puntuacion, 0) / vals.length).toFixed(1)
            : "Sin calificaciones";

        const card = document.createElement("div");
        card.className = "card";
        card.innerHTML = `
            <div>
                <span class="card-tag">📍 ${nombreDistrito}</span>
                <h4>${rest.nombre}</h4>
                <div class="info-row">🏠 ${rest.direccion}</div>
                <div class="info-row">📞 ${rest.telefono || "No registrado"}</div>
            </div>
            <div class="card-footer">
                <span style="font-weight:600; font-size:0.9rem;">⭐ ${promedio} (${vals.length} reseñas)</span>
            </div>
        `;
        grid.appendChild(card);
    });
}

async function cargarSelectRestaurantes() {
    const { data: restaurantes, error } = await supabaseClient
        .from("restaurante")
        .select("id_restaurante, nombre")
        .order("nombre");

    if (error) return console.error(error);

    const selectResena = document.getElementById("select-restaurante");
    const selectCrud = document.getElementById("crud-plato-restaurante");
    selectResena.innerHTML = "";
    selectCrud.innerHTML = "";

    restaurantes.forEach(rest => {
        const opt1 = document.createElement("option");
        opt1.value = rest.id_restaurante;
        opt1.textContent = rest.nombre;
        selectResena.appendChild(opt1);

        const opt2 = document.createElement("option");
        opt2.value = rest.id_restaurante;
        opt2.textContent = rest.nombre;
        selectCrud.appendChild(opt2);
    });
}

async function renderizarValoraciones() {
    const contenedor = document.getElementById("lista-valoraciones");
    contenedor.innerHTML = "<p>Cargando opiniones...</p>";

    const { data: valoraciones, error } = await supabaseClient
        .from("valoracion")
        .select(`
            puntuacion,
            comentario,
            fecha_valoracion,
            turista ( nombres ),
            restaurante ( nombre )
        `)
        .order("id_valoracion", { ascending: false });

    if (error) {
        contenedor.innerHTML = "<p>Error al cargar opiniones.</p>";
        return console.error(error);
    }

    contenedor.innerHTML = "";
    valoraciones.forEach(val => {
        const estrellas = "★".repeat(val.puntuacion) + "☆".repeat(5 - val.puntuacion);
        const item = document.createElement("div");
        item.className = "review-item";
        item.innerHTML = `
            <div class="review-header">
                <div>
                    <div class="review-author">${val.turista?.nombres || "Visitante"}</div>
                    <div class="review-restaurant">Visitó: ${val.restaurante?.nombre || "Restaurante"}</div>
                </div>
                <span class="review-date">${val.fecha_valoracion}</span>
            </div>
            <div class="stars">${estrellas}</div>
            <p style="font-size: 0.92rem; color: #334155;">${val.comentario}</p>
        `;
        contenedor.appendChild(item);
    });
}

// =========================================================================
// 8. EVENTOS DE LA APLICACIÓN PRINCIPAL
// =========================================================================
function configurarEventosApp() {
    document.getElementById("filtros-categoria").addEventListener("click", (e) => {
        if (e.target.classList.contains("filter-btn")) {
            document.querySelectorAll(".filter-btn").forEach(b => b.classList.remove("active"));
            e.target.classList.add("active");
            categoriaActual = e.target.dataset.categoria;
            renderizarPlatos();
        }
    });

    document.getElementById("buscador-platos").addEventListener("input", (e) => {
        busquedaActual = e.target.value.trim();
        renderizarPlatos();
    });

    document.getElementById("btn-nuevo-plato").addEventListener("click", abrirModalNuevoPlato);

    document.getElementById("cerrar-modal-crud").addEventListener("click", () => {
        document.getElementById("modal-plato-crud").classList.remove("active");
    });

    document.getElementById("modal-plato-crud").addEventListener("click", (e) => {
        if (e.target.id === "modal-plato-crud") {
            document.getElementById("modal-plato-crud").classList.remove("active");
        }
    });

    document.getElementById("form-plato-crud").addEventListener("submit", async (e) => {
        e.preventDefault();
        const btn = document.getElementById("btn-guardar-plato");
        btn.disabled = true;
        btn.textContent = "Guardando...";

        const idEdit = document.getElementById("crud-plato-id").value;
        const idRestauranteAsignado = usuarioActual.rol === "admin"
            ? Number(document.getElementById("crud-plato-restaurante").value)
            : usuarioActual.id_restaurante;

        const datosPlato = {
            nombre: document.getElementById("crud-plato-nombre").value.trim(),
            id_categoria: Number(document.getElementById("crud-plato-categoria").value),
            id_restaurante: idRestauranteAsignado || null,
            precio_referencial: Number(document.getElementById("crud-plato-precio").value),
            imagen_url: document.getElementById("crud-plato-imagen").value.trim() || null,
            descripcion: document.getElementById("crud-plato-descripcion").value.trim()
        };

        try {
            let error;
            if (idEdit) {
                ({ error } = await supabaseClient.from("plato").update(datosPlato).eq("id_plato", Number(idEdit)));
            } else {
                ({ error } = await supabaseClient.from("plato").insert(datosPlato));
            }

            if (error) throw error;

            document.getElementById("modal-plato-crud").classList.remove("active");
            await renderizarPlatos();
            await cargarDashboard();
            alert(idEdit ? "¡Plato actualizado correctamente!" : "¡Nuevo plato registrado en Supabase!");
        } catch (err) {
            console.error("Error guardando plato:", err);
            alert("Ocurrió un error al guardar el plato.");
        } finally {
            btn.disabled = false;
            btn.textContent = idEdit ? "Actualizar Cambios" : "Guardar Plato";
        }
    });

    document.getElementById("filtro-distrito").addEventListener("change", (e) => {
        renderizarRestaurantes(e.target.value);
    });

    document.getElementById("cerrar-modal").addEventListener("click", () => {
        document.getElementById("modal-ingredientes").classList.remove("active");
    });

    document.getElementById("modal-ingredientes").addEventListener("click", (e) => {
        if (e.target.id === "modal-ingredientes") {
            document.getElementById("modal-ingredientes").classList.remove("active");
        }
    });

    document.getElementById("form-valoracion").addEventListener("submit", async (e) => {
        e.preventDefault();
        if (!usuarioActual || usuarioActual.rol !== "turista") {
            return alert("Solo los usuarios comunes (visitantes) pueden publicar reseñas.");
        }

        const btnSubmit = e.target.querySelector("button[type='submit']");
        btnSubmit.disabled = true;
        btnSubmit.textContent = "Guardando...";

        const nombres = usuarioActual.nombre_completo;
        const correo = usuarioActual.correo || `${usuarioActual.username}@canetesabor.pe`;
        const id_restaurante = Number(document.getElementById("select-restaurante").value);
        const puntuacion = Number(document.getElementById("puntuacion").value);
        const comentario = document.getElementById("comentario").value.trim();
        const fecha_valoracion = new Date().toISOString().split("T")[0];

        try {
            const { data: turistaData, error: turistaError } = await supabaseClient
                .from("turista")
                .upsert(
                    { id_usuario: usuarioActual.id_usuario, nombres, correo },
                    { onConflict: "correo" }
                )
                .select("id_turista")
                .single();

            if (turistaError) throw turistaError;

            const { error: valError } = await supabaseClient
                .from("valoracion")
                .insert({
                    id_turista: turistaData.id_turista,
                    id_restaurante,
                    puntuacion,
                    comentario,
                    fecha_valoracion
                });

            if (valError) throw valError;

            await renderizarValoraciones();
            await renderizarRestaurantes(document.getElementById("filtro-distrito").value);
            await cargarDashboard();
            document.getElementById("comentario").value = "";
            alert("¡Gracias! Tu opinión ha sido registrada en la base de datos.");
        } catch (err) {
            console.error("Error al registrar:", err);
            alert("Ocurrió un error al guardar. Revisa la consola (F12) para ver el detalle.");
        } finally {
            btnSubmit.disabled = false;
            btnSubmit.textContent = "Publicar Opinión";
        }
    });
}