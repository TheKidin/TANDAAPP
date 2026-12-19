// Punto de entrada: decide si mostrar el login o la app, y arma la navegación.
import { restaurarSesion, cerrarSesion, obtenerUsuario } from "./api/cliente.js";
import * as repoTandas from "./api/tandas.js";
import { proximaQuincena } from "./logica/rondas.js";
import { mostrarLogin } from "./ui/login.js";
import { pantallaTandas } from "./ui/tandas.js";
import { pantallaRondas } from "./ui/rondas.js";
import { pantallaPersonas } from "./ui/personas.js";
import { pantallaAjustes } from "./ui/ajustes.js";
import { pantallaParticipo } from "./ui/participo.js";
import { pantallaCuenta } from "./ui/cuenta.js";
import { cargando, mostrarError, inicialDe } from "./util.js";

// Registro de pantallas: para agregar una nueva, solo se suma una entrada aquí.
const PANTALLAS = [
  { id: "tandas", titulo: "Tandas", mostrar: pantallaTandas,
    icono: '<path d="M4 6h16M4 12h16M4 18h10"/>' },
  { id: "rondas", titulo: "Rondas", mostrar: pantallaRondas,
    icono: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>' },
  { id: "personas", titulo: "Personas", mostrar: pantallaPersonas,
    icono: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 4.8a3.5 3.5 0 010 6.4M18 14.4c2.2.6 3.5 2.4 3.5 5.6"/>' },
  { id: "participo", titulo: "Participo", mostrar: pantallaParticipo,
    icono: '<path d="M16 3h5v5M21 3l-7 7M8 21H3v-5M3 21l7-7"/>' },
  { id: "ajustes", titulo: "Ajustes", mostrar: pantallaAjustes,
    icono: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>' },
];
const PANTALLA_CUENTA = { id: "cuenta", titulo: "Cuenta", mostrar: pantallaCuenta };

const LLAVE_ACTUAL = "tanda.actual"; // solo guarda el id de la última tanda abierta

const vista = document.getElementById("vista");
const nav = document.getElementById("nav");
const salir = document.getElementById("salir");
const actual = document.getElementById("actual");
const menuPerfil = document.getElementById("menu-perfil");
const avatar = document.getElementById("avatar");
const desplegablePerfil = document.getElementById("desplegable-perfil");
const perfilCorreo = document.getElementById("perfil-correo");
let tanda = null;

function cerrarMenuPerfil() {
  desplegablePerfil.hidden = true;
  avatar.setAttribute("aria-expanded", "false");
}

function pintarPerfil(usuario) {
  const correo = usuario?.email ?? "";
  avatar.textContent = inicialDe(correo);
  perfilCorreo.textContent = correo || "Mi cuenta";
  perfilCorreo.hidden = !correo;
}

// Lo que las pantallas pueden usar para cambiar de tanda o de pantalla.
const ctx = {
  tandas: [],
  usuario: null,
  seleccionar(id, destino = "rondas") {
    tanda = ctx.tandas.find((t) => t.id === id) ?? ctx.tandas[0];
    try { localStorage.setItem(LLAVE_ACTUAL, tanda.id); } catch { /* sin almacenamiento */ }
    ctx.actualizarEncabezado();
    ir(PANTALLAS.find((p) => p.id === destino));
  },
  actualizarEncabezado() {
    actual.textContent = tanda ? tanda.nombre : "";
  },
};

async function ir(pantalla) {
  cerrarMenuPerfil();
  actual.textContent = pantalla.id === "participo"
    ? "Tandas donde participas"
    : pantalla.id === "cuenta"
      ? "Mi cuenta"
      : (tanda ? tanda.nombre : "");
  // Cada pantalla pone sus propios eventos; aquí se limpian los de la anterior.
  vista.onclick = vista.onsubmit = vista.onchange = null;
  nav.querySelectorAll("button").forEach((b) => {
    if (b.dataset.id === pantalla.id) b.setAttribute("aria-current", "page");
    else b.removeAttribute("aria-current");
  });
  cargando(vista);
  try {
    await pantalla.mostrar(vista, tanda, ctx);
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

avatar.onclick = () => {
  const abrir = desplegablePerfil.hidden;
  desplegablePerfil.hidden = !abrir;
  avatar.setAttribute("aria-expanded", String(abrir));
};

desplegablePerfil.onclick = (e) => {
  const accion = e.target.closest("button[data-perfil]")?.dataset.perfil;
  if (accion === "cuenta") ir(PANTALLA_CUENTA);
  else if (accion === "salir") ctx.salir();
};

document.addEventListener("click", (e) => {
  if (!desplegablePerfil.hidden && !menuPerfil.contains(e.target)) {
    cerrarMenuPerfil();
  }
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !desplegablePerfil.hidden) {
    cerrarMenuPerfil();
    avatar.focus();
  }
});

async function iniciar() {
  window.appLista = true;   // avisa a la red de seguridad del index.html que los módulos sí cargaron
  cerrarMenuPerfil();
  menuPerfil.hidden = true;
  nav.hidden = true;
  salir.hidden = true;
  actual.textContent = "";
  ctx.usuario = null;
  cargando(vista);
  try {
    if (!(await restaurarSesion())) return mostrarLogin(vista, iniciar);
    const [tandas, usuario] = await Promise.all([
      repoTandas.listar(),
      obtenerUsuario().catch(() => null),
    ]);
    ctx.tandas = tandas;
    ctx.usuario = usuario;
    if (!ctx.tandas.length) {
      ctx.tandas.push(await repoTandas.crear("Mi primera tanda", proximaQuincena()));
    }
  } catch (err) {
    return mostrarError(vista, "No se pudieron cargar las tandas: " + err.message, iniciar);
  }
  let guardada = null;
  try { guardada = localStorage.getItem(LLAVE_ACTUAL); } catch { /* sin almacenamiento */ }
  tanda = ctx.tandas.find((t) => t.id === guardada) ?? ctx.tandas[0];
  ctx.actualizarEncabezado();
  pintarPerfil(ctx.usuario);
  armarNav();
  menuPerfil.hidden = false;
  nav.hidden = false;
  salir.hidden = false;
  ir(PANTALLAS.find((p) => p.id === "rondas"));
}

ctx.salir = async () => {
  cerrarMenuPerfil();
  try { localStorage.removeItem(LLAVE_ACTUAL); } catch { /* sin almacenamiento */ }
  await cerrarSesion();
  iniciar();
};
salir.onclick = ctx.salir;

iniciar();
