lucide.createIcons();
const $ = (id) => document.getElementById(id);
const video = document.querySelector("video"),
  field = $("number"),
  list = $("list"),
  full = $("full");
let stream,
  worker,
  epoch = 0;
let current = 0;
function extract(text) {
  const codes = [];
  for (const line of text.toUpperCase().split(/\r?\n/)) {
    const candidates = line.match(/[A-Z0-9]+(?:-[A-Z0-9]+)*/g) || [];
    const plausible = (x) => (x.match(/\d/g) || []).length >= 6;
    const good = candidates.filter(plausible);
    if (good.length > 1) codes.push(...good);
    else if (
      candidates.length &&
      candidates.every((x) => /\d/.test(x)) &&
      plausible(line)
    ) {
      codes.push(candidates.join(""));
    } else codes.push(...good);
  }
  return codes.map((x) => x.replace(/-/g, ""));
}
const expected = () =>
  Math.max(0, Math.floor($("expected").valueAsNumber || 0));
$("expected").oninput = render;
function render() {
  const rows = field.value
    .toUpperCase()
    .split(/\r?\n/)
    .map((x) => x.replace(/[\s-]/g, ""))
    .filter(Boolean);
  const invalid = rows.findIndex(
    (x) => !(/^[A-Z0-9]{1,80}$/.test(x) && /\d/.test(x)),
  );
  const valid = invalid < 0 && rows.length > 0;
  $("count").textContent =
    invalid >= 0
      ? "Voce " + (invalid + 1) + " non valida · usa lettere e cifre (max 80)"
      : rows.length +
        (rows.length === 1 ? " codice" : " codici") +
        (new Set(rows).size < rows.length ? " · Duplicati presenti" : "");
  const delta = expected() - rows.length;
  $("missing").textContent =
    expected() && delta && rows.length
      ? delta > 0
        ? "Mancano " +
          delta +
          " su " +
          expected() +
          ". Aggiungi le righe mancanti nel campo sopra."
        : "Più codici del previsto. Controlla l’elenco."
      : "";
  $("clear").hidden = !field.value;
  $("empty").hidden = valid;
  list.hidden = $("verify").hidden = $("expand").disabled = !valid;
  list.replaceChildren();
  if (!valid) return;
  rows.forEach((n, i) => {
    const btn = document.createElement("button");
    btn.setAttribute("aria-label", "Ingrandisci codice " + (i + 1));
    const bars = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    const number = document.createElement("span");
    number.textContent = i + 1 + " / " + rows.length;
    btn.append(number, bars);
    list.append(btn);
    btn.onclick = () => show(i);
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
    $("camera").querySelector("span").textContent = "Acquisisci codici";
  } catch {
    if (epoch === id) {
      cancel();
      $("status").textContent =
        "Fotocamera non disponibile. Consenti l’accesso in HTTPS, carica una foto o digita i codici.";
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
  $("status").textContent = "Lettura dei codici…";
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
    const scale = Math.min(3, 2600 / Math.max(w, h));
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
      tessedit_pageseg_mode: "11",
    });
    let { data } = await engine.recognize(canvas);
    if (id !== epoch) return;
    let codes = extract(data.text);
    const target = expected();
    const score = (arr) =>
      target ? -Math.abs(target - arr.length) : arr.length;
    if (!codes.length || (target ? codes.length !== target : h > w * 0.55)) {
      $("status").textContent = "Controllo delle righe…";
      await engine.setParameters({ tessedit_pageseg_mode: "6" });
      const retry = await engine.recognize(canvas);
      if (id !== epoch) return;
      const alternate = extract(retry.data.text);
      if (
        alternate.length &&
        (!codes.length || score(alternate) > score(codes))
      )
        codes = alternate;
    }
    if (!codes.length) throw Error();
    field.value = codes.join("\n");
    render();
    $("status").textContent =
      codes.length + " rilevati. Confronta ogni riga con l’originale.";
    focusResult();
  } catch {
    if (id === epoch)
      $("status").textContent =
        "Lettura non riuscita. Riprova con un ritaglio nitido o inserisci i codici a mano.";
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
function show(index) {
  const all = list.querySelectorAll("svg");
  if (!all[index]) return;
  current = index;
  full.querySelector("div").replaceChildren(all[index].cloneNode(true));
  $("position").textContent = index + 1 + " / " + all.length;
  $("prev").disabled = index === 0;
  $("next").disabled = index === all.length - 1;
  if (!full.open) {
    full.showModal();
    full.requestFullscreen?.().catch(() => {});
  }
}
$("expand").onclick = () => show(0);
$("prev").onclick = () => show(current - 1);
$("next").onclick = () => show(current + 1);
full.onkeydown = (e) => {
  if (e.key === "ArrowRight") show(current + 1);
  if (e.key === "ArrowLeft") show(current - 1);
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
