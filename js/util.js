// Funciones de ayuda compartidas por todas las pantallas.

// Evita que un nombre con símbolos raros se interprete como HTML.
export function esc(valor) {
  return String(valor ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

// Primera letra o dígito de un correo/nombre para mostrar en el avatar.
export function inicialDe(texto) {
  const match = String(texto ?? "").trim().match(/[\p{L}\p{N}]/u);
  return match ? match[0].toUpperCase() : "?";
}

// Da formato legible a una CLABE de 18 dígitos: "6381 8000 0123 4567 89".
export function formatoClabe(clabe) {
  const d = String(clabe ?? "").replace(/\D/g, "");
  return d ? d.replace(/(.{4})/g, "$1 ").trim() : "";
}

// Copia un texto al portapapeles con respaldo para WebViews sin navigator.clipboard.
export async function copiarTexto(texto, mensaje = "Copiado") {
  const valor = String(texto ?? "");
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(valor);
      notificar(mensaje);
      return true;
    }
  } catch {
    // Intenta respaldo clásico abajo.
  }
  const area = document.createElement("textarea");
  area.value = valor;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.select();
  const ok = document.execCommand("copy");
  area.remove();
  notificar(ok ? mensaje : "No se pudo copiar");
  return ok;
}

// Esqueleto de carga: recuadros con brillo mientras llegan los datos.
export function cargando(contenedor) {
  const tarjeta = `
    <div class="tarjeta esq-tarjeta">
      <div class="esq-textos">
        <div class="esq-linea" style="width:55%"></div>
        <div class="esq-linea" style="width:75%;height:10px"></div>
      </div>
      <div class="esq-pildora"></div>
    </div>`;

  contenedor.innerHTML = `
    <div role="status" aria-label="Cargando">
      <div class="esq-linea esq-barra"></div>
      ${tarjeta.repeat(4)}
    </div>`;
}

// Mensaje de error con botón para reintentar (en vez de dejar la pantalla en blanco).
export function mostrarError(contenedor, mensaje, reintentar) {
  contenedor.innerHTML = `
    <div class="tarjeta pad">
      <h2>Algo salió mal</h2>
      <p class="error" id="msg-error"></p>
      <button class="primario" id="reintentar">Reintentar</button>
    </div>`;
  contenedor.querySelector("#msg-error").textContent = mensaje;
  contenedor.querySelector("#reintentar").onclick = reintentar;
}

// Ventana de confirmación. Devuelve una promesa: true si aceptan, false si cancelan.
export function confirmar({
  titulo = "¿Confirmar acción?",
  mensaje = "",
  textoAceptar = "Aceptar",
  textoCancelar = "Cancelar",
  peligroso = false,
} = {}) {
  return new Promise((resolve) => {
    const fondo = document.createElement("div");
    fondo.className = "modal-fondo";
    fondo.innerHTML = `
      <div class="modal-caja" role="dialog" aria-modal="true">
        <h3>${esc(titulo)}</h3>
        ${mensaje ? `<p>${esc(mensaje)}</p>` : ""}
        <div class="modal-botones">
          <button type="button" id="modal-cancelar">${esc(textoCancelar)}</button>
          <button type="button" id="modal-aceptar" class="${peligroso ? "peligro-lleno" : "primario"}">${esc(textoAceptar)}</button>
        </div>
      </div>`;

    const onKey = (e) => {
      if (e.key === "Escape") cerrar(false);
    };

    const cerrar = (valor) => {
      document.removeEventListener("keydown", onKey);
      fondo.remove();
      resolve(valor);
    };

    fondo.querySelector("#modal-cancelar").onclick = () => cerrar(false);
    fondo.querySelector("#modal-aceptar").onclick = () => cerrar(true);
    fondo.onclick = (e) => {
      if (e.target === fondo) cerrar(false);
    };

    document.addEventListener("keydown", onKey);
    document.body.appendChild(fondo);
    fondo.querySelector("#modal-aceptar").focus();
  });
}

// Aviso corto que desaparece solo.
export function notificar(mensaje, duracion = 2400) {
  document.querySelectorAll(".toast").forEach((t) => t.remove());
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.setAttribute("role", "status");
  toast.textContent = mensaje;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), duracion);
}


// Ventana con un campo de texto. Devuelve el texto escrito, o null si cancelan.
export function pedirTexto({
  titulo = "",
  mensaje = "",
  valor = "",
  placeholder = "",
  tipo = "text",
  textoAceptar = "Guardar",
} = {}) {
  return new Promise((resolve) => {
    const fondo = document.createElement("div");
    fondo.className = "modal-fondo";
    fondo.innerHTML = `
      <form class="modal-caja" role="dialog" aria-modal="true">
        <h3>${esc(titulo)}</h3>
        ${mensaje ? `<p>${esc(mensaje)}</p>` : ""}
        <input id="modal-texto" type="${esc(tipo)}" inputmode="${tipo === "tel" ? "tel" : "text"}"
          placeholder="${esc(placeholder)}" value="${esc(valor)}" autocomplete="off">
        <div class="modal-botones" style="margin-top:16px">
          <button type="button" id="modal-cancelar">Cancelar</button>
          <button class="primario" id="modal-aceptar">${esc(textoAceptar)}</button>
        </div>
      </form>`;

    const onKey = (e) => {
      if (e.key === "Escape") cerrar(null);
    };

    const cerrar = (resultado) => {
      document.removeEventListener("keydown", onKey);
      fondo.remove();
      resolve(resultado);
    };

    fondo.querySelector("form").onsubmit = (e) => {
      e.preventDefault();
      cerrar(fondo.querySelector("#modal-texto").value);
    };
    fondo.querySelector("#modal-cancelar").onclick = () => cerrar(null);
    fondo.onclick = (e) => {
      if (e.target === fondo) cerrar(null);
    };

    document.addEventListener("keydown", onKey);
    document.body.appendChild(fondo);
    fondo.querySelector("#modal-texto").focus();
  });
}