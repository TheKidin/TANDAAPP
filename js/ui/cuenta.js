// Pantalla Cuenta: datos del usuario, cambio de contraseña, privacidad y eliminación de cuenta.
import { obtenerUsuario, cambiarPassword, eliminarCuenta } from "../api/cliente.js";
import { validarPassword } from "../logica/validaciones.js";
import { esc, inicialDe, pedirTexto, notificar } from "../util.js";

function formatoFechaCuenta(iso) {
  if (!iso) return "";
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return "";
  return fecha.toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" });
}

export async function pantallaCuenta(contenedor, _tanda, ctx) {
  let usuario = ctx.usuario ?? null;
  let sinConexion = false;
  try {
    usuario = await obtenerUsuario();
    ctx.usuario = usuario;
  } catch {
    sinConexion = !usuario;
  }

  const correo = usuario?.email ?? "";
  const inicial = inicialDe(correo);
  const registro = formatoFechaCuenta(usuario?.created_at);
  const totalTandas = ctx.tandas?.length ?? 0;

  contenedor.innerHTML = `
    <button type="button" class="texto" id="cuenta-volver" style="margin-bottom:8px">← Volver</button>
    <div class="tarjeta pad">
      <div class="cuenta-perfil">
        <div class="avatar-grande" aria-hidden="true">${esc(inicial)}</div>
        <div class="cuenta-datos">
          <div class="cuenta-correo">${correo ? esc(correo) : "Sin conexión"}</div>
          <p class="tenue">${registro ? `Cuenta creada el ${esc(registro)} · ` : ""}${totalTandas} ${totalTandas === 1 ? "tanda" : "tandas"}</p>
          ${sinConexion ? '<p class="tenue">Conéctate a internet para actualizar tus datos.</p>' : ""}
        </div>
      </div>
    </div>

    <form class="tarjeta pad" id="form-pass">
      <h2>Cambiar contraseña</h2>
      <label>Contraseña nueva (mínimo 10, con letras y números)
        <input id="nueva-pass" type="password" autocomplete="new-password" minlength="10" maxlength="72" required>
      </label>
      <label>Repite la contraseña nueva
        <input id="nueva-pass2" type="password" autocomplete="new-password" maxlength="72" required>
      </label>
      <p class="error" id="error-pass" role="alert"></p>
      <button class="primario" id="guardar-pass">Guardar contraseña</button>
    </form>

    <div class="tarjeta pad">
      <h2>Privacidad y acceso</h2>
      <p class="tenue izq">Consulta cómo manejamos tus datos o cierra tu sesión en este dispositivo.</p>
      <div class="acciones acciones-tanda">
        <a class="btn-texto" href="privacidad.html">Política de privacidad</a>
        <button type="button" id="cuenta-salir">Cerrar sesión</button>
        <button type="button" class="peligro" id="eliminar-cuenta">Eliminar mi cuenta</button>
      </div>
    </div>`;

  contenedor.onsubmit = async (e) => {
    if (e.target.id !== "form-pass") return;
    e.preventDefault();
    const error = contenedor.querySelector("#error-pass");
    const boton = contenedor.querySelector("#guardar-pass");
    const p1 = contenedor.querySelector("#nueva-pass").value;
    const p2 = contenedor.querySelector("#nueva-pass2").value;
    error.textContent = "";

    const validacion = validarPassword(p1);
    if (!validacion.ok) {
      error.textContent = validacion.mensaje;
      return;
    }
    if (p1 !== p2) {
      error.textContent = "Las contraseñas no coinciden.";
      return;
    }

    boton.disabled = true;
    boton.textContent = "Guardando…";
    try {
      await cambiarPassword(p1);
      e.target.reset();
      notificar("Contraseña actualizada");
    } catch (err) {
      error.textContent = err.message;
    } finally {
      boton.disabled = false;
      boton.textContent = "Guardar contraseña";
    }
  };

  contenedor.onclick = async (e) => {
    if (e.target.closest("#cuenta-volver")) {
      ctx.volver();
      return;
    }
    if (e.target.closest("#cuenta-salir")) {
      ctx.salir();
      return;
    }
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
      ctx.salir();
    } catch (err) {
      notificar("No se pudo eliminar: " + err.message);
    }
  };
}
