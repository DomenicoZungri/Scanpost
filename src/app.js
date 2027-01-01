lucide.createIcons();
const $ = (id) => document.getElementById(id);
const video = document.querySelector("video"),
  field = $("number"),
  bars = $("bars"),
  full = $("full");
let stream,
  worker,
  epoch = 0;
function render() {
  const n = field.value.replace(/[\s-]/g, "");
  const valid = /^\d+$/.test(n);
  $("count").textContent = !n
    ? "0 cifre"
    : valid
      ? n.length + (n.length === 1 ? " cifra" : " cifre")
      : "Usa solo cifre, spazi e trattini";
  $("clear").hidden = !field.value;
  $("empty").hidden = valid;
  bars.hidden = !valid;
  bars.toggleAttribute("hidden", !valid);
  $("verify").hidden = $("expand").disabled = !valid;
  bars.replaceChildren();
  if (valid)
    JsBarcode(bars, n, {
      format: "CODE128",
      width: 3,
      height: 115,
      marginTop: 12,
      marginBottom: 12,
      fontSize: 25,
      margin: 40,
      font: "monospace",
      textMargin: 9,
    });
}
function reset() {
  field.value = "";
  $("status").textContent = "";
  render();
}
function stop() {
  epoch++;
  stream?.getTracks().forEach((t) => t.stop());
  stream = null;
  video.srcObject = null;
  video.hidden = true;
  $("mail").removeAttribute("hidden");
  $("screen").classList.remove("live");
  $("badge").textContent = "Fotocamera spenta";
  $("camera").querySelector("span").textContent = "Attiva fotocamera";
}
function busy(flag) {
  for (const el of [$("camera"), $("again"), $("upload"), field])
    el.disabled = flag;
}
function cancel() {
  stop();
  worker?.terminate();
  worker = null;
  busy(false);
  $("status").textContent = "";
}
async function start() {
  cancel();
  reset();
  const id = epoch;
  busy(true);
  try {
    const media = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 } },
      audio: false,
    });
    if (epoch !== id) {
      media.getTracks().forEach((t) => t.stop());
      return;
    }
    stream = media;
    video.srcObject = media;
    video.hidden = false;
    await video.play();
    if (epoch !== id) return;
    $("mail").setAttribute("hidden", "");
    $("screen").classList.add("live");
    $("badge").textContent = "Fotocamera attiva";
    $("camera").querySelector("span").textContent = "Acquisisci numero";
  } catch {
    if (epoch === id) {
      cancel();
      $("status").textContent =
        "Fotocamera non disponibile. Consenti l’accesso in HTTPS, carica una foto o digita le cifre.";
    }
  } finally {
    if (epoch === id) busy(false);
  }
}
function focusResult() {
  if (matchMedia("(max-width:800px)").matches) $("result").scrollIntoView();
}
async function scan(file) {
  const canvas = document.createElement("canvas");
  let bitmap;
  reset();
  busy(true);
  let id = epoch;
  $("status").textContent = "Lettura delle cifre…";
  try {
    let source = video,
      x = 0,
      y = 0,
      w,
      h;
    if (file) {
      stop();
      id = epoch;
      bitmap = await createImageBitmap(file);
      if (id !== epoch) return;
      source = bitmap;
      w = bitmap.width;
      h = bitmap.height;
    } else {
      const box = video.getBoundingClientRect(),
        frame = $("frame").getBoundingClientRect();
      const scale = Math.min(
        video.videoWidth / box.width,
        video.videoHeight / box.height,
      );
      w = frame.width * scale;
      h = frame.height * scale;
      x = (video.videoWidth - w) / 2;
      y = (video.videoHeight - h) / 2;
    }
    const scale = Math.min(3, 1800 / Math.max(w, h));
    canvas.width = w * scale;
    canvas.height = h * scale;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.filter = "grayscale(1) contrast(150%)";
    ctx.drawImage(source, x, y, w, h, 0, 0, canvas.width, canvas.height);
    bitmap?.close();
    stop();
    id = epoch;
    const url = (name) => new URL(name, location.href).href;
    const engine = await Tesseract.createWorker("eng", 1, {
      workerPath: url("worker.min.js"),
      corePath: url("tesseract-core-lstm.wasm.js"),
      langPath: url("."),
      cacheMethod: "none",
      workerBlobURL: false,
      errorHandler: () => {
        if (id === epoch) {
          cancel();
          $("status").textContent =
            "OCR non disponibile. Ricarica online o inserisci il numero a mano.";
        }
      },
    });
    if (id !== epoch) {
      engine.terminate();
      return;
    }
    worker = engine;
    await engine.setParameters({
      tessedit_char_whitelist: "0123456789- ",
      tessedit_pageseg_mode: "7",
    });
    const { data } = await engine.recognize(canvas);
    if (id !== epoch) return;
    const n = data.text.replace(/\D/g, "");
    if (!n) throw Error();
    field.value = n;
    render();
    $("status").textContent =
      data.confidence < 75 ? "Lettura incerta. Verifica ogni cifra." : "";
    focusResult();
  } catch {
    if (id === epoch)
      $("status").textContent =
        "Lettura non riuscita. Riprova con una sola riga ben nitida o inserisci il numero a mano.";
  } finally {
    bitmap?.close();
    canvas.width = canvas.height = 0;
    if (id === epoch) {
      stop();
      worker?.terminate();
      worker = null;
      busy(false);
    }
  }
}
$("camera").onclick = () => (stream ? scan() : start());
$("again").onclick = () => {
  $("screen").scrollIntoView({ block: "center" });
  start();
};
$("manual").onclick = () => {
  cancel();
  field.focus();
  focusResult();
};
$("upload").onclick = () => {
  cancel();
  $("file").click();
};
$("file").onchange = (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  if (file) scan(file);
};
field.oninput = () => {
  if (stream) stop();
  $("status").textContent = "";
  render();
};
$("clear").onclick = () => {
  reset();
  field.focus();
};
$("expand").onclick = () => {
  const svg = bars.cloneNode(true);
  svg.removeAttribute("id");
  full.querySelector("div").replaceChildren(svg);
  full.showModal();
  full.requestFullscreen?.().catch(() => {});
};
full.onclose = () => {
  full.querySelector("div").replaceChildren();
  if (document.fullscreenElement) document.exitFullscreen();
};
$("help").onclick = () => $("guide").showModal();
document
  .querySelectorAll(".close")
  .forEach((b) => (b.onclick = () => b.parentElement.close()));
document.addEventListener("visibilitychange", () => {
  if (document.hidden) cancel();
});
window.onpagehide = () => {
  cancel();
  reset();
  full.close();
};
if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js");
