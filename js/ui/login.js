// Pantalla de inicio de sesión, con pausa después de varios intentos fallidos.
import { iniciarSesion } from "../api/cliente.js";

const MAX_FALLOS = 5;
let fallos = 0;
let bloqueadoHasta = 0;

export function mostrarLogin(contenedor, alEntrar) {
  contenedor.innerHTML = `
    <form class="tarjeta pad" id="form-login">
      <h2>Entrar</h2>
      <label>Correo<input id="email" type="email" required autocomplete="username" maxlength="254"></label>
      <label>Contraseña<input id="pass" type="password" required autocomplete="current-password" maxlength="200"></label>
      <p class="error" id="error" role="alert"></p>
      <button class="primario" id="entrar">Entrar</button>
    </form>`;

  contenedor.querySelector("#form-login").onsubmit = async (e) => {
    e.preventDefault();
    const boton = contenedor.querySelector("#entrar");
    const error = contenedor.querySelector("#error");

    const espera = Math.ceil((bloqueadoHasta - Date.now()) / 1000);
    if (espera > 0) {
      error.textContent = `Demasiados intentos. Espera ${espera} segundos.`;
      return;
    }

    error.textContent = "";
    boton.disabled = true;
    boton.textContent = "Entrando…";
    try {
      await iniciarSesion(contenedor.querySelector("#email").value.trim(), contenedor.querySelector("#pass").value);
      fallos = 0;
      await alEntrar();
    } catch (err) {
      if (err.tipo === "credenciales") {
        fallos += 1;
        if (fallos >= MAX_FALLOS) {
          // 30 s, 60 s, 120 s... hasta 8 minutos
          bloqueadoHasta = Date.now() + 30_000 * 2 ** Math.min(fallos - MAX_FALLOS, 4);
        }
      }
      error.textContent = err.message;
      boton.disabled = false;
      boton.textContent = "Entrar";
    }
  };
}