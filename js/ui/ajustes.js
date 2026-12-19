// Pantalla Ajustes: reglas de la tanda, cuenta bancaria (CLABE) y código de invitación.
import { actualizarTanda } from "../api/tandas.js";
import {
  validarCuota,
  validarEnvio,
  validarFecha,
  validarFrecuencia,
  validarTope,
  validarClabe,
  validarTextoOpcional,
  LIMITES,
} from "../logica/validaciones.js";
import { FRECUENCIAS, etiquetaFrecuencia, dinero } from "../logica/rondas.js";
import { esc, copiarTexto, formatoClabe } from "../util.js";

export async function pantallaAjustes(contenedor, tanda) {
  const opciones = Object.entries(FRECUENCIAS)
    .map(([clave, f]) => `<option value="${clave}" ${clave === (tanda.frecuencia ?? "quincenal") ? "selected" : ""}>${f.nombre}</option>`)
    .join("");

  const codigo = tanda.codigo ?? "";
  const textoInvitacion =
    `Hola, te invito a mi tanda "${tanda.nombre}" (cuota ${dinero(tanda.cuota)} ${etiquetaFrecuencia(tanda.frecuencia).por}).\n` +
    `Abre la app o entra a https://thekidin.github.io/TANDAAPP/ , ve a "Participo" y usa el código: ${codigo}`;

  contenedor.innerHTML = `
    <div class="tarjeta pad">
      <h2>Reglas de la tanda</h2>
      <label>Frecuencia de pago
        <select id="frecuencia">${opciones}</select></label>
      <label>Cuota por persona (pesos)
        <input id="cuota" type="number" inputmode="numeric" min="1" max="${LIMITES.maxCuota}" step="1" value="${esc(tanda.cuota)}"></label>
      <label>Fecha de pago de la primera ronda
        <input id="inicio" type="date" value="${esc(tanda.inicio)}"></label>
      <label>Tope del pozo por ronda (opcional)
        <input id="tope" type="number" inputmode="numeric" min="1" max="${LIMITES.maxTope}" step="1" placeholder="Sin tope" value="${esc(tanda.tope ?? "")}"></label>
      <label>Días que tarda en llegar el pedido
        <input id="envio" type="number" inputmode="numeric" min="0" max="${LIMITES.maxEnvio}" step="1" value="${esc(tanda.dias_envio)}"></label>
    </div>

    <div class="tarjeta pad">
      <h2>Depósitos e invitación</h2>
      <p class="tenue izq">Tu CLABE interbancaria sirve para recibir transferencias SPEI desde cualquier banco o fintech (Nu, BBVA, Mercado Pago, etc.).</p>
      <label>Tu nombre como organizador
        <input id="organizador" type="text" maxlength="60" placeholder="Ej. Braulio Manzano" value="${esc(tanda.organizador_nombre ?? "")}"></label>
      <label>Banco o cuenta
        <input id="banco" type="text" list="lista-bancos" maxlength="40" placeholder="Ej. Nu, BBVA, Mercado Pago" value="${esc(tanda.banco ?? "")}"></label>
      <datalist id="lista-bancos">
        <option value="Nu"></option>
        <option value="BBVA"></option>
        <option value="Mercado Pago"></option>
        <option value="Banorte"></option>
        <option value="Santander"></option>
        <option value="Banamex"></option>
        <option value="Spin by OXXO"></option>
        <option value="Hey Banco"></option>
      </datalist>
      <label>CLABE interbancaria (18 dígitos)
        <input id="clabe" type="text" inputmode="numeric" maxlength="24" placeholder="18 dígitos" value="${esc(formatoClabe(tanda.clabe ?? ""))}"></label>
      <label>Titular de la cuenta
        <input id="titular" type="text" maxlength="80" placeholder="Nombre completo del titular" value="${esc(tanda.titular ?? "")}"></label>
      <p class="tenue izq" id="estado">${esc(etiquetaFrecuencia(tanda.frecuencia).nota)} Los cambios se guardan solos.</p>
    </div>

    ${codigo ? `
    <div class="tarjeta pad">
      <h2>Código para participantes</h2>
      <p class="tenue izq">Comparte este código para que entren al apartado <b>Participo</b>, vean tu CLABE y registren sus depósitos.</p>
      <div class="caja-codigo">
        <span class="codigo-valor" id="codigo-tanda">${esc(codigo)}</span>
        <button type="button" id="copiar-codigo">Copiar</button>
      </div>
      <a class="enlace" style="margin:10px 0 0" target="_blank" rel="noopener"
        href="https://wa.me/?text=${encodeURIComponent(textoInvitacion)}">Enviar código por WhatsApp</a>
    </div>` : ""}`;

  contenedor.onclick = (e) => {
    if (e.target.closest("#copiar-codigo") && codigo) {
      copiarTexto(codigo, "Código copiado");
    }
  };

  contenedor.onchange = async () => {
    const estado = contenedor.querySelector("#estado");
    const frecuencia = validarFrecuencia(contenedor.querySelector("#frecuencia").value);
    const cuota = validarCuota(contenedor.querySelector("#cuota").value);
    const inicio = validarFecha(contenedor.querySelector("#inicio").value);
    const tope = validarTope(contenedor.querySelector("#tope").value);
    const envio = validarEnvio(contenedor.querySelector("#envio").value);
    const organizador = validarTextoOpcional(contenedor.querySelector("#organizador").value, 60, "El nombre del organizador");
    const banco = validarTextoOpcional(contenedor.querySelector("#banco").value, 40, "El banco");
    const clabe = validarClabe(contenedor.querySelector("#clabe").value);
    const titular = validarTextoOpcional(contenedor.querySelector("#titular").value, 80, "El titular");

    const mal = [frecuencia, cuota, inicio, tope, envio, organizador, banco, clabe, titular].find((v) => !v.ok);
    if (mal) {
      estado.textContent = mal.mensaje + " No se guardó.";
      return;
    }

    if (clabe.valor) {
      contenedor.querySelector("#clabe").value = formatoClabe(clabe.valor);
    }

    const cambios = {
      frecuencia: frecuencia.valor,
      cuota: cuota.valor,
      inicio: inicio.valor,
      tope: tope.valor,
      dias_envio: envio.valor,
      organizador_nombre: organizador.valor,
      banco: banco.valor,
      clabe: clabe.valor,
      titular: titular.valor,
    };
    try {
      await actualizarTanda(tanda.id, cambios);
      Object.assign(tanda, cambios); // las otras pantallas ven los valores nuevos
      estado.textContent = "Guardado. " + etiquetaFrecuencia(tanda.frecuencia).nota;
    } catch (err) {
      estado.textContent = "No se pudo guardar: " + err.message;
    }
  };
}
