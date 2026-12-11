// Acceso: entrar, crear cuenta, confirmar el correo con un código y recuperar la contraseña.
import { iniciarSesion, registrar, verificarCodigo, reenviarCodigo, pedirRecuperacion, cambiarPassword } from "../api/cliente.js";
import { validarCorreo, validarPassword } from "../logica/validaciones.js";
import { esc, notificar } from "../util.js";

const MAX_FALLOS = 5;
let fallos = 0;
let bloqueadoHasta = 0;

const TITULOS = {
  entrar: "Entrar",
  registro: "Crear cuenta",
  "codigo-registro": "Confirma tu correo",
  recuperar: "Recuperar contraseña",
  "codigo-recuperar": "Nueva contraseña",
};
const BOTONES = {
  entrar: "Entrar",
  registro: "Crear cuenta",
  "codigo-registro": "Confirmar",
  recuperar: "Enviar código",
  "codigo-recuperar": "Cambiar contraseña",
};

export function mostrarLogin(contenedor, alEntrar) {
  let modo = "entrar";
  let correo = "";

  const campo = (id, etiqueta, tipo, atributos = "") =>
    `<label>${etiqueta}<input id="${id}" type="${tipo}" required ${atributos}></label>`;

  function cuerpo() {
    const email = campo("email", "Correo", "email", 'autocomplete="username" maxlength="254"');
    const codigo = campo("codigo", "Código del correo", "text", 'inputmode="numeric" autocomplete="one-time-code" maxlength="10"');
    const nuevas =
      campo("pass", "Contraseña nueva (mínimo 10, con letras y números)", "password", 'autocomplete="new-password" minlength="10" maxlength="72"') +
      campo("pass2", "Repite la contraseña", "password", 'autocomplete="new-password" maxlength="72"');
    switch (modo) {
      case "entrar":
        return email + campo("pass", "Contraseña", "password", 'autocomplete="current-password" maxlength="200"');
      case "registro":
        return email + nuevas +
          '<label class="check"><input type="checkbox" id="acepto" required> Acepto la <a href="privacidad.html">política de privacidad</a></label>';
      case "codigo-registro":
        return `<p class="tenue izq">Te enviamos un código a ${esc(correo)}. Escríbelo aquí.</p>` + codigo;
      case "recuperar":
        return email;
      default:
        return `<p class="tenue izq">Te enviamos un código a ${esc(correo)}.</p>` + codigo + nuevas;
    }
  }

  function enlaces() {
    const boton = (ir, texto) => `<button type="button" class="texto" data-ir="${ir}">${texto}</button>`;
    switch (modo) {
      case "entrar":
        return boton("registro", "Crear cuenta") + boton("recuperar", "Olvidé mi contraseña");
      case "codigo-registro":
      case "codigo-recuperar":
        return '<button type="button" class="texto" data-reenviar="1">Reenviar código</button>' + boton("entrar", "Volver");
      default:
        return boton("entrar", "Ya tengo cuenta");
    }
  }

  async function enviar(e) {
    e.preventDefault();
    const valor = (id) => contenedor.querySelector("#" + id)?.value ?? "";
    const error = contenedor.querySelector("#error");
    const boton = contenedor.querySelector("#enviar");
    const etiqueta = boton.textContent;
    error.textContent = "";

    if (modo === "entrar") {
      const espera = Math.ceil((bloqueadoHasta - Date.now()) / 1000);
      if (espera > 0) {
        error.textContent = `Demasiados intentos. Espera ${espera} segundos.`;
        return;
      }
    }

    const revisarContraseñas = () => {
      const p = validarPassword(valor("pass"));
      if (!p.ok) throw new Error(p.mensaje);
      if (valor("pass") !== valor("pass2")) throw new Error("Las contraseñas no coinciden.");
      if (modo === "registro" && !contenedor.querySelector("#acepto").checked) {
        throw new Error("Debes aceptar la política de privacidad.");
      }
    };

    boton.disabled = true;
    boton.textContent = "Un momento…";
    try {
      if (modo === "entrar") {
        await iniciarSesion(valor("email").trim(), valor("pass"));
        fallos = 0;
        await alEntrar();
      } else if (modo === "registro" || modo === "recuperar") {
        const c = validarCorreo(valor("email"));
        if (!c.ok) throw new Error(c.mensaje);
        if (modo === "registro") {
          revisarContraseñas();
          correo = c.valor;
          const r = await registrar(correo, valor("pass"));
          if (r.sesion) return await alEntrar();
          modo = "codigo-registro";
        } else {
          correo = c.valor;
          await pedirRecuperacion(correo);
          modo = "codigo-recuperar";
        }
        pintar();
      } else if (modo === "codigo-registro") {
        await verificarCodigo(correo, valor("codigo").trim(), "signup");
        await alEntrar();
      } else {
        revisarContraseñas();
        await verificarCodigo(correo, valor("codigo").trim(), "recovery");
        await cambiarPassword(valor("pass"));
        await alEntrar();
      }
    } catch (err) {
      if (modo === "entrar" && err.tipo === "credenciales") {
        fallos += 1;
        if (fallos >= MAX_FALLOS) {
          // 30 s, 60 s, 120 s... hasta 8 minutos
          bloqueadoHasta = Date.now() + 30_000 * 2 ** Math.min(fallos - MAX_FALLOS, 4);
        }
      }
      error.textContent = err.message;
      boton.disabled = false;
      boton.textContent = etiqueta;
    }
  }

  function pintar() {
    contenedor.innerHTML = `
      <form class="tarjeta pad" id="form-acceso">
        <h2>${TITULOS[modo]}</h2>
        ${cuerpo()}
        <p class="error" id="error" role="alert"></p>
        <button class="primario" id="enviar">${BOTONES[modo]}</button>
        <div class="enlaces">${enlaces()}</div>
      </form>`;
    contenedor.querySelector("#form-acceso").onsubmit = enviar;
    contenedor.onclick = async (e) => {
      const ir = e.target.closest("[data-ir]");
      if (ir) {
        modo = ir.dataset.ir;
        pintar();
        return;
      }
      if (e.target.closest("[data-reenviar]")) {
        try {
          if (modo === "codigo-registro") await reenviarCodigo(correo);
          else await pedirRecuperacion(correo);
          notificar("Te enviamos un código nuevo");
        } catch (err) {
          contenedor.querySelector("#error").textContent = err.message;
        }
      }
    };
  }

  pintar();
}