// Pantalla Rondas: calendario, quién pagó y recordatorios.
import * as repoPersonas from "../api/personas.js";
import * as repoPagos from "../api/pagos.js";
import { calcularRondas, formatear, pozo, dinero, etiquetaFrecuencia } from "../logica/rondas.js";
import { enlaceWhatsApp } from "../logica/telefono.js";
import { esc } from "../util.js";


let abierta = null; // número de la ronda desplegada (se conserva al cambiar de pestaña)
let tandaDeAbierta = null; // a qué tanda pertenece "abierta"

export async function pantallaRondas(contenedor, tanda) {
    if (tandaDeAbierta !== tanda.id) { abierta = null; tandaDeAbierta = tanda.id; }
  const personas = await repoPersonas.listar(tanda.id);
  const pagos = await repoPagos.listar(personas.map((p) => p.id));
  const pagado = new Set(pagos.map((p) => `${p.persona_id}_${p.ronda}`));
  const rondas = calcularRondas(tanda, personas);
  const total = personas.length;

  const cuantos = (r) => personas.filter((p) => pagado.has(`${p.id}_${r.numero}`)).length;
  const siguiente = () => rondas.findIndex((r) => cuantos(r) < total);

  // Mensaje para el grupo (sin número): lista a todos los que faltan.
  function recordatorioGrupo(r, faltan) {
    const texto = `Hola, recordatorio de la tanda de "${tanda.nombre}". Ronda ${r.numero} (pago ${formatear(r.pago)}): ` +
      `falta la cuota de ${dinero(tanda.cuota)} de ${faltan.map((p) => p.nombre).join(", ")}.`;
    return "https://wa.me/?text=" + encodeURIComponent(texto);
  }

  // Mensaje personal: abre el chat directo de esa persona.
  function mensajePersona(p, r) {
    return `Hola ${p.nombre}, te recuerdo la cuota de la tanda de "${tanda.nombre}": ${dinero(tanda.cuota)} ` +
      `de la ronda ${r.numero} (pago ${formatear(r.pago)}). ¡Gracias!`;
  }

  function filaPersona(p, r) {
    const si = pagado.has(`${p.id}_${r.numero}`);
    let aviso = "";
    if (!si) {
      aviso = p.telefono
        ? `<a class="btn-wa" target="_blank" rel="noopener" href="${esc(enlaceWhatsApp(p.telefono, mensajePersona(p, r)))}">WhatsApp</a>`
        : '<span class="sin-tel">Sin teléfono</span>';
    }
    return `<div class="fila"><span>${esc(p.nombre)}</span>
      <span class="acciones">${aviso}
        <button class="pago ${si ? "pagado" : ""}" data-p="${p.id}" data-r="${r.numero}" aria-pressed="${si}">
          ${si ? "Pagó" : "Falta " + dinero(tanda.cuota)}</button>
      </span></div>`;
  }

  function tarjeta(r, esSiguiente) {
    const c = cuantos(r);
    const completa = c === total;
    const desplegada = abierta === r.numero;
    const chip = completa
      ? '<span class="chip ok">Completa</span>'
      : `<span class="chip ${esSiguiente ? "sig" : ""}">${c}/${total}</span>`;

    let detalle = "";
    if (desplegada) {
      const faltan = personas.filter((p) => !pagado.has(`${p.id}_${r.numero}`));
      detalle = `<div class="lista">${personas.map((p) => filaPersona(p, r)).join("")}</div>` + (faltan.length
        ? `<a class="enlace" target="_blank" rel="noopener" href="${recordatorioGrupo(r, faltan)}">Recordatorio para el grupo por WhatsApp</a>`
        : `<p class="tenue relleno">Pozo completo: ya puedes hacer el pedido de ${esc(r.persona.nombre)}.</p>`);
    }

    return `<div class="tarjeta">
      <button class="cabeza" data-abrir="${r.numero}" aria-expanded="${desplegada}">
        <span><b>Ronda ${r.numero} · ${esc(r.persona.nombre)}</b><br>
          <span class="tenue">Pago ${formatear(r.pago)} · llega ~${formatear(r.llegada)}</span></span>
        ${chip}
      </button>${detalle}</div>`;
  }

  function pintar() {
    if (!total) {
      contenedor.innerHTML = '<p class="vacio">Aún no hay personas. Ve a la pestaña Personas y agrega a quienes entran, tú incluido.</p>';
      return;
    }
    if (abierta === null) abierta = siguiente() + 1 || 1;
    const sig = siguiente();
    contenedor.innerHTML = `
      <p class="tenue">${total} personas · ${dinero(tanda.cuota)} ${etiquetaFrecuencia(tanda.frecuencia).cada} · pozo de ${dinero(pozo(tanda, total))} por ronda</p>
      ${tanda.tope && pozo(tanda, total) > tanda.tope ? `<p class="aviso">El pozo pasa del tope de ${dinero(tanda.tope)} por ronda. Baja la cuota en Ajustes.</p>` : ""}
      <p class="error" id="error" role="alert"></p>
      ${rondas.map((r, i) => tarjeta(r, i === sig)).join("")}`;
  }

  contenedor.onclick = async (e) => {
    const abrir = e.target.closest("[data-abrir]");
    if (abrir) {
      const n = Number(abrir.dataset.abrir);
      abierta = abierta === n ? 0 : n;
      pintar();
      return;
    }
    const boton = e.target.closest("button[data-p]");
    if (!boton) return;
    const { p, r } = boton.dataset;
    const clave = `${p}_${r}`;
    try {
      if (pagado.has(clave)) { await repoPagos.quitar(p, Number(r)); pagado.delete(clave); }
      else { await repoPagos.marcar(p, Number(r)); pagado.add(clave); }
      pintar();
    } catch (err) {
      contenedor.querySelector("#error").textContent = "No se pudo guardar: " + err.message;
    }
  };

  pintar();
}