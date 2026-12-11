// Red de seguridad: si la app no arranca (por ejemplo un import roto),
// avisa con el error en vez de quedarse en blanco.
window.appLista = false;
var errores = [];

window.addEventListener("error", function (e) {
  console.error("Error global:", e.message, e.filename, e.lineno);
  errores.push(e.message);
});

window.addEventListener("unhandledrejection", function (e) {
  console.error("Promesa rechazada:", e.reason);
  errores.push(String((e.reason && e.reason.message) || e.reason));
});

setTimeout(function () {
  if (window.appLista) return;
  var vista = document.getElementById("vista");
  vista.innerHTML =
    '<div class="tarjeta pad"><h2>No se pudo cargar la app</h2><p class="error" id="fallo"></p><button class="primario" id="reintentar-inicio">Reintentar</button></div>';
  document.getElementById("fallo").textContent = errores[0] || "Tardó demasiado en iniciar.";
  document.getElementById("reintentar-inicio").addEventListener("click", function () {
    location.reload();
  });
}, 12000);
