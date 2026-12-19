// Pantalla Mis tandas: lista, crear, abrir, renombrar y eliminar.
import * as repoTandas from "../api/tandas.js";
import { contarPorTanda } from "../api/personas.js";
import { aFecha, formatear, dinero, proximaQuincena, etiquetaFrecuencia } from "../logica/rondas.js";
import { validarNombreTanda, LIMITES } from "../logica/validaciones.js";
import { esc, confirmar, pedirTexto, notificar, copiarTexto } from "../util.js";

export async function pantallaTandas(contenedor, tanda, ctx) {
  const cuentas = await contarPorTanda();

  function pintar() {
    contenedor.innerHTML = `
      <form class="agregar" id="nueva">
        <input id="nombre-tanda" placeholder="Nombre de la nueva tanda" aria-label="Nombre de la nueva tanda"
          autocomplete="off" maxlength="${LIMITES.maxNombreTanda}" required>
        <button class="primario">Crear tanda</button>
      </form>
      <p class="tenue">${ctx.tandas.length} de ${LIMITES.maxTandas} tandas que administras</p>
      ${ctx.tandas.map((t) => `
        <div class="tarjeta pad ${t.id === tanda.id ? "actual" : ""}">
          <div class="fila-tanda">
            <div>
              <b>${esc(t.nombre)}</b>
              <div class="tenue">${cuentas[t.id] ?? 0} personas · ${dinero(t.cuota)} ${etiquetaFrecuencia(t.frecuencia).por} · inicia ${formatear(aFecha(t.inicio))}${t.codigo ? ` · código ${esc(t.codigo)}` : ""}</div>
            </div>
            ${t.id === tanda.id ? '<span class="chip sig">Actual</span>' : ""}
          </div>
          <div class="acciones acciones-tanda">
            <button class="primario" data-a="abrir" data-id="${esc(t.id)}">${t.id === tanda.id ? "Ver rondas" : "Abrir"}</button>
            ${t.codigo ? `<button data-a="copiar" data-id="${esc(t.id)}">Código</button>` : ""}
            <button data-a="renombrar" data-id="${esc(t.id)}">Renombrar</button>
            <button class="peligro" data-a="eliminar" data-id="${esc(t.id)}">Eliminar</button>
          </div>
        </div>`).join("")}`;
  }

  contenedor.onsubmit = async (e) => {
    e.preventDefault();
    const nombre = validarNombreTanda(contenedor.querySelector("#nombre-tanda").value, ctx.tandas.map((t) => t.nombre));
    if (!nombre.ok) return notificar(nombre.mensaje);
    if (ctx.tandas.length >= LIMITES.maxTandas) return notificar(`Máximo ${LIMITES.maxTandas} tandas.`);

    const boton = contenedor.querySelector("#nueva button");
    boton.disabled = true; // evita crear dos veces con doble clic
    try {
      const nueva = await repoTandas.crear(nombre.valor, proximaQuincena());
      ctx.tandas.push(nueva);
      notificar(`Tanda “${nueva.nombre}” creada`);
      ctx.seleccionar(nueva.id, "personas"); // para agregar a la gente enseguida
    } catch (err) {
      boton.disabled = false;
      notificar("No se pudo crear: " + err.message);
    }
  };

  contenedor.onclick = async (e) => {
    const boton = e.target.closest("button[data-a]");
    if (!boton) return;
    const t = ctx.tandas.find((x) => x.id === boton.dataset.id);
    if (!t) return;
    try {
      if (boton.dataset.a === "abrir") {
        ctx.seleccionar(t.id, "rondas");
      } else if (boton.dataset.a === "copiar" && t.codigo) {
        copiarTexto(t.codigo, `Código ${t.codigo} copiado`);
      } else if (boton.dataset.a === "renombrar") {
        const texto = await pedirTexto({ titulo: "Renombrar tanda", valor: t.nombre, placeholder: "Nombre de la tanda" });
        if (texto === null) return; // canceló
        const otros = ctx.tandas.filter((x) => x.id !== t.id).map((x) => x.nombre);
        const nombre = validarNombreTanda(texto, otros);
        if (!nombre.ok) return notificar(nombre.mensaje);
        await repoTandas.actualizarTanda(t.id, { nombre: nombre.valor });
        t.nombre = nombre.valor; // el mismo objeto que usa el resto de la app
        ctx.actualizarEncabezado();
        notificar("Nombre actualizado");
        pintar();
      } else if (boton.dataset.a === "eliminar") {
        if (cuentas[t.id] > 0) {
          // Con gente registrada, hay que escribir el nombre exacto para confirmar.
          const texto = await pedirTexto({
            titulo: `Eliminar “${t.nombre}”`,
            mensaje: `Se borrarán sus ${cuentas[t.id]} personas y todos sus pagos. No se puede deshacer. Escribe el nombre de la tanda para confirmar.`,
            placeholder: t.nombre,
            textoAceptar: "Eliminar",
          });
          if (texto === null) return;
          if (texto.trim() !== t.nombre) return notificar("El nombre no coincide. No se eliminó.");
        } else {
          const ok = await confirmar({ titulo: `¿Eliminar “${t.nombre}”?`, textoAceptar: "Eliminar", peligroso: true });
          if (!ok) return;
        }
        await repoTandas.eliminar(t.id);
        ctx.tandas.splice(ctx.tandas.indexOf(t), 1);
        notificar("Tanda eliminada");
        if (!ctx.tandas.length) {
          ctx.seleccionar(null);
        } else if (t.id === tanda.id) {
          ctx.seleccionar(ctx.tandas[0].id, "tandas");
        } else {
          pintar();
        }
      }
    } catch (err) {
      notificar("No se pudo completar: " + err.message);
    }
  };

  pintar();
}