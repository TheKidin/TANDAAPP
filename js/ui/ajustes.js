// Pantalla Ajustes: cuota, fecha de inicio y días de envío (con validación).
import { actualizarTanda } from "../api/tandas.js";
import { validarCuota, validarEnvio, validarFecha, LIMITES } from "../logica/validaciones.js";
import { esc } from "../util.js";

export async function pantallaAjustes(contenedor, tanda) {
  contenedor.innerHTML = `
    <div class="tarjeta pad">
      <label>Cuota por quincena (pesos)
        <input id="cuota" type="number" inputmode="numeric" min="1" max="${LIMITES.maxCuota}" step="1" value="${esc(tanda.cuota)}"></label>
      <label>Fecha de pago de la primera ronda
        <input id="inicio" type="date" value="${esc(tanda.inicio)}"></label>
      <label>Días que tarda en llegar el pedido
        <input id="envio" type="number" inputmode="numeric" min="0" max="${LIMITES.maxEnvio}" step="1" value="${esc(tanda.dias_envio)}"></label>
      <p class="tenue" id="estado">Las rondas siguen las quincenas del 15 y del último día del mes. Los cambios se guardan solos.</p>
    </div>`;

  contenedor.onchange = async () => {
    const estado = contenedor.querySelector("#estado");
    const cuota = validarCuota(contenedor.querySelector("#cuota").value);
    const inicio = validarFecha(contenedor.querySelector("#inicio").value);
    const envio = validarEnvio(contenedor.querySelector("#envio").value);

    const mal = [cuota, inicio, envio].find((v) => !v.ok);
    if (mal) {
      estado.textContent = mal.mensaje + " No se guardó.";
      return;
    }

    const cambios = { cuota: cuota.valor, inicio: inicio.valor, dias_envio: envio.valor };
    try {
      await actualizarTanda(tanda.id, cambios);
      Object.assign(tanda, cambios); // las otras pantallas ven los valores nuevos
      estado.textContent = "Guardado.";
    } catch (err) {
      estado.textContent = "No se pudo guardar: " + err.message;
    }
  };
}