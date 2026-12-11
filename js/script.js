(function(){
  var WA_NUMBER = "18292865051";
  // URL de Google Apps Script (termina en /exec). Vacía = la reserva se envía por WhatsApp.
  var BOOKING_URL = "https://script.google.com/macros/s/AKfycbzj9-pfsPFk6S27e8x19vBA3pAqlAMjQcxTBMN0_bFdacKeGAURzng_lWECBNCEcwMKfw/exec";
  var ADDRESS = "C. Cuba #130, Santiago";
  var IMG = {"local": "assets/local.jpg", "c1": "assets/c1.jpg", "c2": "assets/c2.jpg", "c4": "assets/c4.jpg", "antes": "assets/antes.jpg", "dsp": "assets/dsp.jpg", "logo": "assets/logo.jpg"};
  var SERVICES = [
    {n:"Corte difuminado", p:"RD$ 400"},
    {n:"Corte con tijeras", p:"RD$ 500"},
    {n:"Arreglo de barba", p:"RD$ 250"},
    {n:"Corte y barba", p:"RD$ 600"},
    {n:"Coloración capilar", p:"RD$ 1,500", from:true}
  ];
  var H = {0:null,1:[570,1140],2:[570,1140],3:[570,1140],4:[570,1140],5:[570,1260],6:[570,1260]};
  var DAYS_AHEAD = 14;
  var TZ = "America/Santo_Domingo", $ = function(id){ return document.getElementById(id); };

  // Hora actual en República Dominicana (no la del celular)
  var names = {Sun:0,Mon:1,Tue:2,Wed:3,Thu:4,Fri:5,Sat:6}, day = 0, mins = 0;
  try{
    var p = {}; new Intl.DateTimeFormat("en-US",{timeZone:TZ,weekday:"short",hour:"numeric",minute:"numeric",hour12:false}).formatToParts(new Date()).forEach(function(x){ p[x.type] = x.value; });
    day = names[p.weekday]; mins = (parseInt(p.hour,10)%24)*60 + parseInt(p.minute,10);
  }catch(err){ var n = new Date(); day = n.getDay(); mins = n.getHours()*60 + n.getMinutes(); }
  var today = new Intl.DateTimeFormat("en-CA",{timeZone:TZ}).format(new Date()).split("-").map(Number);

  $("hero").style.backgroundImage = "linear-gradient(rgba(0,0,0,.55),rgba(0,0,0,.88)), url('" + IMG.local + "')";
  $("logo").src = IMG.logo; $("img-before").src = IMG.antes; $("img-after").src = IMG.dsp;

  [["local","El local"],["c1","Degradado con diseño"],["c2","Degradado y moño"],["c4","Degradado y barba"]].forEach(function(x){
    var f = document.createElement("figure"), im = document.createElement("img"), c = document.createElement("figcaption");
    f.className = "shot"; im.src = IMG[x[0]]; im.alt = x[1]; im.loading = "lazy"; c.textContent = x[1];
    f.appendChild(im); f.appendChild(c); $("gallery").appendChild(f);
  });

  var list = $("services"), sel = $("f-svc");
  SERVICES.forEach(function(s, i){
    var b = document.createElement("button"); b.type = "button"; b.className = "svc"; b.dataset.i = i;
    b.innerHTML = '<span class="name"></span><span class="dots"></span><span class="price">' + (s.from ? "<small>desde</small> " : "") + s.p + "</span>";
    b.firstChild.textContent = s.n; list.appendChild(b);
    var o = document.createElement("option"); o.value = i; o.textContent = s.n + " (" + (s.from ? "desde " : "") + s.p + ")"; sel.appendChild(o);
  });
  function mark(){ list.querySelectorAll(".svc").forEach(function(b){ var on = b.dataset.i === sel.value; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); }); }
  list.addEventListener("click", function(e){
    var b = e.target.closest(".svc"); if(!b) return;
    sel.value = b.dataset.i; mark(); build(); $("reservar").scrollIntoView({behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"});
  });

  function fmt(m){ var h = Math.floor(m/60), mm = m%60, x = h%12 || 12; return x + ":" + (mm<10?"0":"") + mm + " " + (h>=12?"PM":"AM"); }
  function short(d, opt){ return d.toLocaleDateString("es-DO", Object.assign({timeZone:"UTC"}, opt)).replace(".", ""); }
  // Primera hora que todavía se puede reservar en un día (null si no queda ninguna)
  function firstSlot(h, isToday){
    if(!h) return null;
    var s = h[0]; if(isToday){ while(s <= mins) s += 30; }
    return s <= h[1] - 30 ? s : null;
  }

  // Botones de día: hoy y los próximos días, sin año
  var daysEl = $("f-days"), timesEl = $("f-times"), picked = null;
  for(var i = 0; i < DAYS_AHEAD; i++){
    var d = new Date(Date.UTC(today[0], today[1]-1, today[2]+i)), wd = d.getUTCDay();
    var top = i === 0 ? "Hoy" : i === 1 ? "Mañana" : short(d,{weekday:"short"});
    var closedToday = i === 0 && H[wd] && firstSlot(H[wd], true) === null;
    var lab = document.createElement("label"); lab.className = "chip";
    lab.innerHTML = '<input type="radio" name="day"><span><b></b></span>';
    var inp = lab.firstChild; inp.value = i; inp.disabled = !!closedToday;
    inp._date = d; inp._wd = wd; inp._today = i === 0;
    lab.querySelector("b").textContent = top;
    lab.lastChild.appendChild(document.createTextNode(short(d,{day:"numeric"}) + " " + short(d,{month:"short"})));
    if(closedToday){ lab.title = "Hoy ya cerró"; }
    daysEl.appendChild(lab);
  }

  var BOOKING = !!BOOKING_URL, req = 0;
  function barberVal(){ var b = $("f-bar").value; return b === "Cualquier barbero" ? "" : b; }
  function iso(){ return picked._date.toISOString().slice(0, 10); }
  function longDate(){ return picked._date.toLocaleDateString("es-DO",{timeZone:"UTC",weekday:"long",day:"numeric",month:"long"}); }
  function hint(t){ timesEl.innerHTML = ""; var p = document.createElement("p"); p.className = "hint"; p.textContent = t; timesEl.appendChild(p); }
  function addTime(m){
    var lab = document.createElement("label"); lab.className = "chip";
    lab.innerHTML = '<input type="radio" name="time"><span></span>';
    lab.firstChild.value = fmt(m); lab.firstChild.dataset.min = m; lab.lastChild.textContent = fmt(m);
    timesEl.appendChild(lab);
  }
  function fillTimes(){
    req++;
    if(!picked){ hint("Elige un día primero."); return; }
    var h = H[picked._wd];
    if(!h){ hint("Los domingos, consulta por WhatsApp."); return; }
    if(!BOOKING){ timesEl.innerHTML = ""; for(var m = firstSlot(h, picked._today); m <= h[1] - 30; m += 30){ addTime(m); } return; }
    // Modo reservas: preguntar a Google cuáles horas están libres
    var id = req;
    hint("Buscando horas libres…");
    fetch(BOOKING_URL + "?accion=horas&dia=" + iso() + "&barbero=" + encodeURIComponent(barberVal()))
      .then(function(r){ return r.json(); })
      .then(function(d){
        if(id !== req) return;
        if(!d.ok) throw new Error(d.error);
        if(!d.horas.length){ hint("No quedan horas libres este día. Prueba otro día."); return; }
        timesEl.innerHTML = ""; d.horas.forEach(addTime);
      })
      .catch(function(){ if(id === req) hint("No pudimos ver las horas libres. Intenta otra vez o escríbenos por WhatsApp."); });
  }
  function timeValue(){ var t = timesEl.querySelector("input:checked"); return t ? t.value : ""; }
  function message(){
    var s = SERVICES[sel.value], bar = $("f-bar").value, name = $("f-name").value.trim(), time = timeValue();
    var t = (name ? "Hola, soy " + name + ". Quiero reservar " : "Hola, quiero reservar ") + s.n.toLowerCase() + (bar === "Cualquier barbero" ? "" : " con " + bar);
    if(picked){ t += " el " + longDate(); }
    if(time){ t += " a las " + time; }
    return t + "." + (picked && !time ? " ¿Tienen disponibilidad?" : "");
  }
  function viaWhatsApp(){ return !BOOKING || (picked && !H[picked._wd]); }
  function build(){
    $("msg").textContent = message(); $("err").textContent = "";
    $("msg").hidden = !viaWhatsApp();
    if(BOOKING){ $("f-send").textContent = viaWhatsApp() ? "Consultar por WhatsApp" : "Reservar cita"; }
  }
  // "Añadir a mi calendario": Google Calendar en Android/PC, archivo .ics en iPhone
  var SLOT = 30, RD_OFFSET = 4; // República Dominicana = UTC-4 todo el año
  function stamp(y, mo, da, min, utc){
    var t = new Date(Date.UTC(y, mo - 1, da, 0, min + (utc ? RD_OFFSET * 60 : 0)));
    return t.toISOString().slice(0, 19).replace(/[-:]/g, "") + (utc ? "Z" : "");
  }
  function calendarLink(svc, dia, min, barbero){
    var p = dia.split("-").map(Number), title = svc + " en 130 Barber Studio" + (barbero ? " con " + barbero : "");
    var place = ADDRESS + ", República Dominicana", info = "Para cambiar o cancelar: https://wa.me/" + WA_NUMBER;
    if(/iPhone|iPad|iPod/.test(navigator.userAgent)){
      var ics = ["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//130 Barber Studio//Reservas//ES","BEGIN:VEVENT",
        "UID:" + dia + "-" + min + "-" + Date.now() + "@130barberstudio","DTSTAMP:" + new Date().toISOString().replace(/[-:]|\.\d{3}/g, ""),
        "DTSTART:" + stamp(p[0], p[1], p[2], min, true),"DTEND:" + stamp(p[0], p[1], p[2], min + SLOT, true),
        "SUMMARY:" + title,"LOCATION:" + place.replace(/,/g, "\\,"),"DESCRIPTION:" + info,
        "BEGIN:VALARM","TRIGGER:-PT1H","ACTION:DISPLAY","DESCRIPTION:" + title,"END:VALARM","END:VEVENT","END:VCALENDAR"].join("\r\n");
      return {href: "data:text/calendar;charset=utf-8," + encodeURIComponent(ics), download: "cita-130-barber-studio.ics"};
    }
    return {href: "https://calendar.google.com/calendar/render?action=TEMPLATE&text=" + encodeURIComponent(title) +
      "&dates=" + stamp(p[0], p[1], p[2], min) + "/" + stamp(p[0], p[1], p[2], min + SLOT) + "&ctz=" + TZ +
      "&location=" + encodeURIComponent(place) + "&details=" + encodeURIComponent(info)};
  }
  function showDone(d, name){
    var s = SERVICES[sel.value], when = longDate() + " a las " + fmt(d.min), done = $("done");
    done.innerHTML = '<h3></h3><p></p><div class="acts"><a class="btn cal" target="_blank" rel="noopener"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M12 13v5M9.5 15.5h5"/></svg>Añadir a mi calendario</a><a class="btn ghost wa" target="_blank" rel="noopener">Escribir por WhatsApp</a><button type="button" class="btn ghost">Hacer otra reserva</button></div>';
    var cal = calendarLink(s.n, iso(), d.min, d.barbero), ca = done.querySelector(".cal");
    ca.href = cal.href; if(cal.download){ ca.setAttribute("download", cal.download); ca.removeAttribute("target"); }
    done.querySelector("h3").textContent = "¡Listo, " + name + "! Tu cita está reservada";
    done.querySelector("p").textContent = s.n + ", el " + when + (d.barbero ? " con " + d.barbero : "") + ". Te esperamos en " + ADDRESS + ".";
    done.querySelector(".wa").href = "https://wa.me/" + WA_NUMBER + "?text=" + encodeURIComponent("Hola, soy " + name + ". Reservé " + s.n.toLowerCase() + " para el " + when + " desde la página.");
    done.querySelector("button").addEventListener("click", function(){
      done.hidden = true; $("form").hidden = false; picked = null;
      daysEl.querySelectorAll("input").forEach(function(x){ x.checked = false; });
      fillTimes(); build(); $("reservar").scrollIntoView();
    });
    $("form").hidden = true; done.hidden = false; done.focus();
  }
  function book(){
    var t = timesEl.querySelector("input:checked"), name = $("f-name").value.trim(), phone = $("f-phone").value, err = $("err"), btn = $("f-send");
    if(!t){ err.textContent = "Elige la hora de tu cita."; return; }
    if(name.length < 2){ err.textContent = "Escribe tu nombre."; $("f-name").focus(); return; }
    if(phone.replace(/\D/g, "").length < 10){ err.textContent = "Escribe tu teléfono, por ejemplo 809 555 1234."; $("f-phone").focus(); return; }
    btn.disabled = true; btn.textContent = "Reservando…";
    fetch(BOOKING_URL, {method: "POST", body: JSON.stringify({
      servicio: SERVICES[sel.value].n, barbero: barberVal(), dia: iso(), min: Number(t.dataset.min),
      nombre: name, telefono: phone, web: $("f-web").value
    })})
      .then(function(r){ return r.json(); })
      .then(function(d){
        btn.disabled = false; btn.textContent = "Reservar cita";
        if(d.ok){ showDone(d, name); return; }
        err.textContent = {
          ocupada: "Esa hora se acaba de ocupar. Elige otra.",
          limite: "Ya tienes citas reservadas con ese número. Escríbenos por WhatsApp para cambiarlas.",
          datos: "Revisa tu nombre y tu teléfono (número de República Dominicana)."
        }[d.error] || "No se pudo reservar. Intenta otra vez o escríbenos por WhatsApp.";
        if(d.error === "ocupada"){ fillTimes(); }
      })
      .catch(function(){ btn.disabled = false; btn.textContent = "Reservar cita"; err.textContent = "No pudimos conectar. Intenta otra vez o escríbenos por WhatsApp."; });
  }
  sel.addEventListener("change", function(){ mark(); build(); });
  $("f-bar").addEventListener("change", function(){ if(BOOKING && picked){ fillTimes(); } build(); });
  $("f-name").addEventListener("input", build);
  daysEl.addEventListener("change", function(e){ picked = e.target; fillTimes(); build(); });
  timesEl.addEventListener("change", build);
  $("form").addEventListener("submit", function(e){
    e.preventDefault();
    if(!picked){ $("err").textContent = "Elige el día de tu cita."; return; }
    if(!viaWhatsApp()){ book(); return; }
    if(!timeValue() && H[picked._wd]){ $("err").textContent = "Elige la hora de tu cita."; return; }
    window.open("https://wa.me/" + WA_NUMBER + "?text=" + encodeURIComponent(message()), "_blank", "noopener");
  });
  if(BOOKING){
    $("phone-wrap").hidden = false; $("name-opt").textContent = "";
    $("note").textContent = "Tu cita queda reservada al instante. Si necesitas cambiarla o cancelarla, escríbenos por WhatsApp.";
  }
  fillTimes(); mark(); build();

  var ba = $("ba");
  ba.querySelector("input").addEventListener("input", function(e){ ba.style.setProperty("--p", e.target.value + "%"); });

  document.querySelectorAll("#hours li").forEach(function(li){
    if(li.getAttribute("data-days").split(",").indexOf(String(day)) > -1){ li.classList.add("today"); }
  });
  // Estado: abierto / cerrado y cuándo abre
  var hr = H[day], st = $("status");
  if(hr && mins >= hr[0] && mins < hr[1]){ st.classList.add("open"); $("st-text").textContent = "Abierto ahora"; $("st-sub").textContent = "Cierra a las " + fmt(hr[1]); }
  else if(hr && mins < hr[0]){ $("st-text").textContent = "Cerrado ahora"; $("st-sub").textContent = "Abre hoy a las " + fmt(hr[0]); }
  else if(!hr){ $("st-text").textContent = "Hoy: consulta por WhatsApp"; }
  else {
    $("st-text").textContent = "Cerrado ahora";
    var nx = H[(day+1)%7];
    if(nx){ $("st-sub").textContent = "Abre mañana a las " + fmt(nx[0]); }
  }
  $("wa-num").href = "https://wa.me/" + WA_NUMBER;
  document.querySelectorAll(".wa-link").forEach(function(a){ a.href = "https://wa.me/" + WA_NUMBER; a.target = "_blank"; a.rel = "noopener"; });

  // Botón flotante de WhatsApp: se esconde mientras el cliente llena la reserva
  var wf = $("wa-float");
  wf.href = "https://wa.me/" + WA_NUMBER + "?text=" + encodeURIComponent("Hola, tengo una pregunta.");
  if("IntersectionObserver" in window){
    new IntersectionObserver(function(es){ wf.classList.toggle("away", es[0].isIntersecting); }, {rootMargin: "-20% 0px -20% 0px"}).observe($("reservar"));
    // Animación suave: las secciones aparecen al bajar
    var io = new IntersectionObserver(function(es){
      es.forEach(function(e){ if(e.isIntersecting){ e.target.classList.add("in"); io.unobserve(e.target); } });
    }, {rootMargin: "0px 0px -8% 0px"});
    document.querySelectorAll("main section, .end").forEach(function(el){ el.classList.add("rv"); io.observe(el); });
  }
})();
