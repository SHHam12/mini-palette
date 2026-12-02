// Claude vision works best at <= 1568px on the long edge; larger images only add cost.
const MAX_EDGE = 1568;
const ROLES = ['shade', 'base', 'highlight'];

const $ = (id) => document.getElementById(id);
const form = $('form');
const fileInput = $('file');
const drop = $('drop');
const preview = $('preview');
const submit = $('submit');
const status = $('status');

let imageDataUrl = null;

function setStatus(text, isError = false) {
  status.textContent = text;
  status.classList.toggle('error', isError);
}

function downscale(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, MAX_EDGE / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(img.src);
      resolve(canvas.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => reject(new Error('Could not read that image.'));
    img.src = URL.createObjectURL(file);
  });
}

async function loadFile(file) {
  if (!file || !file.type.startsWith('image/')) {
    setStatus('Please choose an image file.', true);
    return;
  }
  try {
    imageDataUrl = await downscale(file);
    preview.src = imageDataUrl;
    preview.hidden = false;
    $('dropText').hidden = true;
    submit.disabled = false;
    setStatus('');
  } catch (err) {
    setStatus(err.message, true);
  }
}

fileInput.addEventListener('change', () => loadFile(fileInput.files[0]));
drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('dragover'); });
drop.addEventListener('dragleave', () => drop.classList.remove('dragover'));
drop.addEventListener('drop', (e) => {
  e.preventDefault();
  drop.classList.remove('dragover');
  loadFile(e.dataTransfer.files[0]);
});

function swatchEl(role, swatch) {
  const el = document.createElement('div');
  el.className = 'swatch';
  const chip = document.createElement('div');
  chip.className = 'chip';
  chip.style.background = swatch.hex;
  const roleEl = document.createElement('span');
  roleEl.className = 'role';
  roleEl.textContent = role[0].toUpperCase() + role.slice(1);
  const label = document.createElement('span');
  label.textContent = swatch.label;
  const hex = document.createElement('code');
  hex.textContent = swatch.hex.toUpperCase();
  el.append(chip, roleEl, label, document.createElement('br'), hex, paintList(swatch.paints ?? []));
  return el;
}

function paintList(paints) {
  const list = document.createElement('ul');
  list.className = 'paints';
  list.append(...paints.map((p) => {
    const li = document.createElement('li');
    li.dataset.brand = p.brand;
    li.title = `${p.brand} ${p.line}${p.code ? ` ${p.code}` : ''}, ${p.closeness} (ΔE ${p.deltaE})`;
    const dot = document.createElement('span');
    dot.className = 'dot';
    dot.style.background = p.hex;
    const text = document.createElement('span');
    text.textContent = `${p.name}`;
    const meta = document.createElement('small');
    meta.textContent = `${p.brand} · ${p.closeness}`;
    li.append(dot, text, meta);
    return li;
  }));
  return list;
}

function applyBrandFilter() {
  const shown = new Set([...$('brands').querySelectorAll('input:checked')].map((i) => i.value));
  document.querySelectorAll('.paints li').forEach((li) => {
    li.hidden = !shown.has(li.dataset.brand);
  });
}

$('brands').addEventListener('change', applyBrandFilter);

function render(scheme) {
  $('mockBanner').hidden = !scheme.mock;
  $('summary').textContent = scheme.summary;
  $('harmony').textContent = scheme.harmony;
  const parts = $('parts');
  parts.replaceChildren(...scheme.parts.map((part) => {
    const node = $('partTpl').content.cloneNode(true);
    node.querySelector('h3').textContent = part.name;
    node.querySelector('.swatches').append(...ROLES.map((r) => swatchEl(r, part[r])));
    node.querySelector('.why').textContent = part.why;
    return node;
  }));
  $('tips').replaceChildren(...scheme.tips.map((t) => {
    const li = document.createElement('li');
    li.textContent = t;
    return li;
  }));
  applyBrandFilter();
  $('result').hidden = false;
  $('result').scrollIntoView({ behavior: 'smooth' });
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!imageDataUrl) return;
  submit.disabled = true;
  setStatus('Mixing your palette... (about 10-20 seconds)');
  try {
    const res = await fetch('/api/scheme', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        image: imageDataUrl,
        mood: form.mood.value,
        notes: $('notes').value,
      }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.error || 'Something went wrong. Please try again.');
    render(body);
    setStatus('');
  } catch (err) {
    setStatus(err.message, true);
  } finally {
    submit.disabled = false;
  }
});
