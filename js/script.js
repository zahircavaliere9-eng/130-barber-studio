(function(){
  var WA_NUMBER = "18292865051";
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

  function fillTimes(){
    timesEl.innerHTML = "";
    if(!picked){ timesEl.innerHTML = '<p class="hint">Elige un día primero.</p>'; return; }
    var h = H[picked._wd];
    if(!h){ timesEl.innerHTML = '<p class="hint">Los domingos, consulta por WhatsApp.</p>'; return; }
    for(var m = firstSlot(h, picked._today); m <= h[1] - 30; m += 30){
      var lab = document.createElement("label"); lab.className = "chip";
      lab.innerHTML = '<input type="radio" name="time"><span></span>';
      lab.firstChild.value = fmt(m); lab.lastChild.textContent = fmt(m);
      timesEl.appendChild(lab);
    }
  }
  function timeValue(){ var t = timesEl.querySelector("input:checked"); return t ? t.value : ""; }
  function message(){
    var s = SERVICES[sel.value], bar = $("f-bar").value, name = $("f-name").value.trim(), time = timeValue();
    var t = (name ? "Hola, soy " + name + ". Quiero reservar " : "Hola, quiero reservar ") + s.n.toLowerCase() + (bar === "Cualquier barbero" ? "" : " con " + bar);
    if(picked){ t += " el " + picked._date.toLocaleDateString("es-DO",{timeZone:"UTC",weekday:"long",day:"numeric",month:"long"}); }
    if(time){ t += " a las " + time; }
    return t + "." + (picked && !time ? " ¿Tienen disponibilidad?" : "");
  }
  function build(){ $("msg").textContent = message(); $("err").textContent = ""; }
  sel.addEventListener("change", function(){ mark(); build(); });
  $("f-bar").addEventListener("change", build);
  $("f-name").addEventListener("input", build);
  daysEl.addEventListener("change", function(e){ picked = e.target; fillTimes(); build(); });
  timesEl.addEventListener("change", build);
  $("form").addEventListener("submit", function(e){
    e.preventDefault();
    if(!picked){ $("err").textContent = "Elige el día de tu cita."; return; }
    if(!timeValue() && H[picked._wd]){ $("err").textContent = "Elige la hora de tu cita."; return; }
    window.open("https://wa.me/" + WA_NUMBER + "?text=" + encodeURIComponent(message()), "_blank", "noopener");
  });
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
})();
