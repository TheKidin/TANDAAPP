// Pantalla Rondas: acumulado recaudado, calendario, confirmaciones de pago y recordatorios.
import * as repoPersonas from "../api/personas.js";
import * as repoPagos from "../api/pagos.js";
import { calcularRondas, formatear, pozo, dinero, etiquetaFrecuencia, etiquetaPeriodo } from "../logica/rondas.js";
import { enlaceWhatsApp } from "../logica/telefono.js";
import { esc, notificar } from "../util.js";

let abierta = null; // número de la ronda desplegada (se conserva al cambiar de pestaña)
let tandaDeAbierta = null; // a qué tanda pertenece "abierta"

export async function pantallaRondas(contenedor, tanda) {
  if (tandaDeAbierta !== tanda.id) { abierta = null; tandaDeAbierta = tanda.id; }
  const personas = await repoPersonas.listar(tanda.id);
  const pagos = await repoPagos.listar(personas.map((p) => p.id));

  const mapaPagos = new Map(
    pagos.map((p) => [`${p.persona_id}_${p.ronda}`, { estado: p.estado ?? "confirmado", referencia: p.referencia ?? "" }])
  );
  const rondas = calcularRondas(tanda, personas);
  const total = personas.length;

  const estadoDe = (personaId, rondaNum) => mapaPagos.get(`${personaId}_${rondaNum}`) ?? null;
  const cuantosConfirmados = (r) => personas.filter((p) => estadoDe(p.id, r.numero)?.estado === "confirmado").length;
  const siguiente = () => rondas.findIndex((r) => cuantosConfirmados(r) < total);

  function textoClabe() {
    if (!tanda.clabe) return "";
    const banco = tanda.banco ? ` (${tanda.banco})` : "";
    return ` CLABE${banco}: ${tanda.clabe}`;
  }

  // Mensaje para el grupo (sin número): lista a todos los que faltan.
  function recordatorioGrupo(r, faltan) {
    const periodo = etiquetaPeriodo(tanda.frecuencia, r.numero);
    const texto = `Hola, recordatorio de la tanda "${tanda.nombre}". ${periodo} (pago ${formatear(r.pago)}): ` +
      `falta la cuota de ${dinero(tanda.cuota)} de ${faltan.map((p) => p.nombre).join(", ")}.${textoClabe()}`;
    return "https://wa.me/?text=" + encodeURIComponent(texto);
  }

  // Mensaje personal: abre el chat directo de esa persona.
  function mensajePersona(p, r) {
    const periodo = etiquetaPeriodo(tanda.frecuencia, r.numero);
    return `Hola ${p.nombre}, te recuerdo la cuota de la tanda "${tanda.nombre}": ${dinero(tanda.cuota)} ` +
      `de ${periodo} (pago ${formatear(r.pago)}).${textoClabe()} ¡Gracias!`;
  }

  function filaPersona(p, r) {
    const info = estadoDe(p.id, r.numero);
    const confirmado = info?.estado === "confirmado";
    const reportado = info?.estado === "reportado";

    let aviso = "";
    if (!confirmado && !reportado) {
      aviso = p.telefono
        ? `<a class="btn-wa" target="_blank" rel="noopener" href="${esc(enlaceWhatsApp(p.telefono, mensajePersona(p, r)))}">WhatsApp</a>`
        : '<span class="sin-tel">Sin teléfono</span>';
    }

    let controles = "";
    if (confirmado) {
      controles = `<button class="pago pagado" data-a="quitar" data-p="${p.id}" data-r="${r.numero}" aria-pressed="true">Pagó</button>`;
    } else if (reportado) {
      controles = `
        <button class="pago reportado" data-a="confirmar" data-p="${p.id}" data-r="${r.numero}">Confirmar</button>
        <button class="peligro" data-a="quitar" data-p="${p.id}" data-r="${r.numero}" aria-label="Rechazar aviso de ${esc(p.nombre)}">×</button>`;
    } else {
      controles = `${aviso}
        <button class="pago" data-a="marcar" data-p="${p.id}" data-r="${r.numero}" aria-pressed="false">Falta ${dinero(tanda.cuota)}</button>`;
    }

    const subtexto = reportado
      ? `<br><span class="aviso-inline">Avisó depósito${info.referencia ? " · " + esc(info.referencia) : ""}</span>`
      : "";

    return `<div class="fila">
      <span>${esc(p.nombre)}${subtexto}</span>
      <span class="acciones">${controles}</span>
    </div>`;
  }

  function tarjeta(r, esSiguiente) {
    const c = cuantosConfirmados(r);
    const porConfirmar = personas.filter((p) => estadoDe(p.id, r.numero)?.estado === "reportado").length;
    const completa = c === total;
    const desplegada = abierta === r.numero;
    const chip = completa
      ? '<span class="chip ok">Completa</span>'
      : `<span class="chip ${esSiguiente ? "sig" : ""}">${c}/${total}${porConfirmar ? ` · ${porConfirmar}?` : ""}</span>`;

    let detalle = "";
    if (desplegada) {
      const faltan = personas.filter((p) => estadoDe(p.id, r.numero)?.estado !== "confirmado");
      const periodo = etiquetaPeriodo(tanda.frecuencia, r.numero);
      detalle = `<div class="lista">${personas.map((p) => filaPersona(p, r)).join("")}</div>` + (faltan.length
        ? `<a class="enlace" target="_blank" rel="noopener" href="${recordatorioGrupo(r, faltan)}">Recordatorio para el grupo por WhatsApp</a>`
        : `<p class="tenue relleno">${esc(periodo)} completa: ya puedes hacer el pedido o entrega de ${esc(r.persona.nombre)}.</p>`);
    }

    return `<div class="tarjeta">
      <button class="cabeza" data-abrir="${r.numero}" aria-expanded="${desplegada}">
        <span><b>${esc(etiquetaPeriodo(tanda.frecuencia, r.numero))} · ${esc(r.persona.nombre)}</b><br>
          <span class="tenue">Pago ${formatear(r.pago)} · llega ~${formatear(r.llegada)}</span></span>
        ${chip}
      </button>${detalle}</div>`;
  }

  function resumenAcumulado() {
    let totalConfirmados = 0;
    let totalReportados = 0;
    for (const r of rondas) {
      for (const p of personas) {
        const st = estadoDe(p.id, r.numero)?.estado;
        if (st === "confirmado") totalConfirmados += 1;
        else if (st === "reportado") totalReportados += 1;
      }
    }
    const acumulado = totalConfirmados * tanda.cuota;
    const metaTotal = total * total * tanda.cuota;
    const porcentaje = metaTotal > 0 ? Math.min(100, Math.round((acumulado / metaTotal) * 100)) : 0;

    return `
      <div class="tarjeta pad resumen-pozo">
        <div class="resumen-cabeza">
          <div>
            <span class="tenue izq">Acumulado confirmado</span>
            <div class="monto-grande">${dinero(acumulado)}</div>
          </div>
          <div class="resumen-meta">
            <span class="tenue">Meta total</span>
            <div><b>${dinero(metaTotal)}</b></div>
          </div>
        </div>
        <div class="barra-progreso" aria-label="${porcentaje}% completado">
          <div class="barra-progreso-relleno" style="width:${porcentaje}%"></div>
        </div>
        <p class="tenue izq" style="margin:8px 0 0">${totalConfirmados} de ${total * total} cuotas confirmadas (${porcentaje}%)${tanda.clabe ? ` · ${esc(tanda.banco || "CLABE")} ···${esc(tanda.clabe.slice(-4))}` : ""}</p>
        ${totalReportados ? `<p class="aviso" style="margin:10px 0 0">Tienes ${totalReportados} depósito(s) por confirmar.</p>` : ""}
      </div>`;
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
      ${resumenAcumulado()}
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
    const { p, r, a } = boton.dataset;
    const rondaNum = Number(r);
    const clave = `${p}_${rondaNum}`;
    boton.disabled = true;
    try {
      if (a === "confirmar") {
        await repoPagos.confirmar(p, rondaNum);
        mapaPagos.set(clave, { estado: "confirmado", referencia: "" });
        notificar("Depósito confirmado");
      } else if (a === "quitar") {
        await repoPagos.quitar(p, rondaNum);
        mapaPagos.delete(clave);
      } else {
        await repoPagos.marcar(p, rondaNum);
        mapaPagos.set(clave, { estado: "confirmado", referencia: "" });
      }
      pintar();
    } catch (err) {
      boton.disabled = false;
      contenedor.querySelector("#error").textContent = "No se pudo guardar: " + err.message;
    }
  };

  pintar();
}
