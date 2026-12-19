// Pantalla Personas: lista, orden de turnos, teléfonos, agregar y quitar.
import * as repo from "../api/personas.js";
import { calcularRondas, formatear, dinero, etiquetaFrecuencia } from "../logica/rondas.js";
import { normalizarTelefono, formatoTelefono } from "../logica/telefono.js";
import { validarNombre, LIMITES } from "../logica/validaciones.js";
import { esc, confirmar, pedirTexto, notificar } from "../util.js";

export async function pantallaPersonas(contenedor, tanda) {
  let personas = [];

  function mensajeCalendario(rondas) {
    const lineas = rondas.map((r) => `${r.numero}. ${r.persona.nombre} - le toca ${formatear(r.pago)} (recibe ~${formatear(r.llegada)})`);
    return `Tanda de "${tanda.nombre}": cuota de ${dinero(tanda.cuota)} ${etiquetaFrecuencia(tanda.frecuencia).cada}. Turnos:\n` + lineas.join("\n");
  }

  async function pintar() {
    personas = await repo.listar(tanda.id);
    const rondas = calcularRondas(tanda, personas);
    contenedor.innerHTML = `
      <form class="agregar" id="nuevo">
        <input id="nombre" placeholder="Nombre de la persona" aria-label="Nombre de la persona" autocomplete="off" required>
        <input id="telefono" type="tel" inputmode="tel" placeholder="Teléfono (10 dígitos, opcional)" aria-label="Teléfono" autocomplete="off">
        <button class="primario">Agregar</button>
      </form>
      <p class="tenue">${personas.length} registradas · el orden de la lista es el orden de los turnos</p>
      <div class="tarjeta">${rondas.map((r, i) => `
        <div class="fila">
          <span><span class="num">${i + 1}.</span> ${esc(r.persona.nombre)}${r.persona.usuario_id ? ' <span class="chip ok">En la app</span>' : ""}<br>
            <span class="tenue">Le toca el ${formatear(r.pago)} · recibe ~${formatear(r.llegada)}</span><br>
            <span class="tenue">${r.persona.telefono ? "Tel. " + esc(formatoTelefono(r.persona.telefono)) : "Sin teléfono"}</span></span>
          <span class="acciones">
            <button data-a="sube" data-i="${i}" aria-label="Subir a ${esc(r.persona.nombre)}" ${i === 0 ? "disabled" : ""}>↑</button>
            <button data-a="baja" data-i="${i}" aria-label="Bajar a ${esc(r.persona.nombre)}" ${i === personas.length - 1 ? "disabled" : ""}>↓</button>
            <button data-a="tel" data-i="${i}" aria-label="Editar teléfono de ${esc(r.persona.nombre)}">Tel.</button>
            <button data-a="quita" data-i="${i}" class="peligro">Quitar</button>
          </span>
        </div>`).join("")}
      </div>
      ${personas.length ? `<a class="enlace" style="margin-left:0" target="_blank" rel="noopener"
        href="https://wa.me/?text=${encodeURIComponent(mensajeCalendario(rondas))}">Enviar orden y fechas por WhatsApp</a>` : ""}`;
  }

  contenedor.onsubmit = async (e) => {
    e.preventDefault();
    const nombre = validarNombre(contenedor.querySelector("#nombre").value, personas.map((p) => p.nombre));
    if (!nombre.ok) return notificar(nombre.mensaje);
    if (personas.length >= LIMITES.maxPersonas) {
      return notificar(`Máximo ${LIMITES.maxPersonas} personas por tanda.`);
    }
    const textoTel = contenedor.querySelector("#telefono").value.trim();
    const telefono = textoTel ? normalizarTelefono(textoTel) : null;
    if (textoTel && !telefono) return notificar("El teléfono debe tener 10 dígitos");

    const boton = contenedor.querySelector("#nuevo button");
    boton.disabled = true; // evita agregar dos veces con doble clic
    try {
      const siguiente = (personas.at(-1)?.orden ?? 0) + 1;
      await repo.agregar(tanda.id, nombre.valor, siguiente, telefono);
      notificar(`${nombre.valor} se agregó a la tanda`);
      await pintar();
      contenedor.querySelector("#nombre").focus();
    } catch (err) {
      boton.disabled = false;
      notificar("No se pudo agregar: " + err.message);
    }
  };

  contenedor.onclick = async (e) => {
    const boton = e.target.closest("button[data-a]");
    if (!boton) return;
    const i = Number(boton.dataset.i);
    const accion = boton.dataset.a;
    try {
      if (accion === "quita") {
        const persona = personas[i];
        const ok = await confirmar({
          titulo: `¿Quitar a ${persona.nombre}?`,
          mensaje: "Se eliminará de la tanda y se recalcularán las rondas.",
          textoAceptar: "Quitar",
          peligroso: true,
        });
        if (!ok) return;
        await repo.quitar(persona.id);
        notificar(`${persona.nombre} fue eliminado`);
      } else if (accion === "tel") {
        const persona = personas[i];
        const texto = await pedirTexto({
          titulo: `Teléfono de ${persona.nombre}`,
          mensaje: "10 dígitos, con lada. Déjalo vacío para quitarlo.",
          valor: persona.telefono ?? "",
          placeholder: "81 1234 5678",
          tipo: "tel",
        });
        if (texto === null) return; // canceló
        const telefono = texto.trim() ? normalizarTelefono(texto) : null;
        if (texto.trim() && !telefono) {
          notificar("El teléfono debe tener 10 dígitos");
          return;
        }
        await repo.cambiarTelefono(persona.id, telefono);
        notificar(telefono ? "Teléfono guardado" : "Teléfono quitado");
      } else {
        const j = accion === "sube" ? i - 1 : i + 1;
        const [a, b] = [personas[i], personas[j]];
        await Promise.all([repo.cambiarOrden(a.id, b.orden), repo.cambiarOrden(b.id, a.orden)]);
        notificar("Orden actualizado");
      }
      await pintar();
    } catch (err) {
      notificar("No se pudo completar: " + err.message);
    }
  };

  await pintar();
}