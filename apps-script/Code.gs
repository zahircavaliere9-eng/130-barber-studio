/**
 * Reservas de 130 Barber Studio, en Google Apps Script (gratis).
 *
 * Instalación (una sola vez):
 *   1. En script.google.com crea un proyecto y pega este archivo.
 *   2. Elige la función "configurar" y dale Ejecutar. Acepta los permisos.
 *      Crea un calendario y una hoja de Google con el nombre del negocio.
 *   3. Implementar > Nueva implementación > Aplicación web.
 *      Ejecutar como: Yo. Quién tiene acceso: Cualquier persona.
 *   4. Copia la URL que termina en /exec y ponla en BOOKING_URL (js/script.js).
 *
 * El barbero puede bloquear horas creando un evento en el calendario
 * (por ejemplo "Almuerzo"). Un evento de todo el día bloquea el día completo.
 * Para cancelar una cita, se borra el evento del calendario.
 */

// ===== Datos del negocio (deben coincidir con js/script.js) =====
var NEGOCIO = "130 Barber Studio";
var BARBEROS = ["Yomeury"];
var SERVICIOS = ["Corte difuminado", "Corte con tijeras", "Arreglo de barba", "Corte y barba", "Coloración capilar"];
var HORARIO = {0: null, 1: [570, 1140], 2: [570, 1140], 3: [570, 1140], 4: [570, 1140], 5: [570, 1260], 6: [570, 1260]};
var DURACION = 30;              // minutos por cita
var DIAS_ADELANTE = 14;         // hasta cuántos días se puede reservar
var MAX_CITAS_POR_TELEFONO = 2; // citas futuras por número, para evitar abusos
var TZ = "America/Santo_Domingo";
var OFFSET = "-04:00";          // RD no cambia la hora en verano

// ===== Instalación =====
function configurar() {
  var props = PropertiesService.getScriptProperties();
  if (!props.getProperty("CAL_ID")) {
    var cal = CalendarApp.createCalendar("Reservas " + NEGOCIO, {timeZone: TZ});
    props.setProperty("CAL_ID", cal.getId());
  }
  if (!props.getProperty("SHEET_ID")) {
    var ss = SpreadsheetApp.create("Reservas " + NEGOCIO);
    var hoja = ss.getSheets()[0];
    hoja.appendRow(["Registrada", "Día", "Hora", "Servicio", "Barbero", "Cliente", "Teléfono"]);
    hoja.setFrozenRows(1);
    props.setProperty("SHEET_ID", ss.getId());
  }
  Logger.log("Listo: calendario y hoja creados. Ahora haz la implementación como aplicación web.");
}

// ===== Entrada: consultar horas libres =====
function doGet(e) {
  try {
    var p = (e && e.parameter) || {};
    if (p.accion !== "horas") return json({ok: true, servicio: NEGOCIO});
    var dia = String(p.dia || "");
    if (!diaValido(dia)) return json({ok: false, error: "dia"});
    var barbero = BARBEROS.indexOf(p.barbero) > -1 ? p.barbero : "";
    var libres = horasLibres(dia, eventosDelDia(dia), barbero, hoyRD(), minutosAhoraRD());
    return json({ok: true, horas: libres.map(function (x) { return x.min; })});
  } catch (err) {
    console.error(err);
    return json({ok: false, error: "servidor"});
  }
}

// ===== Entrada: hacer una reserva =====
function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    var d = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    if (d.web) return json({ok: false, error: "datos"});              // trampa para robots
    var servicio = SERVICIOS.indexOf(d.servicio) > -1 ? d.servicio : null;
    var barbero = BARBEROS.indexOf(d.barbero) > -1 ? d.barbero : "";
    var dia = String(d.dia || "");
    var min = Number(d.min);
    var nombre = limpiar(d.nombre).slice(0, 40);
    var tel = telefonoRD(d.telefono);
    if (!servicio || !diaValido(dia) || !(min >= 0 && min < 1440 && min % DURACION === 0) || nombre.length < 2 || !tel) {
      return json({ok: false, error: "datos"});
    }

    lock.waitLock(15000);  // una reserva a la vez, para que nadie tome la misma hora
    var cal = calendario();
    if (citasFuturas(cal, tel) >= MAX_CITAS_POR_TELEFONO) return json({ok: false, error: "limite"});
    var libres = horasLibres(dia, eventosDelDia(dia), barbero, hoyRD(), minutosAhoraRD());
    var hueco = null;
    for (var i = 0; i < libres.length; i++) if (libres[i].min === min) { hueco = libres[i]; break; }
    if (!hueco) return json({ok: false, error: "ocupada"});

    var ev = cal.createEvent(servicio + " · " + nombre, fecha(dia, min), fecha(dia, min + DURACION), {
      description: "Cliente: " + nombre + "\nTeléfono: " + tel + "\nServicio: " + servicio +
                   "\nBarbero: " + hueco.barbero + "\n\nReservada desde la página web."
    });
    ev.setTag("barbero", hueco.barbero);
    ev.setTag("telefono", tel);
    ev.addPopupReminder(30);

    SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty("SHEET_ID")).getSheets()[0]
      .appendRow([new Date(), dia, hora12(min), servicio, hueco.barbero, celda(nombre), celda(tel)]);
    return json({ok: true, barbero: hueco.barbero, dia: dia, min: min});
  } catch (err) {
    console.error(err);
    return json({ok: false, error: "servidor"});
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}

// ===== Lógica de horarios (no depende de Google) =====
// eventos: [{ini, fin, barbero}] en minutos desde la medianoche; barbero "" = bloquea a todos
function horasLibres(dia, eventos, barbero, hoy, ahora) {
  var h = HORARIO[diaSemana(dia)];
  if (!h) return [];
  var lista = barbero ? [barbero] : BARBEROS;
  var libres = [];
  for (var m = h[0]; m + DURACION <= h[1]; m += DURACION) {
    if (dia === hoy && m <= ahora) continue;
    for (var i = 0; i < lista.length; i++) {
      if (estaLibre(eventos, lista[i], m)) { libres.push({min: m, barbero: lista[i]}); break; }
    }
  }
  return libres;
}
function estaLibre(eventos, b, m) {
  return !eventos.some(function (e) {
    return (e.barbero === "" || e.barbero === b) && e.ini < m + DURACION && e.fin > m;
  });
}
function diaValido(dia) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dia) || isNaN(Date.parse(dia + "T00:00:00Z"))) return false;
  var n = Math.round((Date.parse(dia + "T00:00:00Z") - Date.parse(hoyRD() + "T00:00:00Z")) / 86400000);
  return n >= 0 && n < DIAS_ADELANTE;
}
function diaSemana(dia) { return new Date(dia + "T12:00:00Z").getUTCDay(); }
function telefonoRD(t) {
  var s = String(t || "").replace(/\D/g, "");
  if (s.length === 10) s = "1" + s;
  if (!/^1(809|829|849)\d{7}$/.test(s)) return null;
  return "+1 " + s.slice(1, 4) + " " + s.slice(4, 7) + " " + s.slice(7);
}
function limpiar(t) { return String(t || "").replace(/[<>\u0000-\u001f]/g, "").replace(/\s+/g, " ").trim(); }
function celda(t) { return /^[=+\-@]/.test(t) ? "'" + t : t; }  // que la hoja no lo tome como fórmula
function hora12(m) { var h = Math.floor(m / 60), x = h % 12 || 12; return x + ":" + pad(m % 60) + " " + (h >= 12 ? "PM" : "AM"); }
function pad(n) { return (n < 10 ? "0" : "") + n; }

// ===== Ayudantes de Google =====
function calendario() { return CalendarApp.getCalendarById(PropertiesService.getScriptProperties().getProperty("CAL_ID")); }
function fecha(dia, min) { return new Date(dia + "T" + pad(Math.floor(min / 60)) + ":" + pad(min % 60) + ":00" + OFFSET); }
function hoyRD() { return Utilities.formatDate(new Date(), TZ, "yyyy-MM-dd"); }
function minutosAhoraRD() { var s = Utilities.formatDate(new Date(), TZ, "HH:mm").split(":"); return Number(s[0]) * 60 + Number(s[1]); }
function eventosDelDia(dia) {
  var ini = fecha(dia, 0);
  return calendario().getEvents(ini, fecha(dia, 1440)).map(function (ev) {
    return {
      ini: (ev.getStartTime().getTime() - ini.getTime()) / 60000,
      fin: (ev.getEndTime().getTime() - ini.getTime()) / 60000,
      barbero: ev.getTag("barbero") || ""
    };
  });
}
function citasFuturas(cal, tel) {
  var ahora = new Date(), hasta = new Date(ahora.getTime() + DIAS_ADELANTE * 86400000);
  return cal.getEvents(ahora, hasta).filter(function (ev) { return ev.getTag("telefono") === tel; }).length;
}
function json(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
