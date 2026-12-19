// Pantalla Participo: tandas donde participa el usuario, CLABE a depositar y sus depósitos por periodo.
import * as repo from "../api/participo.js";
import {
  calcularFechasRondas,
  formatear,
  dinero,
  pozo,
  etiquetaFrecuencia,
  etiquetaPeriodo,
} from "../logica/rondas.js";
import { validarCodigoTanda } from "../logica/validaciones.js";
import { esc, confirmar, pedirTexto, notificar, copiarTexto, formatoClabe } from "../util.js";

export async function pantallaParticipo(contenedor) {
  let participaciones = [];
  let preview = null;
  let codigoBuscado = "";

  async function cargar() {
    participaciones = await repo.listarParticipaciones();
  }

  function bloqueDeposito(tanda) {
    if (!tanda.clabe) {
      return '<p class="tenue izq" style="margin:8px 0 0">El organizador aún no registra su CLABE bancaria.</p>';
    }
    return `
      <div class="bloque-clabe">
        <div class="tenue izq">${esc(tanda.banco || "CLABE interbancaria")}${tanda.titular ? " · " + esc(tanda.titular) : ""}</div>
        <div class="caja-codigo" style="margin-top:6px">
          <span class="clabe-numero">${esc(formatoClabe(tanda.clabe))}</span>
          <button type="button" data-copiar="${esc(tanda.clabe)}">Copiar CLABE</button>
        </div>
      </div>`;
  }

  function tarjetaParticipacion(item) {
    const { tanda, persona, turno, total_personas: total, pagos } = item;
    const fechas = calcularFechasRondas(tanda, total);
    const miRonda = fechas[turno - 1];
    const mapaPagos = new Map((pagos ?? []).map((p) => [p.ronda, p]));
    const confirmados = (pagos ?? []).filter((p) => p.estado === "confirmado").length;

    const filas = fechas.map((r) => {
      const p = mapaPagos.get(r.numero);
      const periodo = etiquetaPeriodo(tanda.frecuencia, r.numero);
      let estadoHtml = "";
      if (p?.estado === "confirmado") {
        estadoHtml = '<span class="chip ok">Depósito hecho</span>';
      } else if (p?.estado === "reportado") {
        estadoHtml = `
          <span class="chip revision">En revisión</span>
          <button type="button" data-a="cancelar" data-persona="${esc(persona.id)}" data-ronda="${r.numero}">Quitar</button>`;
      } else {
        estadoHtml = `
          <button type="button" class="primario" data-a="depositar" data-persona="${esc(persona.id)}" data-ronda="${r.numero}" data-periodo="${esc(periodo)}">Ya deposité</button>`;
      }

      return `<div class="fila">
        <span>
          <b>${esc(periodo)}</b> · ${formatear(r.pago)}
          ${p?.referencia ? `<br><span class="tenue izq">Ref: ${esc(p.referencia)}</span>` : ""}
        </span>
        <span class="acciones">${estadoHtml}</span>
      </div>`;
    }).join("");

    return `
      <div class="tarjeta">
        <div class="pad">
          <div class="fila-tanda">
            <div>
              <b>${esc(tanda.nombre)}</b>
              <div class="tenue izq">Organiza: ${esc(tanda.organizador_nombre || "Organizador")}</div>
              <div class="tenue izq">Tu lugar: #${turno} (${esc(persona.nombre)}) · ${dinero(tanda.cuota)} ${etiquetaFrecuencia(tanda.frecuencia).por}</div>
            </div>
            <span class="chip sig">${confirmados}/${total}</span>
          </div>
          ${miRonda ? `<p class="tenue izq" style="margin:6px 0 0">Recibes en <b>${esc(etiquetaPeriodo(tanda.frecuencia, turno))}</b> (${formatear(miRonda.pago)}, llega ~${formatear(miRonda.llegada)}) · Pozo de ${dinero(pozo(tanda, total))}</p>` : ""}
          ${bloqueDeposito(tanda)}
        </div>
        <div class="lista">${filas}</div>
        <div class="pad" style="padding-top:10px;padding-bottom:12px">
          <button type="button" class="peligro" data-a="salirse" data-tanda="${esc(tanda.id)}" data-nombre="${esc(tanda.nombre)}">Salir de esta tanda</button>
        </div>
      </div>`;
  }

  function bloquePreview() {
    if (!preview) return "";
    const opciones = (preview.lugares ?? [])
      .map((l) => `<option value="${esc(l.id)}">${l.orden}. ${esc(l.nombre)}</option>`)
      .join("");
    return `
      <form class="tarjeta pad" id="form-unirse">
        <h2>${esc(preview.nombre)}</h2>
        <p class="tenue izq">Organiza: ${esc(preview.organizador_nombre || "Organizador")} · ${dinero(preview.cuota)} ${etiquetaFrecuencia(preview.frecuencia).por}</p>
        ${opciones
          ? `<label>Elige tu nombre en esta tanda<select id="lugar-elegido">${opciones}</select></label>
             <div class="acciones">
               <button class="primario">Unirme a esta tanda</button>
               <button type="button" id="cancelar-busqueda">Cancelar</button>
             </div>`
          : `<p class="aviso" style="margin:8px 0">Todos los lugares de esta tanda ya están vinculados. Pídele al organizador que te agregue en Personas.</p>
             <button type="button" id="cancelar-busqueda">Cerrar</button>`}
      </form>`;
  }

  function pintar() {
    contenedor.innerHTML = `
      <form class="agregar" id="form-codigo">
        <input id="codigo-input" placeholder="Código de invitación (ej. A4F9C2)" aria-label="Código de invitación"
          autocomplete="off" maxlength="12" value="${esc(codigoBuscado)}" required>
        <button class="primario">Buscar</button>
      </form>
      ${bloquePreview()}
      ${participaciones.length
        ? `<p class="tenue">${participaciones.length} ${participaciones.length === 1 ? "tanda donde participas" : "tandas donde participas"}</p>` +
          participaciones.map(tarjetaParticipacion).join("")
        : '<p class="vacio">Aún no participas en ninguna tanda con código. Pídele al organizador su código de invitación y escríbelo arriba.</p>'}`;
  }

  contenedor.onsubmit = async (e) => {
    e.preventDefault();
    if (e.target.id === "form-codigo") {
      const val = validarCodigoTanda(contenedor.querySelector("#codigo-input").value);
      if (!val.ok) return notificar(val.mensaje);
      const btn = e.target.querySelector("button");
      btn.disabled = true;
      try {
        const res = await repo.buscarPorCodigo(val.valor);
        if (!res) {
          preview = null;
          notificar("No encontramos ninguna tanda con ese código");
        } else if (res.ya_unido) {
          preview = null;
          notificar("Ya estás registrado en esa tanda");
        } else {
          codigoBuscado = val.valor;
          preview = res;
        }
        pintar();
      } catch (err) {
        notificar("Error al buscar: " + err.message);
      } finally {
        btn.disabled = false;
      }
      return;
    }

    if (e.target.id === "form-unirse" && preview) {
      const personaId = contenedor.querySelector("#lugar-elegido")?.value;
      if (!personaId) return;
      const btn = e.target.querySelector("button.primario");
      btn.disabled = true;
      try {
        await repo.unirse(codigoBuscado, personaId);
        preview = null;
        codigoBuscado = "";
        await cargar();
        notificar("Te uniste a la tanda");
        pintar();
      } catch (err) {
        btn.disabled = false;
        notificar("No te pudiste unir: " + err.message);
      }
    }
  };

  contenedor.onclick = async (e) => {
    const copiarBtn = e.target.closest("button[data-copiar]");
    if (copiarBtn) {
      copiarTexto(copiarBtn.dataset.copiar, "CLABE copiada");
      return;
    }
    if (e.target.closest("#cancelar-busqueda")) {
      preview = null;
      pintar();
      return;
    }

    const boton = e.target.closest("button[data-a]");
    if (!boton) return;
    const accion = boton.dataset.a;
    try {
      if (accion === "depositar") {
        const ref = await pedirTexto({
          titulo: `Confirmar depósito · ${boton.dataset.periodo}`,
          mensaje: "Si ya transferiste desde tu banco (Nu, BBVA, etc.), escribe opcionalmente tu folio o referencia para que el organizador lo ubique rápido.",
          placeholder: "Ej. Nu 4582 (opcional)",
          textoAceptar: "Avisar depósito",
        });
        if (ref === null) return;
        await repo.reportarPago(boton.dataset.persona, Number(boton.dataset.ronda), ref.trim());
        await cargar();
        notificar("Aviso enviado al organizador");
        pintar();
      } else if (accion === "cancelar") {
        await repo.cancelarReporte(boton.dataset.persona, Number(boton.dataset.ronda));
        await cargar();
        notificar("Aviso quitado");
        pintar();
      } else if (accion === "salirse") {
        const ok = await confirmar({
          titulo: `¿Salir de “${boton.dataset.nombre}”?`,
          mensaje: "Dejarás de ver esta tanda en tu lista, pero tus pagos confirmados no se borran.",
          textoAceptar: "Salir",
          peligroso: true,
        });
        if (!ok) return;
        await repo.salirse(boton.dataset.tanda);
        await cargar();
        notificar("Saliste de la tanda");
        pintar();
      }
    } catch (err) {
      notificar("No se pudo completar: " + err.message);
    }
  };

  await cargar();
  pintar();
}
