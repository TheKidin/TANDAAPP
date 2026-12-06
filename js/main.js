// Punto de entrada: decide si mostrar el login o la app, y arma la navegación.
import { restaurarSesion, cerrarSesion } from "./api/cliente.js";
import { obtenerTanda } from "./api/tandas.js";
import { mostrarLogin } from "./ui/login.js";
import { pantallaRondas } from "./ui/rondas.js";
import { pantallaPersonas } from "./ui/personas.js";
import { pantallaAjustes } from "./ui/ajustes.js";
import { cargando, mostrarError } from "./util.js";

// Registro de pantallas: para agregar una nueva, solo se suma una entrada aquí.
const PANTALLAS = [
  { id: "rondas", titulo: "Rondas", mostrar: pantallaRondas,
    icono: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>' },
  { id: "personas", titulo: "Personas", mostrar: pantallaPersonas,
    icono: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 4.8a3.5 3.5 0 010 6.4M18 14.4c2.2.6 3.5 2.4 3.5 5.6"/>' },
  { id: "ajustes", titulo: "Ajustes", mostrar: pantallaAjustes,
    icono: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>' },
];

const vista = document.getElementById("vista");
const nav = document.getElementById("nav");
const salir = document.getElementById("salir");
let tanda = null;

async function ir(pantalla) {
  // Cada pantalla pone sus propios eventos; aquí se limpian los de la anterior.
  vista.onclick = vista.onsubmit = vista.onchange = null;
  nav.querySelectorAll("button").forEach((b) => {
    if (b.dataset.id === pantalla.id) b.setAttribute("aria-current", "page");
    else b.removeAttribute("aria-current");
  });
  cargando(vista);
  try {
    await pantalla.mostrar(vista, tanda);
  } catch (err) {
    mostrarError(vista, err.message, () => ir(pantalla));
  }
}

function armarNav() {
  nav.innerHTML = PANTALLAS.map((p) => `
    <button data-id="${p.id}">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">${p.icono}</svg>
      ${p.titulo}
    </button>`).join("");
  nav.onclick = (e) => {
    const b = e.target.closest("button[data-id]");
    if (b) ir(PANTALLAS.find((p) => p.id === b.dataset.id));
  };
}

async function iniciar() {
  window.appLista = true;   // avisa a la red de seguridad del index.html que los módulos sí cargaron
  nav.hidden = true;
  salir.hidden = true;
  cargando(vista);
  try {
    if (!(await restaurarSesion())) return mostrarLogin(vista, iniciar);
    tanda = await obtenerTanda();
  } catch (err) {
    return mostrarError(vista, "No se pudo cargar la tanda: " + err.message, iniciar);
  }
  armarNav();
  nav.hidden = false;
  salir.hidden = false;
  ir(PANTALLAS[0]);
}

salir.onclick = async () => { await cerrarSesion(); iniciar(); };

iniciar();