// Pantalla Ajustes: datos de la tanda (con validación) y cuenta.
import { actualizarTanda } from "../api/tandas.js";
import { obtenerUsuario, eliminarCuenta } from "../api/cliente.js";
import { validarCuota, validarEnvio, validarFecha, validarFrecuencia, validarTope, LIMITES } from "../logica/validaciones.js";
import { FRECUENCIAS, etiquetaFrecuencia } from "../logica/rondas.js";
import { esc, pedirTexto, notificar } from "../util.js";

export async function pantallaAjustes(contenedor, tanda, ctx) {
  let correo = "";
  try {
    correo = (await obtenerUsuario()).email ?? "";
  } catch {
    // sin conexión: la sección de cuenta se muestra sin correo
  }

  const opciones = Object.entries(FRECUENCIAS)
    .map(([clave, f]) => `<option value="${clave}" ${clave === (tanda.frecuencia ?? "quincenal") ? "selected" : ""}>${f.nombre}</option>`)
    .join("");

  contenedor.innerHTML = `
    <div class="tarjeta pad">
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
      <p class="tenue izq" id="estado">${esc(etiquetaFrecuencia(tanda.frecuencia).nota)} Los cambios se guardan solos.</p>
    </div>
    <div class="tarjeta pad">
      <h2>Cuenta</h2>
      <p class="tenue izq">${esc(correo)}</p>
      <div class="acciones acciones-tanda">
        <a class="btn-texto" href="privacidad.html">Política de privacidad</a>
        <button class="peligro" id="eliminar-cuenta">Eliminar mi cuenta</button>
      </div>
    </div>`;

  contenedor.onchange = async () => {
    const estado = contenedor.querySelector("#estado");
    const frecuencia = validarFrecuencia(contenedor.querySelector("#frecuencia").value);
    const cuota = validarCuota(contenedor.querySelector("#cuota").value);
    const inicio = validarFecha(contenedor.querySelector("#inicio").value);
    const tope = validarTope(contenedor.querySelector("#tope").value);
    const envio = validarEnvio(contenedor.querySelector("#envio").value);

    const mal = [frecuencia, cuota, inicio, tope, envio].find((v) => !v.ok);
    if (mal) {
      estado.textContent = mal.mensaje + " No se guardó.";
      return;
    }

    const cambios = {
      frecuencia: frecuencia.valor,
      cuota: cuota.valor,
      inicio: inicio.valor,
      tope: tope.valor,
      dias_envio: envio.valor,
    };
    try {
      await actualizarTanda(tanda.id, cambios);
      Object.assign(tanda, cambios); // las otras pantallas ven los valores nuevos
      estado.textContent = "Guardado. " + etiquetaFrecuencia(tanda.frecuencia).nota;
    } catch (err) {
      estado.textContent = "No se pudo guardar: " + err.message;
    }
  };

  contenedor.onclick = async (e) => {
    if (!e.target.closest("#eliminar-cuenta")) return;
    const texto = await pedirTexto({
      titulo: "Eliminar mi cuenta",
      mensaje: "Se borrarán tu cuenta y todas tus tandas, personas y pagos. No se puede deshacer. Escribe ELIMINAR para confirmar.",
      placeholder: "ELIMINAR",
      textoAceptar: "Eliminar cuenta",
    });
    if (texto === null) return;
    if (texto.trim().toUpperCase() !== "ELIMINAR") return notificar("No se eliminó: la palabra no coincide.");
    try {
      await eliminarCuenta();
      notificar("Tu cuenta fue eliminada");
      ctx.salir(); // vuelve a la pantalla de acceso
    } catch (err) {
      notificar("No se pudo eliminar: " + err.message);
    }
  };
}