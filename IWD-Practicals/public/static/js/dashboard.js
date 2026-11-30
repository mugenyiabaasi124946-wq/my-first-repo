const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#039;" }[char]));
}

async function api(path, options = {}) {
  try {
    const response = await fetch(path, options);
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || "Cannot reach the Flask API.");
    return body;
  } catch (error) {
    if (error instanceof TypeError) throw new Error("Cannot reach the Flask API. Is it running on port 5000?");
    throw error;
  }
}

function drawCanvasChart(canvas, rows, type) {
  const ctx = canvas.getContext("2d");
  const ratio = window.devicePixelRatio || 1;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, width, height);
  if (!rows.length) return;

  const left = type === "bar" ? 32 : 36;
  const right = 10, top = 16, bottom = 28;
  const chartWidth = width - left - right;
  const chartHeight = height - top - bottom;
  const max = Math.max(...rows.map(row => type === "bar" ? row.value : row.count), 1) * 1.15;

  ctx.font = "9px DM Sans";
  ctx.textAlign = "right";
  for (let i = 0; i <= 4; i++) {
    const y = top + chartHeight / 4 * i;
    ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(width - right, y);
    ctx.strokeStyle = "#eff0f5"; ctx.stroke();
    ctx.fillStyle = "#aaaabd"; ctx.fillText(Math.round(max - max / 4 * i), left - 7, y + 3);
  }

  if (type === "bar") {
    const slot = chartWidth / rows.length;
    const colors = ["#45a47b", "#7770d9", "#d86d68", "#5b85df", "#e79455", "#b1b3c1"];
    rows.forEach((row, index) => {
      const barWidth = Math.min(42, slot * .58);
      const barHeight = row.value / max * chartHeight;
      const x = left + slot * index + (slot - barWidth) / 2;
      const y = top + chartHeight - barHeight;
      ctx.fillStyle = colors[index % colors.length];
      ctx.beginPath(); ctx.roundRect(x, y, barWidth, barHeight, 5); ctx.fill();
      ctx.textAlign = "center"; ctx.fillStyle = "#77798a";
      ctx.fillText(row.label.length > 11 ? row.label.slice(0,11)+"…" : row.label, x + barWidth/2, height-8);
    });
  } else {
    const points = rows.map((row,index) => ({
      x: left + chartWidth / Math.max(rows.length-1,1) * index,
      y: top + chartHeight - row.count/max*chartHeight
    }));
    ctx.beginPath();
    points.forEach((point,index) => index ? ctx.lineTo(point.x,point.y) : ctx.moveTo(point.x,point.y));
    ctx.strokeStyle = "#7770d9"; ctx.lineWidth = 2; ctx.stroke();
    points.forEach((point,index) => {
      ctx.beginPath(); ctx.arc(point.x,point.y,3,0,Math.PI*2); ctx.fillStyle="#7770d9"; ctx.fill();
      ctx.textAlign="center"; ctx.fillStyle="#aaaabd";
      ctx.fillText(rows[index].date.slice(5),point.x,height-8);
    });
  }
}

async function loadDashboard() {
  try {
    const stats = await api("/api/stats");
    $("#totalPredictions").textContent = stats.total;
    $("#accuracyValue").textContent = `${stats.accuracy}%`;
    $("#f1Value").textContent = (stats.macro_f1/100).toFixed(2);
    $("#confidenceValue").textContent = `${stats.average_confidence}%`;
    drawCanvasChart($("#trendChart"), stats.trend, "line");
    drawCanvasChart($("#labelChart"), Object.entries(stats.label_counts).map(([label,value])=>({label,value})), "bar");
    $("#metricsRows").innerHTML = stats.metrics.map(row => `<tr><td>${escapeHtml(row.label)}</td><td>${row.precision}%</td><td>${row.recall}%</td><td>${row.f1}%</td></tr>`).join("");
    const labels = ["positive","neutral","negative"];
    $("#confusionMatrix").innerHTML = stats.confusion.map((row,index) => `<tr><td class="matrix-label">${labels[index]}</td>` + row.map((value,column) => `<td class="${index===column?"matrix-correct":"matrix-error"}">${value}</td>`).join("") + "</tr>").join("");
    $("#recentList").innerHTML = stats.recent.map(row => `
      <div class="recent-item"><span class="type-icon">${row.type==="text"?"T":"▧"}</span>
      <div><strong>${escapeHtml(row.content.slice(0,42))}</strong><span>${row.type} · ${row.source}</span></div>
      <span class="label-pill">${escapeHtml(row.label)}</span></div>`).join("");
  } catch (error) {
    console.error(error);
  }
}

$$(".nav-item[data-page]").forEach(button => button.addEventListener("click", () => {
  $$(".nav-item").forEach(item => item.classList.remove("active"));
  button.classList.add("active");
  $$(".page").forEach(page => page.classList.remove("active"));
  $(`#${button.dataset.page}Page`).classList.add("active");
  $("#pageTitle").textContent = button.dataset.page[0].toUpperCase()+button.dataset.page.slice(1);
  $("#sidebar").classList.remove("open");
  if (button.dataset.page === "history") loadHistory();
}));
$("#menuButton").addEventListener("click", () => $("#sidebar").classList.toggle("open"));

$("#sentimentForm").addEventListener("submit", async event => {
  event.preventDefault();
  const text = $("#sentimentText").value.trim();
  const message = $("#sentimentMessage");
  message.className = "message"; message.textContent = "Analyzing…"; message.classList.remove("hidden");
  try {
    const result = await api("/api/sentiment",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text,source:$("#sentimentText").dataset.source||"typed"})});
    delete $("#sentimentText").dataset.source;
    message.className = "message success"; message.textContent = "Sentiment analyzed and saved.";
    $("#sentimentResult").className = "result-card";
    $("#sentimentResult").innerHTML = `<div class="result-grid">
      <div><span>Label</span><strong>${escapeHtml(result.label)}</strong></div><div><span>Compound</span><strong>${result.compound ?? 0}</strong></div><div><span>Confidence</span><strong>${Math.round(result.confidence*100)}%</strong></div>
      <div><span>Positive</span><strong>${Math.round((result.positive||0)*100)}%</strong></div><div><span>Neutral</span><strong>${Math.round((result.neutral||0)*100)}%</strong></div><div><span>Negative</span><strong>${Math.round((result.negative||0)*100)}%</strong></div>
      <div><span>MongoDB document ID</span><strong>${result.id}</strong></div></div>`;
  } catch (error) {
    message.className = "message error"; message.textContent = error.message;
  }
});

$("#speakButton").addEventListener("click", () => {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const message = $("#sentimentMessage");
  if (!Recognition) { message.className="message error"; message.textContent="Speech recognition is not supported by this browser."; message.classList.remove("hidden"); return; }
  const recognition = new Recognition();
  recognition.lang = "en-IN"; recognition.interimResults = true;
  message.className="message"; message.textContent="Listening…"; message.classList.remove("hidden");
  recognition.onresult = event => {
    let transcript="";
    for (let i=event.resultIndex;i<event.results.length;i++) transcript += event.results[i][0].transcript;
    $("#sentimentText").value=transcript; $("#sentimentText").dataset.source="speech";
  };
  recognition.onerror = event => {
    const messages = { "not-allowed":"Microphone access was blocked. Allow the microphone for this site and try again.", "no-speech":"No speech was heard. Click Speak and talk a little closer to the microphone.", "network":"Speech recognition needs an internet connection." };
    message.className="message error"; message.textContent=messages[event.error]||`Speech recognition error: ${event.error}`; message.classList.remove("hidden");
  };
  recognition.start();
});

let selectedImage = null;
const imageInput = $("#imageInput"), dropZone = $("#dropZone");
function selectImage(file) {
  const allowed = ["image/jpeg","image/png","image/webp"];
  const message = $("#imageMessage");
  if (!file || !allowed.includes(file.type)) {
    selectedImage=null; $("#classifyButton").disabled=true;
    message.className="message error"; message.textContent="Choose a JPEG, PNG or WEBP image"; message.classList.remove("hidden"); return;
  }
  if (file.size > 5*1024*1024) {
    selectedImage=null; $("#classifyButton").disabled=true;
    message.className="message error"; message.textContent="file is not a valid image"; message.classList.remove("hidden"); return;
  }
  selectedImage=file; $("#classifyButton").disabled=false;
  message.className="message success"; message.textContent=`${file.name} ready to classify`; message.classList.remove("hidden");
}
imageInput.addEventListener("change", () => selectImage(imageInput.files[0]));
dropZone.addEventListener("dragover", event => { event.preventDefault(); dropZone.classList.add("dragging"); });
dropZone.addEventListener("dragleave", () => dropZone.classList.remove("dragging"));
dropZone.addEventListener("drop", event => { event.preventDefault(); dropZone.classList.remove("dragging"); selectImage(event.dataTransfer.files[0]); });
$("#classifyButton").addEventListener("click", async () => {
  if (!selectedImage) return;
  const message=$("#imageMessage"); message.className="message"; message.textContent="Classifying…"; message.classList.remove("hidden");
  const form = new FormData(); form.append("image",selectedImage);
  try {
    const result=await api("/api/classify",{method:"POST",body:form});
    message.className="message success"; message.textContent="Image classified and saved.";
    $("#imageResult").className="result-card";
    $("#imageResult").innerHTML=`<div class="result-grid">
      <div><span>Scene</span><strong>${escapeHtml(result.label)}</strong></div><div><span>Confidence</span><strong>${Math.round(result.confidence*100)}%</strong></div><div><span>Mean RGB</span><strong>${result.mean_rgb.join(", ")}</strong></div>
      <div><span>Brightness</span><strong>${result.brightness}</strong></div><div><span>Saturation</span><strong>${result.saturation}</strong></div><div><span>Dimensions</span><strong>${result.dimensions}</strong></div>
      <div><span>Format</span><strong>${result.format}</strong></div><div><span>MongoDB document ID</span><strong>${result.id}</strong></div></div>`;
  } catch (error) { message.className="message error"; message.textContent=error.message; }
});

let historyFilter = "all";
async function loadHistory() {
  try {
    const rows=await api(`/api/predictions${historyFilter==="all"?"":"?type="+historyFilter}`);
    $("#historyList").innerHTML=rows.map(row=>`
      <div class="history-item"><span class="type-icon">${row.type==="text"?"T":"▧"}</span>
      <div class="history-meta"><strong>${escapeHtml(row.content.slice(0,70))}</strong><span>${row.type} · ${row.source}${row.corrected?' · <b class="edited">edited</b>':''}</span></div>
      <select data-id="${row.id}" aria-label="Correct label">${["positive","neutral","negative","Night / dark","Bright / overexposed","Black and white","Sky or water (blue)","Vegetation (green)","Warm tones"].map(label=>`<option ${row.label===label?"selected":""}>${escapeHtml(label)}</option>`).join("")}</select>
      <button class="delete-button" data-id="${row.id}">Delete</button></div>`).join("");
  } catch (error) {
    $("#historyList").innerHTML=`<div class="message error">${escapeHtml(error.message)}</div>`;
  }
}
$$(".filter").forEach(button=>button.addEventListener("click",()=>{$$(".filter").forEach(item=>item.classList.remove("active"));button.classList.add("active");historyFilter=button.dataset.filter;loadHistory();}));
$("#historyList").addEventListener("change",async event=>{
  if(event.target.matches("select")) {
    const row=event.target.closest(".history-item");
    try { await api(`/api/predictions/${event.target.dataset.id}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({label:event.target.value})}); row.querySelector(".history-meta span").innerHTML += ' · <b class="edited">edited</b>'; }
    catch(error){ alert(error.message); }
  }
});
$("#historyList").addEventListener("click",async event=>{
  if(event.target.matches(".delete-button")) {
    if(!confirm("Delete this prediction?")) return;
    try { await api(`/api/predictions/${event.target.dataset.id}`,{method:"DELETE"}); loadHistory(); } catch(error){ alert(error.message); }
  }
});

window.addEventListener("resize",loadDashboard);
loadDashboard();
